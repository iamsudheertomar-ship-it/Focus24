package com.focusguardian.app.worker

import android.app.NotificationManager
import android.content.Context
import androidx.core.app.NotificationCompat
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequest
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.focusguardian.app.FocusGuardianApp
import com.focusguardian.app.R
import com.focusguardian.app.data.db.FocusGuardianDatabase
import com.focusguardian.app.data.db.StreakDayEntity
import com.focusguardian.app.data.prefs.PreferencesManager
import com.focusguardian.app.data.usage.UsageTrackerRepository
import com.focusguardian.app.wallpaper.DailyWallpaperGenerator
import kotlinx.coroutines.flow.first
import java.time.Duration
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.util.concurrent.TimeUnit

object WellnessScheduler {
    fun scheduleAll(context: Context) {
        val wm = WorkManager.getInstance(context)

        enqueueDaily(wm, "fg_morning_motivation", MorningMotivationWorker::class.java, 7, 30)
        enqueueDaily(wm, "fg_evening_summary", EveningSummaryWorker::class.java, 21, 0)
        enqueueDaily(wm, "fg_daily_rollover", DailyRolloverWorker::class.java, 0, 5)
        enqueueDaily(wm, "fg_daily_wallpaper", WallpaperDailyWorker::class.java, 6, 0)

        val periodicUsage = PeriodicWorkRequestBuilder<UsageSyncAndAlertWorker>(15, TimeUnit.MINUTES).build()
        wm.enqueueUniquePeriodicWork("fg_usage_sync", ExistingPeriodicWorkPolicy.KEEP, periodicUsage)
    }

    private fun <T : CoroutineWorker> enqueueDaily(
        wm: WorkManager,
        name: String,
        clazz: Class<T>,
        hour: Int,
        minute: Int
    ) {
        val now = LocalDateTime.now()
        var target = now.with(LocalTime.of(hour, minute))
        if (!target.isAfter(now)) target = target.plusDays(1)
        val initialDelayMs = Duration.between(now, target).toMillis()

        val req = PeriodicWorkRequest.Builder(clazz, 24, TimeUnit.HOURS)
            .setInitialDelay(initialDelayMs, TimeUnit.MILLISECONDS)
            .build()
        wm.enqueueUniquePeriodicWork(name, ExistingPeriodicWorkPolicy.KEEP, req)
    }
}

private fun postLockScreenNotification(
    context: Context,
    id: Int,
    title: String,
    body: String,
    isPublic: Boolean
) {
    val visibility = if (isPublic) {
        NotificationCompat.VISIBILITY_PUBLIC
    } else {
        NotificationCompat.VISIBILITY_PRIVATE
    }
    val notification = NotificationCompat.Builder(context, FocusGuardianApp.CHANNEL_MOTIVATION)
        .setSmallIcon(R.drawable.ic_guardian_shield)
        .setContentTitle(title)
        .setContentText(body)
        .setStyle(NotificationCompat.BigTextStyle().bigText(body))
        .setVisibility(visibility)
        .setPriority(NotificationCompat.PRIORITY_DEFAULT)
        .setAutoCancel(true)
        .build()
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    manager.notify(id, notification)
}

class MorningMotivationWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result {
        val prefs = PreferencesManager(applicationContext).prefsFlow.first()
        postLockScreenNotification(
            applicationContext,
            id = 2001,
            title = "Day ${prefs.challengeDay} · Today's Focus Goal: ${prefs.dailyGoalMinutes}m",
            body = "Streak: ${prefs.currentStreak} days. Your future is created by what you do today.",
            isPublic = prefs.lockScreenPublic
        )
        return Result.success()
    }
}

class EveningSummaryWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result {
        val prefs = PreferencesManager(applicationContext).prefsFlow.first()
        val usageRepo = UsageTrackerRepository(applicationContext)
        val today = usageRepo.queryTodayRecords()
        val distractingTotal = today.filter { it.isDistracting }.sumOf { it.durationMinutes }
        val hitGoal = distractingTotal <= prefs.dailyGoalMinutes

        postLockScreenNotification(
            applicationContext,
            id = 2002,
            title = if (hitGoal) "Day ${prefs.challengeDay} Complete · Streak Safe" else "Evening Digital Wellness Summary",
            body = "Distracting apps: ${distractingTotal}m / ${prefs.dailyGoalMinutes}m goal. Current streak: ${prefs.currentStreak} days.",
            isPublic = prefs.lockScreenPublic
        )
        return Result.success()
    }
}

class DailyRolloverWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result {
        val db = FocusGuardianDatabase.getInstance(applicationContext)
        val prefsManager = PreferencesManager(applicationContext)
        val prefs = prefsManager.prefsFlow.first()
        val usageRepo = UsageTrackerRepository(applicationContext)
        val distractingTotal = usageRepo.queryTodayRecords().filter { it.isDistracting }.sumOf { it.durationMinutes }
        val succeeded = distractingTotal <= prefs.dailyGoalMinutes

        db.streakDayDao().upsert(
            StreakDayEntity(
                dateIso = LocalDate.now().minusDays(1).toString(),
                dayNumber = prefs.challengeDay,
                goalMinutes = prefs.dailyGoalMinutes,
                actualDistractingMinutes = distractingTotal,
                focusMinutesCompleted = 0,
                succeeded = succeeded
            )
        )
        val nextStreak = if (succeeded) prefs.currentStreak + 1 else 0
        prefsManager.setChallengeProgress(prefs.challengeDay + 1, nextStreak)
        db.appLimitDao().rolloverExpiredCycles(
            nowEpoch = System.currentTimeMillis(),
            cycleEpoch = System.currentTimeMillis(),
            cycleElapsed = android.os.SystemClock.elapsedRealtime()
        )
        return Result.success()
    }
}

class UsageSyncAndAlertWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result {
        val usageRepo = UsageTrackerRepository(applicationContext)
        if (!usageRepo.hasUsageAccess()) return Result.success()
        val db = FocusGuardianDatabase.getInstance(applicationContext)
        val records = usageRepo.queryTodayRecords()
        if (records.isNotEmpty()) {
            db.usageRecordDao().upsertAll(records)
        }
        val prefs = PreferencesManager(applicationContext).prefsFlow.first()
        val distracting = records.filter { it.isDistracting }.sumOf { it.durationMinutes }
        if (distracting >= (prefs.dailyGoalMinutes * 0.85).toInt()) {
            postLockScreenNotification(
                applicationContext,
                id = 2003,
                title = "Approaching daily distraction budget",
                body = "You have used ${distracting}m of your ${prefs.dailyGoalMinutes}m goal today. Step away to protect your streak.",
                isPublic = prefs.lockScreenPublic
            )
        }
        return Result.success()
    }
}

class WallpaperDailyWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result {
        val prefs = PreferencesManager(applicationContext).prefsFlow.first()
        runCatching {
            DailyWallpaperGenerator.generateAndApply(
                context = applicationContext,
                dayNumber = prefs.challengeDay,
                streakDays = prefs.currentStreak,
                themeName = prefs.selectedWallpaperTheme,
                target = DailyWallpaperGenerator.Target.LOCK_AND_HOME
            )
        }
        return Result.success()
    }
}
