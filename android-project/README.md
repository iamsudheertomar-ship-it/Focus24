# Focus Guardian — Native Android App (Kotlin + Jetpack Compose)

A complete, real Android Studio project implementing **Focus Guardian – Digital Wellness & Productivity Tracker** with Material 3, Room, DataStore, `UsageStatsManager`, `AccessibilityService`, `SYSTEM_ALERT_WINDOW` floating overlay + notification fallback, `WorkManager`, `BootReceiver`, and `WallpaperManager`.

## Requirements
- Android Studio Ladybug (2024.2) or newer
- JDK 17
- Android SDK Platform 35 (Android 15), `minSdk = 26` (Android 8.0+)

## Build Debug APK (Testing)
1. Open the `android-project/` folder in Android Studio.
2. Let Gradle sync (downloads Compose, Room, KSP, WorkManager).
3. Run from terminal inside `android-project/`:
   ```bash
   ./gradlew assembleDebug
   ```
   Output APK:
   ```
   app/build/outputs/apk/debug/app-debug.apk
   ```
4. Install on a connected phone:
   ```bash
   adb install -r app/build/outputs/apk/debug/app-debug.apk
   ```

## Build Signed Release APK
1. Generate a keystore once:
   ```bash
   keytool -genkey -v -keystore focus-guardian.jks -alias focusguardian -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Create `android-project/keystore.properties` (never commit this file):
   ```properties
   storeFile=../focus-guardian.jks
   storePassword=YOUR_STORE_PASSWORD
   keyAlias=focusguardian
   keyPassword=YOUR_KEY_PASSWORD
   ```
3. Build release APK:
   ```bash
   ./gradlew assembleRelease
   ```
   Output APK:
   ```
   app/build/outputs/apk/release/app-release.apk
   ```

## Honest Platform Security Notes
No ordinary third-party Android application (without Device Owner / MDM or root privileges) can guarantee 100% tamper-proof blocking. Focus Guardian uses the strongest legitimate protections available to standard apps:
- **Persistent Room + DataStore state** with backup exclusion (`allowBackup="false"`).
- **No mid-cycle Reset/Extend API** once a daily allowance is exhausted.
- **Monotonic clock check** (`SystemClock.elapsedRealtime()` + `Settings.Global.BOOT_COUNT`) to prevent backward wall-clock changes from unlocking active limits.
- **`BootAndPackageReceiver`** to restore schedules and cycle anchors on reboot/update.
- **Lock-screen visibility** respects the user's Android System Notification Privacy settings.
- **Floating overlay** degrades gracefully to a high-priority transient notification if `SYSTEM_ALERT_WINDOW` is not granted.
- **Adult Website Blocker (`AdultContentVpnService` + browser URL bar check)** combines a local DNS sinkhole routing safe queries through Cloudflare Family DNS (`1.1.1.3`) with optional address-bar filtering in major browsers. Encrypted DNS-over-HTTPS inside third-party browsers can bypass DNS-only rules, so pairing both layers gives stronger coverage.
- **3-Factor Lock Vault (`ProtectionLockManager`)** requires a salted PBKDF2-SHA256-verified **PIN + Pattern + Password** (maximum 5 consecutive attempts before a 24-hour monotonic lockout) before disabling or resetting the Adult Website Blocker setting.

