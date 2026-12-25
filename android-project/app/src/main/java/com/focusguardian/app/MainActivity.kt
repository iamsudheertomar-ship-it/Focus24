package com.focusguardian.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.BarChart
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.HourglassBottom
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.outlined.Shield
import androidx.compose.material.icons.outlined.Wallpaper
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.lifecycle.viewmodel.compose.viewModel
import com.focusguardian.app.ui.MainViewModel
import com.focusguardian.app.ui.onboarding.PermissionOnboardingScreen
import com.focusguardian.app.ui.screens.AppLimitsScreen
import com.focusguardian.app.ui.screens.FocusModeScreen
import com.focusguardian.app.ui.screens.HomeScreen
import com.focusguardian.app.ui.screens.SettingsScreen
import com.focusguardian.app.ui.screens.StatisticsScreen
import com.focusguardian.app.ui.screens.WallpapersScreen
import com.focusguardian.app.ui.theme.FocusGuardianTheme

private data class NavTab(val label: String, val icon: ImageVector)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            val vm: MainViewModel = viewModel()
            val prefs by vm.preferences.collectAsState()
            FocusGuardianTheme(darkTheme = prefs.darkMode) {
                FocusGuardianRoot(vm)
            }
        }
    }
}

@Composable
private fun FocusGuardianRoot(vm: MainViewModel) {
    val prefs by vm.preferences.collectAsState()
    val limits by vm.appLimits.collectAsState()
    val usage by vm.todayUsage.collectAsState()
    val sessions by vm.focusSessions.collectAsState()
    val totalFocused by vm.totalFocusedMinutes.collectAsState()
    val streakDays by vm.streakDays.collectAsState()
    val installedApps by vm.installedApps.collectAsState()
    val permStatus by vm.permissionStatus.collectAsState()
    val message by vm.statusMessage.collectAsState()

    var showOnboarding by remember(prefs.onboardingCompleted) { mutableStateOf(!prefs.onboardingCompleted) }
    var selectedTab by remember { mutableIntStateOf(0) }
    val snackbarHost = remember { SnackbarHostState() }

    LaunchedEffect(message) {
        message?.let {
            snackbarHost.showSnackbar(it)
            vm.clearMessage()
        }
    }

    if (showOnboarding) {
        PermissionOnboardingScreen(
            status = permStatus,
            onRefresh = vm::refreshPermissionsAndUsage,
            onContinue = {
                vm.completeOnboarding()
                showOnboarding = false
            }
        )
        return
    }

    val tabs = listOf(
        NavTab("Home", Icons.Outlined.Home),
        NavTab("Limits", Icons.Outlined.Shield),
        NavTab("Focus", Icons.Outlined.HourglassBottom),
        NavTab("Stats", Icons.Outlined.BarChart),
        NavTab("Walls", Icons.Outlined.Wallpaper),
        NavTab("Settings", Icons.Outlined.Settings)
    )

    Scaffold(
        snackbarHost = { SnackbarHost(snackbarHost) },
        bottomBar = {
            NavigationBar {
                tabs.forEachIndexed { index, tab ->
                    NavigationBarItem(
                        selected = selectedTab == index,
                        onClick = { selectedTab = index },
                        icon = { Icon(tab.icon, contentDescription = tab.label) },
                        label = { Text(tab.label, maxLines = 1) }
                    )
                }
            }
        }
    ) { padding ->
        Box(modifier = Modifier.fillMaxSize().padding(padding)) {
            when (selectedTab) {
                0 -> HomeScreen(prefs, usage, limits, totalFocused)
                1 -> AppLimitsScreen(prefs, installedApps, limits, vm::upsertLimit, vm::lockInstagramReelsFor24Hours)
                2 -> FocusModeScreen(sessions, limits, vm::startFocusSession)
                3 -> StatisticsScreen(usage, streakDays)
                4 -> WallpapersScreen(prefs, vm::applyDailyWallpaper)
                else -> {
                    val context = androidx.compose.ui.platform.LocalContext.current
                    val vpnLauncher = androidx.activity.compose.rememberLauncherForActivityResult(
                        androidx.activity.result.contract.ActivityResultContracts.StartActivityForResult()
                    ) { result ->
                        if (result.resultCode == android.app.Activity.RESULT_OK) {
                            context.startService(
                                android.content.Intent(context, com.focusguardian.app.service.AdultContentVpnService::class.java).apply {
                                    action = com.focusguardian.app.service.AdultContentVpnService.ACTION_START
                                }
                            )
                        }
                    }
                    SettingsScreen(
                        prefs = prefs,
                        onDarkMode = vm::setDarkMode,
                        onOverlay = vm::setOverlayEnabled,
                        onLockScreenPublic = vm::setLockScreenPublic,
                        onStrictWork = vm::setStrictWorkHours,
                        onOpenPermissions = { showOnboarding = true },
                        onEnableAdultBlocker = vm::enableAdultBlockerWithLock,
                        onTryDisableAdultBlocker = { pin, pattern, pass ->
                            vm.tryDisableAdultBlocker(pin, pattern, pass)
                        },
                        onAddBlockedDomain = vm::addCustomBlockedDomain,
                        onStartVpnFilter = {
                            val prepareIntent = android.net.VpnService.prepare(context)
                            if (prepareIntent != null) {
                                vpnLauncher.launch(prepareIntent)
                            } else {
                                context.startService(
                                    android.content.Intent(context, com.focusguardian.app.service.AdultContentVpnService::class.java).apply {
                                        action = com.focusguardian.app.service.AdultContentVpnService.ACTION_START
                                    }
                                )
                            }
                        }
                    )
                }
            }
        }
    }
}
