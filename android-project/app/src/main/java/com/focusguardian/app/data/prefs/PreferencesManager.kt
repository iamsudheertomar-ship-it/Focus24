package com.focusguardian.app.data.prefs

import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringSetPreferencesKey
import android.os.SystemClock
import com.focusguardian.app.data.filter.AdultContentFilter
import com.focusguardian.app.data.integrity.CycleIntegrityGuard
import com.focusguardian.app.data.integrity.ProtectionLockManager
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.dataStore by preferencesDataStore(name = "focus_guardian_prefs")

data class GuardianPreferences(
    val darkMode: Boolean = false,
    val floatingOverlayEnabled: Boolean = true,
    val strictWorkHoursEnabled: Boolean = false,
    val workStartHour: Int = 9,
    val workEndHour: Int = 17,
    val dailyGoalMinutes: Int = 90,
    val challengeDay: Int = 1,
    val currentStreak: Int = 0,
    val onboardingCompleted: Boolean = false,
    val lockScreenPublic: Boolean = true,
    val selectedWallpaperTheme: String = "Misty Pines",
    val adultBlockerEnabled: Boolean = false,
    val customBlockedDomains: Set<String> = emptySet(),
    val adultVault: ProtectionLockManager.VaultState = ProtectionLockManager.VaultState(),
    val reelsBlockedUntilEpochMs: Long = 0L,
    val reelsBlockedUntilElapsedMs: Long = 0L,
    val reelsLockBootCount: Int = -1
)

class PreferencesManager(private val context: Context) {
    private object Keys {
        val DARK_MODE = booleanPreferencesKey("dark_mode")
        val OVERLAY_ENABLED = booleanPreferencesKey("overlay_enabled")
        val STRICT_WORK_HOURS = booleanPreferencesKey("strict_work_hours")
        val WORK_START_HOUR = intPreferencesKey("work_start_hour")
        val WORK_END_HOUR = intPreferencesKey("work_end_hour")
        val DAILY_GOAL_MINUTES = intPreferencesKey("daily_goal_minutes")
        val CHALLENGE_DAY = intPreferencesKey("challenge_day")
        val CURRENT_STREAK = intPreferencesKey("current_streak")
        val ONBOARDING_DONE = booleanPreferencesKey("onboarding_done")
        val LOCK_SCREEN_PUBLIC = booleanPreferencesKey("lock_screen_public")
        val WALLPAPER_THEME = stringPreferencesKey("wallpaper_theme")
        val ADULT_BLOCKER_ENABLED = booleanPreferencesKey("adult_blocker_enabled")
        val CUSTOM_BLOCKED_DOMAINS = stringSetPreferencesKey("custom_blocked_domains")
        val VAULT_PIN_SALT = stringPreferencesKey("vault_pin_salt")
        val VAULT_PIN_HASH = stringPreferencesKey("vault_pin_hash")
        val VAULT_PATTERN_SALT = stringPreferencesKey("vault_pattern_salt")
        val VAULT_PATTERN_HASH = stringPreferencesKey("vault_pattern_hash")
        val VAULT_PASS_SALT = stringPreferencesKey("vault_pass_salt")
        val VAULT_PASS_HASH = stringPreferencesKey("vault_pass_hash")
        val VAULT_FAILED_ATTEMPTS = intPreferencesKey("vault_failed_attempts")
        val VAULT_LOCKOUT_EPOCH = longPreferencesKey("vault_lockout_epoch")
        val VAULT_LOCKOUT_ELAPSED = longPreferencesKey("vault_lockout_elapsed")
        val REELS_LOCK_EPOCH = longPreferencesKey("reels_lock_epoch")
        val REELS_LOCK_ELAPSED = longPreferencesKey("reels_lock_elapsed")
        val REELS_LOCK_BOOT_COUNT = intPreferencesKey("reels_lock_boot_count")
    }

