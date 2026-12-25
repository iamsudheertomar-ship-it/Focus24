package com.focusguardian.app.data.usage

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Process
import com.focusguardian.app.data.db.UsageRecordEntity
import java.time.LocalDate
import java.time.ZoneId

data class AppUsageSnapshot(
    val packageName: String,
    val appName: String,
    val minutesToday: Int,
    val launchCount: Int,
    val isLikelyDistracting: Boolean
)

class UsageTrackerRepository(private val context: Context) {

    private val usageStatsManager =
        context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
    private val packageManager = context.packageManager

    private val distractingHints = setOf(
        "com.instagram.android",
        "com.zhiliaoapp.musically",
        "com.google.android.youtube",
        "com.twitter.android",
        "com.reddit.frontpage",
        "com.snapchat.android",
        "com.facebook.katana",
        "com.netflix.mediaclient",
        "com.twitch.android.app"
    )

    fun hasUsageAccess(): Boolean {
        val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        val mode = appOps.unsafeCheckOpNoThrow(
            AppOpsManager.OPSTR_GET_USAGE_STATS,
            Process.myUid(),
            context.packageName
        )
        return mode == AppOpsManager.MODE_ALLOWED
    }

    fun getInstalledLaunchableApps(): List<Pair<String, String>> {
        val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        return packageManager.queryIntentActivities(intent, PackageManager.MATCH_ALL)
            .mapNotNull { info ->
                val pkg = info.activityInfo.packageName
                if (pkg == context.packageName) return@mapNotNull null
                val label = info.loadLabel(packageManager).toString()
                pkg to label
            }
            .distinctBy { it.first }
            .sortedBy { it.second.lowercase() }
    }

    fun queryUsageSince(startEpochMs: Long, endEpochMs: Long): Map<String, AppUsageSnapshot> {
        if (!hasUsageAccess()) return emptyMap()
        val stats = usageStatsManager.queryUsageStats(
            UsageStatsManager.INTERVAL_DAILY,
            startEpochMs,
            endEpochMs
        ) ?: return emptyMap()

        val foregroundMs = mutableMapOf<String, Long>()
        stats.forEach { s ->
            val current = foregroundMs[s.packageName] ?: 0L
            foregroundMs[s.packageName] = maxOf(current, s.totalTimeInForeground)
        }

        val launchCounts = countForegroundResumes(startEpochMs, endEpochMs)

        return foregroundMs
            .filterValues { it >= 60_000L }
            .mapValues { (pkg, ms) ->
                AppUsageSnapshot(
                    packageName = pkg,
                    appName = resolveAppName(pkg),
                    minutesToday = (ms / 60_000L).toInt(),
                    launchCount = launchCounts[pkg] ?: 0,
                    isLikelyDistracting = pkg in distractingHints
                )
            }
    }

    fun queryTodayRecords(): List<UsageRecordEntity> {
        val zone = ZoneId.systemDefault()
        val today = LocalDate.now(zone)
        val startMs = today.atStartOfDay(zone).toInstant().toEpochMilli()
        val endMs = System.currentTimeMillis()
        val todayIso = today.toString()

        return queryUsageSince(startMs, endMs).values
            .sortedByDescending { it.minutesToday }
            .map { snap ->
                UsageRecordEntity(
                    dateIso = todayIso,
                    packageName = snap.packageName,
                    appName = snap.appName,
                    durationMinutes = snap.minutesToday,
                    isDistracting = snap.isLikelyDistracting,
                    launchCount = snap.launchCount
                )
            }
    }

    fun queryAppMinutesToday(packageName: String): Int {
        val zone = ZoneId.systemDefault()
        val startMs = LocalDate.now(zone).atStartOfDay(zone).toInstant().toEpochMilli()
        return queryUsageSince(startMs, System.currentTimeMillis())[packageName]?.minutesToday ?: 0
    }

    private fun countForegroundResumes(startMs: Long, endMs: Long): Map<String, Int> {
        val events = usageStatsManager.queryEvents(startMs, endMs) ?: return emptyMap()
        val event = UsageEvents.Event()
        val counts = mutableMapOf<String, Int>()
        while (events.hasNextEvent()) {
            events.getNextEvent(event)
            if (event.eventType == UsageEvents.Event.ACTIVITY_RESUMED) {
                counts[event.packageName] = (counts[event.packageName] ?: 0) + 1
            }
        }
        return counts
    }

    private fun resolveAppName(packageName: String): String {
        return runCatching {
            val info = packageManager.getApplicationInfo(packageName, 0)
            packageManager.getApplicationLabel(info).toString()
        }.getOrDefault(packageName.substringAfterLast('.').replaceFirstChar { it.uppercase() })
    }
}
