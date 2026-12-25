package com.focusguardian.app.ui

import android.app.Application
import android.os.SystemClock
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.focusguardian.app.data.db.AppLimitEntity
import com.focusguardian.app.data.db.CycleAnchorEntity
import com.focusguardian.app.data.db.FocusGuardianDatabase
import com.focusguardian.app.data.db.FocusSessionEntity
import com.focusguardian.app.data.integrity.CycleIntegrityGuard
import com.focusguardian.app.data.prefs.GuardianPreferences
import com.focusguardian.app.data.prefs.PreferencesManager
import com.focusguardian.app.data.usage.UsageTrackerRepository
import com.focusguardian.app.ui.onboarding.PermissionStatusSnapshot
import com.focusguardian.app.wallpaper.DailyWallpaperGenerator
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.time.LocalDate

class MainViewModel(application: Application) : AndroidViewModel(application) {
    private val db = FocusGuardianDatabase.getInstance(application)
    private val prefsManager = PreferencesManager(application)
    private val usageRepo = UsageTrackerRepository(application)

    val preferences: StateFlow<GuardianPreferences> = prefsManager.prefsFlow
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), GuardianPreferences())

    val appLimits = db.appLimitDao().observeAll()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val todayUsage = db.usageRecordDao().observeByDate(LocalDate.now().toString())
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val focusSessions = db.focusSessionDao().observeRecent()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val totalFocusedMinutes = db.focusSessionDao().observeTotalFocusedMinutes()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), 0)

    val streakDays = db.streakDayDao().observeRecent()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val cycleAnchor = db.cycleAnchorDao().observeAnchor()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    val permissionStatus = MutableStateFlow(PermissionStatusSnapshot.inspect(application))
    val installedApps = MutableStateFlow<List<Pair<String, String>>>(emptyList())
    val statusMessage = MutableStateFlow<String?>(null)

    init {
        refreshPermissionsAndUsage()
    }

    fun refreshPermissionsAndUsage() {
        val ctx = getApplication<Application>()
        permissionStatus.value = PermissionStatusSnapshot.inspect(ctx)
        viewModelScope.launch(Dispatchers.IO) {
            CycleIntegrityGuard.ensureAnchor(ctx, db)
            installedApps.value = usageRepo.getInstalledLaunchableApps()
            if (usageRepo.hasUsageAccess()) {
                val records = usageRepo.queryTodayRecords()
                if (records.isNotEmpty()) db.usageRecordDao().upsertAll(records)
                records.forEach { rec ->
                    CycleIntegrityGuard.evaluateAndLockIfNeeded(ctx, db, rec.packageName, rec.durationMinutes)
                }
            }
        }
    }

    fun upsertLimit(packageName: String, appName: String, minutes: Int, restricted: Boolean, distracting: Boolean) {
        viewModelScope.launch(Dispatchers.IO) {
            val existing = db.appLimitDao().getByPackage(packageName)
            // Do not allow increasing limit or unlocking while locked mid-cycle.
            val anchor = CycleIntegrityGuard.ensureAnchor(getApplication(), db)
            if (existing != null && CycleIntegrityGuard.isStillLocked(getApplication(), existing, anchor)) {
                statusMessage.value = "$appName is locked for the current 24-hour cycle."
                return@launch
            }
            db.appLimitDao().upsert(
                existing?.copy(
                    dailyLimitMinutes = minutes.coerceIn(5, 360),
                    isRestricted = restricted,
                    isDistracting = distracting
                ) ?: AppLimitEntity(
                    packageName = packageName,
                    appName = appName,
                    dailyLimitMinutes = minutes.coerceIn(5, 360),
                    isRestricted = restricted,
                    isDistracting = distracting,
                    cycleStartEpochMs = System.currentTimeMillis(),
                    cycleStartElapsedMs = SystemClock.elapsedRealtime()
                )
            )
        }
    }

    fun startFocusSession(label: String, durationMinutes: Int, blockedPackages: List<String>) {
        viewModelScope.launch(Dispatchers.IO) {
            val nowEpoch = System.currentTimeMillis()
            val endEpoch = nowEpoch + durationMinutes * 60_000L
            val nowElapsed = SystemClock.elapsedRealtime()
            val current = CycleIntegrityGuard.ensureAnchor(getApplication(), db)
            db.cycleAnchorDao().upsert(
                current.copy(
                    activeFocusEndEpochMs = endEpoch,
                    activeFocusEndElapsedMs = nowElapsed + durationMinutes * 60_000L,
                    activeFocusLabel = label,
                    activeFocusPackagesCsv = blockedPackages.joinToString(",")
                )
            )
            db.focusSessionDao().insert(
                FocusSessionEntity(
                    label = label,
                    plannedMinutes = durationMinutes,
                    completedMinutes = durationMinutes,
                    startEpochMs = nowEpoch,
                    endEpochMs = endEpoch,
                    blockedPackagesCsv = blockedPackages.joinToString(","),
                    completed = true
                )
            )
            statusMessage.value = "Focus session started for $durationMinutes minutes."
        }
    }

    fun applyDailyWallpaper(themeName: String, target: DailyWallpaperGenerator.Target) {
        viewModelScope.launch(Dispatchers.IO) {
            prefsManager.setWallpaperTheme(themeName)
            val p = preferences.value
            val ok = DailyWallpaperGenerator.generateAndApply(
                getApplication(),
                p.challengeDay,
                p.currentStreak,
                themeName,
                target
            )
            statusMessage.value = if (ok) "Wallpaper updated." else "Wallpaper API not permitted on this device."
        }
    }

    fun setDarkMode(enabled: Boolean) = viewModelScope.launch { prefsManager.setDarkMode(enabled) }
    fun setOverlayEnabled(enabled: Boolean) = viewModelScope.launch { prefsManager.setOverlayEnabled(enabled) }
    fun setStrictWorkHours(enabled: Boolean, start: Int, end: Int) = viewModelScope.launch {
        prefsManager.setStrictWorkHours(enabled, start, end)
    }
    fun setLockScreenPublic(isPublic: Boolean) = viewModelScope.launch { prefsManager.setLockScreenPublic(isPublic) }
    fun completeOnboarding() = viewModelScope.launch { prefsManager.setOnboardingCompleted(true) }

    fun enableAdultBlockerWithLock(pin: String, patternDots: List<Int>, password: String): Boolean {
        val lock = com.focusguardian.app.data.integrity.ProtectionLockManager
        if (!lock.isValidPin(pin) || !lock.isValidPattern(patternDots) || !lock.isValidPassword(password)) {
            statusMessage.value = "Set a 4-8 digit PIN, 4+ dot pattern, and 6+ character password."
            return false
        }
        viewModelScope.launch(Dispatchers.IO) {
            val pinH = lock.hashFactor(pin)
            val patH = lock.hashFactor(patternDots.joinToString("-"))
            val passH = lock.hashFactor(password)
            prefsManager.enableAdultBlockerWithVault(
                com.focusguardian.app.data.integrity.ProtectionLockManager.VaultState(
                    pinSalt = pinH.saltBase64,
                    pinHash = pinH.hashBase64,
                    patternSalt = patH.saltBase64,
                    patternHash = patH.hashBase64,
                    passwordSalt = passH.saltBase64,
                    passwordHash = passH.hashBase64
                )
            )
            statusMessage.value = "Adult website blocker enabled and protected by 3-factor lock."
        }
        return true
    }

    fun tryDisableAdultBlocker(pin: String, patternDots: List<Int>, password: String) {
        viewModelScope.launch(Dispatchers.IO) {
            val lock = com.focusguardian.app.data.integrity.ProtectionLockManager
            val currentVault = preferences.value.adultVault
            val (result, updatedVault) = lock.attemptUnlock(currentVault, pin, patternDots, password)
            when (result) {
                is com.focusguardian.app.data.integrity.ProtectionLockManager.UnlockResult.Success -> {
                    prefsManager.disableAdultBlockerAfterVerifiedUnlock()
                    statusMessage.value = "Adult website blocker disabled after 3-factor verification."
                }
                is com.focusguardian.app.data.integrity.ProtectionLockManager.UnlockResult.Failed -> {
                    prefsManager.updateAdultVaultState(updatedVault)
                    statusMessage.value = "Incorrect PIN, pattern, or password. ${result.remainingAttempts} of 5 attempts remaining."
                }
                is com.focusguardian.app.data.integrity.ProtectionLockManager.UnlockResult.LockedOut -> {
                    prefsManager.updateAdultVaultState(updatedVault)
                    val hrs = (result.remainingMs / 3_600_000L).coerceAtLeast(1L)
                    statusMessage.value = "Reset locked after 5 failed attempts. Try again in ~${hrs}h."
                }
            }
        }
    }

    fun addCustomBlockedDomain(domain: String) {
        viewModelScope.launch(Dispatchers.IO) {
            val added = prefsManager.addCustomBlockedDomain(domain)
            statusMessage.value = if (added) "Domain added to blocklist." else "Enter a valid domain name (e.g. example.com)."
        }
    }

    /**
     * Locks Instagram Reels for a full 24 hours. No unlock/reset method is exposed.
     */
    fun lockInstagramReelsFor24Hours() {
        viewModelScope.launch(Dispatchers.IO) {
            val bootCount = CycleIntegrityGuard.currentBootCount(getApplication())
            val activated = prefsManager.lockInstagramReelsFor24Hours(bootCount)
            statusMessage.value = if (activated) {
                "Instagram Reels locked for 24 hours. It cannot be reset early."
            } else {
                "Instagram Reels is already locked for the current 24-hour period."
            }
        }
    }

    fun clearMessage() { statusMessage.value = null }
}