    val prefsFlow: Flow<GuardianPreferences> = context.dataStore.data.map { p ->
        GuardianPreferences(
            darkMode = p[Keys.DARK_MODE] ?: false,
            floatingOverlayEnabled = p[Keys.OVERLAY_ENABLED] ?: true,
            strictWorkHoursEnabled = p[Keys.STRICT_WORK_HOURS] ?: false,
            workStartHour = p[Keys.WORK_START_HOUR] ?: 9,
            workEndHour = p[Keys.WORK_END_HOUR] ?: 17,
            dailyGoalMinutes = p[Keys.DAILY_GOAL_MINUTES] ?: 90,
            challengeDay = p[Keys.CHALLENGE_DAY] ?: 1,
            currentStreak = p[Keys.CURRENT_STREAK] ?: 0,
            onboardingCompleted = p[Keys.ONBOARDING_DONE] ?: false,
            lockScreenPublic = p[Keys.LOCK_SCREEN_PUBLIC] ?: true,
            selectedWallpaperTheme = p[Keys.WALLPAPER_THEME] ?: "Misty Pines",
            adultBlockerEnabled = p[Keys.ADULT_BLOCKER_ENABLED] ?: false,
            customBlockedDomains = p[Keys.CUSTOM_BLOCKED_DOMAINS] ?: emptySet(),
            adultVault = ProtectionLockManager.VaultState(
                pinSalt = p[Keys.VAULT_PIN_SALT] ?: "",
                pinHash = p[Keys.VAULT_PIN_HASH] ?: "",
                patternSalt = p[Keys.VAULT_PATTERN_SALT] ?: "",
                patternHash = p[Keys.VAULT_PATTERN_HASH] ?: "",
                passwordSalt = p[Keys.VAULT_PASS_SALT] ?: "",
                passwordHash = p[Keys.VAULT_PASS_HASH] ?: "",
                failedAttempts = p[Keys.VAULT_FAILED_ATTEMPTS] ?: 0,
                lockoutUntilEpochMs = p[Keys.VAULT_LOCKOUT_EPOCH] ?: 0L,
                lockoutUntilElapsedMs = p[Keys.VAULT_LOCKOUT_ELAPSED] ?: 0L
            ),
            reelsBlockedUntilEpochMs = p[Keys.REELS_LOCK_EPOCH] ?: 0L,
            reelsBlockedUntilElapsedMs = p[Keys.REELS_LOCK_ELAPSED] ?: 0L,
            reelsLockBootCount = p[Keys.REELS_LOCK_BOOT_COUNT] ?: -1
        )
    }

    suspend fun setDarkMode(enabled: Boolean) = context.dataStore.edit { it[Keys.DARK_MODE] = enabled }
    suspend fun setOverlayEnabled(enabled: Boolean) = context.dataStore.edit { it[Keys.OVERLAY_ENABLED] = enabled }
    suspend fun setStrictWorkHours(enabled: Boolean, startHour: Int, endHour: Int) = context.dataStore.edit {
        it[Keys.STRICT_WORK_HOURS] = enabled
        it[Keys.WORK_START_HOUR] = startHour
        it[Keys.WORK_END_HOUR] = endHour
    }
    suspend fun setDailyGoalMinutes(minutes: Int) = context.dataStore.edit { it[Keys.DAILY_GOAL_MINUTES] = minutes.coerceIn(15, 480) }
    suspend fun setChallengeProgress(day: Int, streak: Int) = context.dataStore.edit {
        it[Keys.CHALLENGE_DAY] = day
        it[Keys.CURRENT_STREAK] = streak
    }
    suspend fun setOnboardingCompleted(done: Boolean) = context.dataStore.edit { it[Keys.ONBOARDING_DONE] = done }
    suspend fun setLockScreenPublic(isPublic: Boolean) = context.dataStore.edit { it[Keys.LOCK_SCREEN_PUBLIC] = isPublic }
    suspend fun setWallpaperTheme(theme: String) = context.dataStore.edit { it[Keys.WALLPAPER_THEME] = theme }

    suspend fun enableAdultBlockerWithVault(vault: ProtectionLockManager.VaultState) = context.dataStore.edit {
        it[Keys.ADULT_BLOCKER_ENABLED] = true
        it[Keys.VAULT_PIN_SALT] = vault.pinSalt
        it[Keys.VAULT_PIN_HASH] = vault.pinHash
        it[Keys.VAULT_PATTERN_SALT] = vault.patternSalt
        it[Keys.VAULT_PATTERN_HASH] = vault.patternHash
        it[Keys.VAULT_PASS_SALT] = vault.passwordSalt
        it[Keys.VAULT_PASS_HASH] = vault.passwordHash
        it[Keys.VAULT_FAILED_ATTEMPTS] = 0
        it[Keys.VAULT_LOCKOUT_EPOCH] = 0L
        it[Keys.VAULT_LOCKOUT_ELAPSED] = 0L
    }

