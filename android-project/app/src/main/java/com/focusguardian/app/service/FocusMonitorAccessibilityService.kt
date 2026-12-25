package com.focusguardian.app.service

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.provider.Settings
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import com.focusguardian.app.data.db.FocusGuardianDatabase
import com.focusguardian.app.data.filter.AdultContentFilter
import com.focusguardian.app.data.integrity.CycleIntegrityGuard
import com.focusguardian.app.data.prefs.PreferencesManager
import com.focusguardian.app.data.usage.UsageTrackerRepository
import com.focusguardian.app.ui.blocked.BlockedAppActivity
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import java.time.LocalTime

/**
 * Monitors foreground app transitions and (only when Adult Website Blocker is enabled)
 * inspects address bar text inside known browser apps to block explicit websites.
 */
class FocusMonitorAccessibilityService : AccessibilityService() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private lateinit var db: FocusGuardianDatabase
    private lateinit var usageRepo: UsageTrackerRepository
    private lateinit var prefs: PreferencesManager
    private var lastForegroundPkg: String? = null
    private var lastOverlayShownAtMs: Long = 0L

    override fun onServiceConnected() {
        super.onServiceConnected()
        db = FocusGuardianDatabase.getInstance(this)
        usageRepo = UsageTrackerRepository(this)
        prefs = PreferencesManager(this)
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        val pkg = event?.packageName?.toString() ?: return
        if (pkg == packageName || pkg.startsWith("com.android.systemui")) return

        if (event.eventType == AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED &&
            pkg in AdultContentFilter.supportedBrowserPackages
        ) {
            val urlBarText = extractBrowserUrlText(rootInActiveWindow)
            if (!urlBarText.isNullOrBlank()) {
                scope.launch {
                    val userPrefs = prefs.prefsFlow.first()
                    if (userPrefs.adultBlockerEnabled &&
                        AdultContentFilter.isBlockedUrlOrQuery(urlBarText, userPrefs.customBlockedDomains)
                    ) {
                        performGlobalAction(GLOBAL_ACTION_BACK)
                        launchBlockedScreen(
                            pkg = pkg,
                            reason = "Adult website blocked by Focus Guardian Safe Web",
                            remainingMs = 0L
                        )
                    }
                }
            }
            return
        }

        if (event.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
        if (pkg == lastForegroundPkg) return
        lastForegroundPkg = pkg

        scope.launch {
            val userPrefs = prefs.prefsFlow.first()
            val anchor = CycleIntegrityGuard.ensureAnchor(this@FocusMonitorAccessibilityService, db)
            val nowMs = System.currentTimeMillis()

            // 1. Check active Focus Mode lock
            val focusActive = anchor.activeFocusEndEpochMs > nowMs
            val focusBlockedPkgs = anchor.activeFocusPackagesCsv
                .split(',')
                .filter { it.isNotBlank() }
                .toSet()

            if (focusActive && pkg in focusBlockedPkgs) {
                launchBlockedScreen(
                    pkg = pkg,
                    reason = "Focus Session Active: ${anchor.activeFocusLabel}",
                    remainingMs = anchor.activeFocusEndEpochMs - nowMs
                )
                return@launch
            }

            // 2. Check strict working hours mode
            val limit = db.appLimitDao().getByPackage(pkg) ?: return@launch
            if (userPrefs.strictWorkHoursEnabled && limit.isDistracting && isWithinHours(userPrefs.workStartHour, userPrefs.workEndHour)) {
                launchBlockedScreen(
                    pkg = pkg,
                    reason = "Strict Working Hours (${userPrefs.workStartHour}:00–${userPrefs.workEndHour}:00)",
                    remainingMs = millisUntilHour(userPrefs.workEndHour)
                )
                return@launch
            }

            // 3. Check 24-hour per-app daily usage limit
            if (!limit.isRestricted) return@launch
            val usedMinutes = if (usageRepo.hasUsageAccess()) {
                usageRepo.queryAppMinutesToday(pkg)
            } else {
                limit.usedMinutesInCycle
            }
            val updated = CycleIntegrityGuard.evaluateAndLockIfNeeded(
                this@FocusMonitorAccessibilityService,
                db,
                pkg,
                usedMinutes
            ) ?: return@launch

            val lockRemaining = CycleIntegrityGuard.remainingLockMillis(
                this@FocusMonitorAccessibilityService,
                updated,
                anchor
            )
            if (lockRemaining > 0L) {
                launchBlockedScreen(
                    pkg = pkg,
                    reason = "Daily allowance reached (${updated.dailyLimitMinutes} min/24h)",
                    remainingMs = lockRemaining
                )
                return@launch
            }

            // 4. Show non-intrusive floating screen-time indicator when app opens (throttled 12s)
            if (userPrefs.floatingOverlayEnabled && nowMs - lastOverlayShownAtMs > 12_000L) {
                lastOverlayShownAtMs = nowMs
                val remainingMins = (updated.dailyLimitMinutes - updated.usedMinutesInCycle).coerceAtLeast(0)
                val overlayIntent = Intent(this@FocusMonitorAccessibilityService, FloatingOverlayService::class.java).apply {
                    putExtra(FloatingOverlayService.EXTRA_APP_NAME, updated.appName)
                    putExtra(FloatingOverlayService.EXTRA_USED_MINUTES, updated.usedMinutesInCycle)
                    putExtra(FloatingOverlayService.EXTRA_REMAINING_MINUTES, remainingMins)
                    putExtra(FloatingOverlayService.EXTRA_HAS_OVERLAY_PERM, Settings.canDrawOverlays(this@FocusMonitorAccessibilityService))
                }
                if (Settings.canDrawOverlays(this@FocusMonitorAccessibilityService)) {
                    startService(overlayIntent)
                } else {
                    FloatingOverlayService.postAccessibleFallbackNotification(
                        this@FocusMonitorAccessibilityService,
                        updated.appName,
                        updated.usedMinutesInCycle,
                        remainingMins
                    )
                }
            }
        }
    }

    private fun launchBlockedScreen(pkg: String, reason: String, remainingMs: Long) {
        val intent = Intent(this, BlockedAppActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS)
            putExtra(BlockedAppActivity.EXTRA_PACKAGE, pkg)
            putExtra(BlockedAppActivity.EXTRA_REASON, reason)
            putExtra(BlockedAppActivity.EXTRA_UNLOCK_IN_MS, remainingMs)
        }
        startActivity(intent)
    }

    private fun isWithinHours(startHour: Int, endHour: Int): Boolean {
        val hour = LocalTime.now().hour
        return if (startHour <= endHour) hour in startHour until endHour else (hour >= startHour || hour < endHour)
    }

    private fun millisUntilHour(endHour: Int): Long {
        val now = LocalTime.now()
        val end = LocalTime.of(endHour.coerceIn(0, 23), 0)
        val seconds = java.time.Duration.between(now, end).seconds.let { if (it <= 0) it + 86_400 else it }
        return seconds * 1000L
    }

    private fun extractBrowserUrlText(root: AccessibilityNodeInfo?): String? {
        if (root == null) return null
        val knownUrlIds = listOf(
            "com.android.chrome:id/url_bar",
            "org.mozilla.firefox:id/mozac_browser_toolbar_url_view",
            "com.brave.browser:id/url_bar",
            "com.microsoft.emmx:id/url_bar",
            "com.sec.android.app.sbrowser:id/location_bar_edit_text"
        )
        for (viewId in knownUrlIds) {
            val nodes = root.findAccessibilityNodeInfosByViewId(viewId)
            val text = nodes?.firstOrNull()?.text?.toString()
            if (!text.isNullOrBlank()) return text
        }
        return null
    }

    override fun onInterrupt() = Unit

    override fun onDestroy() {
        scope.cancel()
        super.onDestroy()
    }
}
