package com.focusguardian.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.focusguardian.app.data.db.AppLimitEntity
import com.focusguardian.app.data.db.FocusSessionEntity
import com.focusguardian.app.data.db.StreakDayEntity
import com.focusguardian.app.data.db.UsageRecordEntity
import com.focusguardian.app.data.prefs.GuardianPreferences
import com.focusguardian.app.wallpaper.DailyWallpaperGenerator

@Composable
fun HomeScreen(
    prefs: GuardianPreferences,
    todayUsage: List<UsageRecordEntity>,
    limits: List<AppLimitEntity>,
    totalFocused: Int
) {
    val context = androidx.compose.ui.platform.LocalContext.current
    var nowTick by remember { androidx.compose.runtime.mutableLongStateOf(System.currentTimeMillis()) }
    androidx.compose.runtime.LaunchedEffect(prefs.reelsBlockedUntilEpochMs) {
        while (prefs.reelsBlockedUntilEpochMs > System.currentTimeMillis()) {
            nowTick = System.currentTimeMillis()
            kotlinx.coroutines.delay(1_000L)
        }
        nowTick = System.currentTimeMillis()
    }
    val bootCount = remember(context) { com.focusguardian.app.data.integrity.CycleIntegrityGuard.currentBootCount(context) }
    val reelsRemainingMs = remember(nowTick, prefs.reelsBlockedUntilEpochMs, prefs.reelsBlockedUntilElapsedMs, prefs.reelsLockBootCount) {
        com.focusguardian.app.data.prefs.PreferencesManager.reelsLockRemainingMs(prefs, bootCount)
    }

    val totalScreen = todayUsage.sumOf { it.durationMinutes }
    val distracting = todayUsage.filter { it.isDistracting }.sumOf { it.durationMinutes }
    val goalProgress = (distracting.toFloat() / prefs.dailyGoalMinutes.coerceAtLeast(1)).coerceIn(0f, 1f)

    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(horizontal = 20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item {
            Spacer(Modifier.height(12.dp))
            Text("Day ${prefs.challengeDay.toString().padStart(2, '0')} · Streak ${prefs.currentStreak} days",
                style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.primary)
            Text("Focus Guardian", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.SemiBold)
            Spacer(Modifier.height(12.dp))
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                MetricCol("Screen time", "${totalScreen}m")
                MetricCol("Distracting", "${distracting}m")
                MetricCol("Focused", "${totalFocused}m")
            }
            Spacer(Modifier.height(12.dp))
            Text("Daily distraction goal: ${distracting}m / ${prefs.dailyGoalMinutes}m", style = MaterialTheme.typography.bodySmall)
            Spacer(Modifier.height(6.dp))
            LinearProgressIndicator(progress = { goalProgress }, modifier = Modifier.fillMaxWidth())
            if (reelsRemainingMs > 0L) {
                Spacer(Modifier.height(10.dp))
                Text(
                    "Instagram Reels locked · ${formatHms(reelsRemainingMs)} remaining (cannot reset early)",
                    style = MaterialTheme.typography.bodySmall,
                    fontFamily = FontFamily.Monospace,
                    color = MaterialTheme.colorScheme.error
                )
            }
            HorizontalDivider(Modifier.padding(top = 16.dp))
        }
        items(limits.take(6)) { limit ->
            Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                Column {
                    Text(limit.appName, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium)
                    Text("${limit.usedMinutesInCycle}m used · ${limit.dailyLimitMinutes}m limit",
                        style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                val rem = (limit.dailyLimitMinutes - limit.usedMinutesInCycle).coerceAtLeast(0)
                Text(if (rem == 0) "Locked" else "${rem}m left",
                    fontFamily = FontFamily.Monospace,
                    color = if (rem == 0) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.primary)
            }
        }
    }
}