    suspend fun updateAdultVaultState(vault: ProtectionLockManager.VaultState) = context.dataStore.edit {
        it[Keys.VAULT_FAILED_ATTEMPTS] = vault.failedAttempts
        it[Keys.VAULT_LOCKOUT_EPOCH] = vault.lockoutUntilEpochMs
        it[Keys.VAULT_LOCKOUT_ELAPSED] = vault.lockoutUntilElapsedMs
    }

    suspend fun disableAdultBlockerAfterVerifiedUnlock() = context.dataStore.edit {
        it[Keys.ADULT_BLOCKER_ENABLED] = false
        it[Keys.VAULT_FAILED_ATTEMPTS] = 0
        it[Keys.VAULT_LOCKOUT_EPOCH] = 0L
        it[Keys.VAULT_LOCKOUT_ELAPSED] = 0L
    }

    suspend fun addCustomBlockedDomain(rawDomain: String): Boolean {
        val clean = AdultContentFilter.normalizeDomain(rawDomain) ?: return false
        context.dataStore.edit { prefs ->
            val current = prefs[Keys.CUSTOM_BLOCKED_DOMAINS] ?: emptySet()
            prefs[Keys.CUSTOM_BLOCKED_DOMAINS] = current + clean
        }
        return true
    }

    suspend fun removeCustomBlockedDomainAfterVerifiedUnlock(domain: String) {
        context.dataStore.edit { prefs ->
            val current = prefs[Keys.CUSTOM_BLOCKED_DOMAINS] ?: emptySet()
            prefs[Keys.CUSTOM_BLOCKED_DOMAINS] = current - domain
        }
    }

    /**
     * Activates a strict 24-hour Instagram Reels lock.
     * Deliberately exposes no reset/cancel API and refuses to shorten an active lock.
     */
    suspend fun lockInstagramReelsFor24Hours(bootCount: Int): Boolean {
        var activated = false
        context.dataStore.edit { prefs ->
            val existingEpoch = prefs[Keys.REELS_LOCK_EPOCH] ?: 0L
            val existingElapsed = prefs[Keys.REELS_LOCK_ELAPSED] ?: 0L
            val existingBoot = prefs[Keys.REELS_LOCK_BOOT_COUNT] ?: -1
            val rem = reelsLockRemainingMs(existingEpoch, existingElapsed, existingBoot, bootCount)
            if (rem > 0L) {
                return@edit
            }
            val nowEpoch = System.currentTimeMillis()
            val nowElapsed = SystemClock.elapsedRealtime()
            prefs[Keys.REELS_LOCK_EPOCH] = nowEpoch + CycleIntegrityGuard.DAY_MS
            prefs[Keys.REELS_LOCK_ELAPSED] = nowElapsed + CycleIntegrityGuard.DAY_MS
            prefs[Keys.REELS_LOCK_BOOT_COUNT] = bootCount
            activated = true
        }
        return activated
    }

    companion object {
        fun reelsLockRemainingMs(
            lockedUntilEpochMs: Long,
            lockedUntilElapsedMs: Long,
            lockBootCount: Int,
            currentBootCount: Int
        ): Long {
            if (lockedUntilEpochMs <= 0L) return 0L
            val nowEpoch = System.currentTimeMillis()
            val byEpoch = (lockedUntilEpochMs - nowEpoch).coerceAtLeast(0L)
            return if (lockBootCount == currentBootCount && lockedUntilElapsedMs > 0L) {
                val nowElapsed = SystemClock.elapsedRealtime()
                maxOf(byEpoch, (lockedUntilElapsedMs - nowElapsed).coerceAtLeast(0L))
            } else {
                byEpoch
            }
        }

        fun reelsLockRemainingMs(prefs: GuardianPreferences, currentBootCount: Int): Long {
            return reelsLockRemainingMs(
                prefs.reelsBlockedUntilEpochMs,
                prefs.reelsBlockedUntilElapsedMs,
                prefs.reelsLockBootCount,
                currentBootCount
            )
        }
    }
}
