package com.focusguardian.app.data.integrity

import android.content.Context
import android.os.SystemClock
import android.provider.Settings
import com.focusguardian.app.data.db.AppLimitEntity
import com.focusguardian.app.data.db.CycleAnchorEntity
import com.focusguardian.app.data.db.FocusGuardianDatabase

/**
 * Prevents simple device-clock manipulation from resetting active 24-hour app limits
 * or active Focus Mode sessions by pairing wall-clock timestamps with monotonic
 * SystemClock.elapsedRealtime() and the OS boot count.
 *
 * Honest limitation: a user with root access, ADB, or factory reset can still override
 * any third-party Android application. This uses the strongest legitimate protections
 * available to a standard non-MDM app.
 */
object CycleIntegrityGuard {
    const val DAY_MS = 24L * 60L * 60L * 1000L

    fun currentBootCount(context: Context): Int {
        return runCatching {
            Settings.Global.getInt(context.contentResolver, Settings.Global.BOOT_COUNT, 0)
        }.getOrDefault(0)
    }

    fun isStillLocked(
        context: Context,
        limit: AppLimitEntity,
        anchor: CycleAnchorEntity?
    ): Boolean {
        if (limit.lockedUntilEpochMs <= 0L) return false
        val nowEpoch = System.currentTimeMillis()
        val nowElapsed = SystemClock.elapsedRealtime()
        val sameBoot = anchor != null && anchor.bootCount == currentBootCount(context)

        // If device hasn't rebooted, enforce monotonic elapsedRealtime so rolling clock backward fails.
        if (sameBoot && limit.lockedUntilElapsedMs > 0L) {
            return nowElapsed < limit.lockedUntilElapsedMs || nowEpoch < limit.lockedUntilEpochMs
        }
        return nowEpoch < limit.lockedUntilEpochMs
    }

    fun remainingLockMillis(
        context: Context,
        limit: AppLimitEntity,
        anchor: CycleAnchorEntity?
    ): Long {
        if (!isStillLocked(context, limit, anchor)) return 0L
        val nowEpoch = System.currentTimeMillis()
        val nowElapsed = SystemClock.elapsedRealtime()
        val sameBoot = anchor != null && anchor.bootCount == currentBootCount(context)
        val byEpoch = (limit.lockedUntilEpochMs - nowEpoch).coerceAtLeast(0L)
        return if (sameBoot && limit.lockedUntilElapsedMs > 0L) {
            maxOf(byEpoch, (limit.lockedUntilElapsedMs - nowElapsed).coerceAtLeast(0L))
        } else {
            byEpoch
        }
    }

    suspend fun evaluateAndLockIfNeeded(
        context: Context,
        db: FocusGuardianDatabase,
        pkg: String,
        usedMinutesToday: Int
    ): AppLimitEntity? {
        val limit = db.appLimitDao().getByPackage(pkg) ?: return null
        if (!limit.isRestricted) return limit

        val nowEpoch = System.currentTimeMillis()
        val nowElapsed = SystemClock.elapsedRealtime()
        val anchor = ensureAnchor(context, db)

        // Check whether a prior 24h lock cycle legitimately expired.
        if (limit.lockedUntilEpochMs > 0L && !isStillLocked(context, limit, anchor)) {
            val fresh = limit.copy(
                cycleStartEpochMs = nowEpoch,
                cycleStartElapsedMs = nowElapsed,
                lockedUntilEpochMs = 0L,
                lockedUntilElapsedMs = 0L,
                usedMinutesInCycle = 0
            )
            db.appLimitDao().upsert(fresh)
            return fresh
        }

        // Enforce lock once daily limit is exhausted. No manual reset API is exposed.
        if (usedMinutesToday >= limit.dailyLimitMinutes && limit.lockedUntilEpochMs == 0L) {
            val unlockEpoch = limit.cycleStartEpochMs + DAY_MS
            val targetEpoch = if (unlockEpoch > nowEpoch) unlockEpoch else nowEpoch + DAY_MS
            val targetElapsed = nowElapsed + (targetEpoch - nowEpoch).coerceAtLeast(0L)
            db.appLimitDao().updateUsageAndLock(pkg, usedMinutesToday, targetEpoch, targetElapsed)
            return limit.copy(
                usedMinutesInCycle = usedMinutesToday,
                lockedUntilEpochMs = targetEpoch,
                lockedUntilElapsedMs = targetElapsed
            )
        }

        db.appLimitDao().updateUsageAndLock(
            pkg,
            maxOf(limit.usedMinutesInCycle, usedMinutesToday),
            limit.lockedUntilEpochMs,
            limit.lockedUntilElapsedMs
        )
        return limit.copy(usedMinutesInCycle = maxOf(limit.usedMinutesInCycle, usedMinutesToday))
    }

    suspend fun ensureAnchor(context: Context, db: FocusGuardianDatabase): CycleAnchorEntity {
        val nowEpoch = System.currentTimeMillis()
        val nowElapsed = SystemClock.elapsedRealtime()
        val boot = currentBootCount(context)
        val existing = db.cycleAnchorDao().getAnchorSync()
        if (existing == null) {
            val created = CycleAnchorEntity(
                id = 1,
                currentCycleStartEpochMs = nowEpoch,
                currentCycleStartElapsedMs = nowElapsed,
                bootCount = boot
            )
            db.cycleAnchorDao().upsert(created)
            return created
        }

        // Detect obvious backward wall-clock jump within the same boot session.
        val expectedEpoch = existing.currentCycleStartEpochMs + (nowElapsed - existing.currentCycleStartElapsedMs)
        val clockMovedBack = existing.bootCount == boot && nowEpoch + 120_000L < expectedEpoch
        val updated = existing.copy(
            bootCount = boot,
            clockTamperDetected = existing.clockTamperDetected || clockMovedBack
        )
        if (updated != existing) {
            db.cycleAnchorDao().upsert(updated)
        }
        return updated
    }
}