@Composable
private fun MetricCol(label: String, value: String) {
    Column {
        Text(value, style = MaterialTheme.typography.headlineSmall, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.SemiBold)
        Text(label, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

private fun formatHms(ms: Long): String {
    val totalSec = (ms / 1_000L).coerceAtLeast(0L)
    val h = totalSec / 3_600L
    val m = (totalSec % 3_600L) / 60L
    val s = totalSec % 60L
    return String.format(java.util.Locale.ROOT, "%02d:%02d:%02d", h, m, s)
}

@Composable
fun AppLimitsScreen(
    prefs: GuardianPreferences,
    installedApps: List<Pair<String, String>>,
    limits: List<AppLimitEntity>,
    onUpsertLimit: (String, String, Int, Boolean, Boolean) -> Unit,
    onLockInstagramReels: () -> Unit
) {
    val context = androidx.compose.ui.platform.LocalContext.current
    var nowTick by remember { androidx.compose.runtime.mutableLongStateOf(System.currentTimeMillis()) }
    androidx.compose.runtime.LaunchedEffect(prefs.reelsBlockedUntilEpochMs) {
        while (prefs.reelsBlockedUntilEpochMs > System.currentTimeMillis()) {
            nowTick = System.currentTimeMillis()
            kotlinx.coroutines.delay(1_000L)
        }
        nowTick = System.currentTimeMillis()
    }
    val bootCount = remember(context) { com.focusguardian.app.data.integrity.CycleIntegrityGuard.currentBootCount(context) }
    val reelsRemainingMs = remember(nowTick, prefs.reelsBlockedUntilEpochMs, prefs.reelsBlockedUntilElapsedMs, prefs.reelsLockBootCount) {
        com.focusguardian.app.data.prefs.PreferencesManager.reelsLockRemainingMs(prefs, bootCount)
    }
    val reelsLocked = reelsRemainingMs > 0L

    LazyColumn(modifier = Modifier.fillMaxSize().padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Spacer(Modifier.height(12.dp))
            Text("App Limits", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.SemiBold)
            Text("Once a daily limit is reached, that app remains locked for the rest of the 24-hour cycle.",
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.height(14.dp))
            Column(
                modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text("Instagram Reels Blocker (24 Hours)", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                Text(
                    if (reelsLocked) {
                        "Reels are strictly blocked for ${formatHms(reelsRemainingMs)}. This cannot be disabled or reset until 24 hours pass."
                    } else {
                        "Blocks Reels inside Instagram for a full 24 hours while keeping regular posts and DMs usable. Cannot be reset early once enabled."
                    },
                    style = MaterialTheme.typography.bodySmall,
                    color = if (reelsLocked) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant
                )
                Button(
                    onClick = onLockInstagramReels,
                    enabled = !reelsLocked,
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) {
                    Text(
                        if (reelsLocked) "Locked · ${formatHms(reelsRemainingMs)} left"
                        else "Block Instagram Reels for 24 Hours"
                    )
                }
            }
            HorizontalDivider(Modifier.padding(top = 6.dp))
        }
        items(installedApps.take(40), key = { it.first }) { (pkg, name) ->
            val current = limits.find { it.packageName == pkg }
            val limitMins = current?.dailyLimitMinutes ?: 30
            Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text(name, fontWeight = FontWeight.Medium)
                    Text(if (current?.isRestricted == true) "${limitMins}m / day" else "Unrestricted",
                        style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                Switch(
                    checked = current?.isRestricted == true,
                    onCheckedChange = { checked -> onUpsertLimit(pkg, name, limitMins, checked, true) }
                )
            }
            HorizontalDivider()
        }
    }
}

@Composable
fun FocusModeScreen(
    sessions: List<FocusSessionEntity>,
    limits: List<AppLimitEntity>,
    onStartSession: (String, Int, List<String>) -> Unit
) {
    var selectedMinutes by remember { mutableIntStateOf(45) }
    val blockedPkgs = limits.filter { it.isRestricted }.map { it.packageName }

    LazyColumn(modifier = Modifier.fillMaxSize().padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        item {
            Spacer(Modifier.height(12.dp))
            Text("Focus Mode", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.SemiBold)
            Text("Locks selected distracting apps until the countdown completes.", style = MaterialTheme.typography.bodySmall)
            Spacer(Modifier.height(12.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(25, 45, 60, 90).forEach { mins ->
                    OutlinedButton(onClick = { selectedMinutes = mins }) {
                        Text("${mins}m")
                    }
                }
            }
            Spacer(Modifier.height(12.dp))
            Button(
                onClick = { onStartSession("Deep Work", selectedMinutes, blockedPkgs) },
                modifier = Modifier.fillMaxWidth().height(52.dp)
            ) {
                Text("Start ${selectedMinutes}-min Focus Session")
            }
            HorizontalDivider(Modifier.padding(top = 16.dp))
            Text("Recent Sessions", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Medium)
        }
        items(sessions) { session ->
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(session.label)
                Text("${session.completedMinutes} min", fontFamily = FontFamily.Monospace)
            }
        }
    }
}

@Composable
fun StatisticsScreen(usage: List<UsageRecordEntity>, streakDays: List<StreakDayEntity>) {
    LazyColumn(modifier = Modifier.fillMaxSize().padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Spacer(Modifier.height(12.dp))
            Text("Statistics", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.SemiBold)
            Text("Recorded via UsageStatsManager", style = MaterialTheme.typography.bodySmall)
        }
        items(usage) { row ->
            Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                Column {
                    Text(row.appName, fontWeight = FontWeight.Medium)
                    Text("${row.launchCount} opens", style = MaterialTheme.typography.bodySmall)
                }
                Text("${row.durationMinutes}m", fontFamily = FontFamily.Monospace)
            }
            HorizontalDivider()
        }
        item {
            Spacer(Modifier.height(12.dp))
            Text("Streak History (${streakDays.count { it.succeeded }} days met)", style = MaterialTheme.typography.titleMedium)
        }
    }
}

@Composable
fun WallpapersScreen(prefs: GuardianPreferences, onApply: (String, DailyWallpaperGenerator.Target) -> Unit) {
    val themes = listOf("Misty Pines", "Calm Ocean", "Alpine Dusk", "Minimal Sand")
    LazyColumn(modifier = Modifier.fillMaxSize().padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Spacer(Modifier.height(12.dp))
            Text("Daily Wallpaper", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.SemiBold)
            Text("Day ${prefs.challengeDay.toString().padStart(2, '0')} · Streak ${prefs.currentStreak} days",
                style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.primary)
        }
        items(themes) { theme ->
            Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(theme, fontWeight = FontWeight.Medium)
                Button(onClick = { onApply(theme, DailyWallpaperGenerator.Target.LOCK_AND_HOME) }) {
                    Text("Set Both")
                }
            }
            HorizontalDivider()
        }
    }
}

@Composable
fun SettingsScreen(
    prefs: GuardianPreferences,
    onDarkMode: (Boolean) -> Unit,
    onOverlay: (Boolean) -> Unit,
    onLockScreenPublic: (Boolean) -> Unit,
    onStrictWork: (Boolean, Int, Int) -> Unit,
    onOpenPermissions: () -> Unit,
    onEnableAdultBlocker: (String, List<Int>, String) -> Boolean,
    onTryDisableAdultBlocker: (String, List<Int>, String) -> Unit,
    onAddBlockedDomain: (String) -> Unit,
    onStartVpnFilter: () -> Unit
) {
    var pinInput by remember { androidx.compose.runtime.mutableStateOf("") }
    var passwordInput by remember { androidx.compose.runtime.mutableStateOf("") }
    var patternDots by remember { androidx.compose.runtime.mutableStateOf<List<Int>>(emptyList()) }
    var domainInput by remember { androidx.compose.runtime.mutableStateOf("") }
    var showVaultDialog by remember { androidx.compose.runtime.mutableStateOf(false) }

    val lockoutMs = com.focusguardian.app.data.integrity.ProtectionLockManager.lockoutRemainingMs(prefs.adultVault)
    val attemptsLeft = (com.focusguardian.app.data.integrity.ProtectionLockManager.MAX_ATTEMPTS - prefs.adultVault.failedAttempts).coerceAtLeast(0)

    LazyColumn(modifier = Modifier.fillMaxSize().padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        item {
            Spacer(Modifier.height(12.dp))
            Text("Settings", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.SemiBold)
        }
        item { SettingToggle("Dark mode", prefs.darkMode, onDarkMode) }
        item { SettingToggle("Floating screen-time indicator", prefs.floatingOverlayEnabled, onOverlay) }
        item { SettingToggle("Strict working hours (9:00–17:00)", prefs.strictWorkHoursEnabled) { onStrictWork(it, 9, 17) } }
        item { SettingToggle("Show full reminders on lock screen", prefs.lockScreenPublic, onLockScreenPublic) }
        item {
            HorizontalDivider(Modifier.padding(vertical = 4.dp))
            Text("Adult Website Blocker", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
            Text(
                if (prefs.adultBlockerEnabled) {
                    "Active · ${com.focusguardian.app.data.filter.AdultContentFilter.builtInDomainCount}+ sites & ${com.focusguardian.app.data.filter.AdultContentFilter.builtInTldCount} adult TLDs blocked · 3-factor lock ($attemptsLeft/5 left)"
                } else {
                    "Blocks ${com.focusguardian.app.data.filter.AdultContentFilter.builtInDomainCount}+ explicit sites, ${com.focusguardian.app.data.filter.AdultContentFilter.builtInTldCount} adult TLDs, and explicit queries via Family DNS VPN (1.1.1.3 / 1.0.0.3) and browser URL checks."
                },
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Spacer(Modifier.height(4.dp))
            Text(
                "Extra protection: In Android Settings > Network > Private DNS, set hostname to family.cloudflare-dns.com and turn off custom Secure DNS inside browsers.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = { showVaultDialog = true }) {
                    Text(if (prefs.adultBlockerEnabled) "Unlock & Disable" else "Enable & Lock")
                }
                if (prefs.adultBlockerEnabled) {
                    OutlinedButton(onClick = onStartVpnFilter) {
                        Text("Start DNS VPN")
                    }
                }
            }
            Spacer(Modifier.height(10.dp))
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                androidx.compose.material3.OutlinedTextField(
                    value = domainInput,
                    onValueChange = { domainInput = it },
                    label = { Text("Add blocked domain") },
                    singleLine = true,
                    modifier = Modifier.weight(1f)
                )
                OutlinedButton(onClick = {
                    if (domainInput.isNotBlank()) {
                        onAddBlockedDomain(domainInput)
                        domainInput = ""
                    }
                }) {
                    Text("Block")
                }
            }
            if (prefs.customBlockedDomains.isNotEmpty()) {
                Text(
                    "Custom blocked: ${prefs.customBlockedDomains.joinToString(", ")}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
        item {
            OutlinedButton(onClick = onOpenPermissions, modifier = Modifier.fillMaxWidth()) {
                Text("Open Permission Setup Guide")
            }
        }
        item {
            Text(
                "Note: Actual lock-screen notification visibility depends on your Android system notification settings. Standard third-party Android apps cannot prevent factory reset or root/ADB removal.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }

    if (showVaultDialog) {
        androidx.compose.material3.AlertDialog(
            onDismissRequest = { showVaultDialog = false },
            title = { Text(if (prefs.adultBlockerEnabled) "3-Factor Verification Required" else "Set 3-Factor Lock") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (prefs.adultBlockerEnabled && lockoutMs > 0L) {
                        Text(
                            "Maximum 5 failed attempts reached. Reset locked for ~${(lockoutMs / 3_600_000L).coerceAtLeast(1L)}h.",
                            color = MaterialTheme.colorScheme.error
                        )
                    } else {
                        if (prefs.adultBlockerEnabled) {
                            Text("Attempts remaining: $attemptsLeft / 5", style = MaterialTheme.typography.bodySmall)
                        }
                        androidx.compose.material3.OutlinedTextField(
                            value = pinInput,
                            onValueChange = { if (it.length <= 8 && it.all(Char::isDigit)) pinInput = it },
                            label = { Text("PIN (4–8 digits)") },
                            visualTransformation = androidx.compose.ui.text.input.PasswordVisualTransformation(),
                            singleLine = true
                        )
                        androidx.compose.material3.OutlinedTextField(
                            value = passwordInput,
                            onValueChange = { passwordInput = it },
                            label = { Text("Password (6+ characters)") },
                            visualTransformation = androidx.compose.ui.text.input.PasswordVisualTransformation(),
                            singleLine = true
                        )
                        Text(
                            "Pattern (tap 4+ dots): ${patternDots.joinToString("-")}",
                            style = MaterialTheme.typography.bodySmall
                        )
                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            for (row in 0..2) {
                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    for (col in 0..2) {
                                        val idx = row * 3 + col
                                        val selected = idx in patternDots
                                        OutlinedButton(onClick = {
                                            patternDots = if (selected) patternDots else patternDots + idx
                                        }) {
                                            Text(if (selected) "${patternDots.indexOf(idx) + 1}" else "${idx + 1}")
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            },
            confirmButton = {
                Button(
                    enabled = !(prefs.adultBlockerEnabled && lockoutMs > 0L),
                    onClick = {
                        if (prefs.adultBlockerEnabled) {
                            onTryDisableAdultBlocker(pinInput, patternDots, passwordInput)
                            showVaultDialog = false
                        } else if (onEnableAdultBlocker(pinInput, patternDots, passwordInput)) {
                            onStartVpnFilter()
                            showVaultDialog = false
                        }
                        pinInput = ""
                        passwordInput = ""
                        patternDots = emptyList()
                    }
                ) {
                    Text(if (prefs.adultBlockerEnabled) "Verify & Disable" else "Lock & Enable")
                }
            },
            dismissButton = {
                OutlinedButton(onClick = {
                    patternDots = emptyList()
                    showVaultDialog = false
                }) { Text("Cancel") }
            }
        )
    }
}

@Composable
private fun SettingToggle(label: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
        Text(label, modifier = Modifier.weight(1f))
        Switch(checked = checked, onCheckedChange = onChange)
    }
}
