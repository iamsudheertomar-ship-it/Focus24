import {Check, Copy, Download, FileCode2, FolderArchive, Moon, Shield, Sun} from 'lucide-react';
import {useEffect, useState} from 'react';
import type {GuardianState, PermissionItem} from '../types';
import type {AdultLockVault} from '../utils/cryptoVault';
import {AdultBlockerPanel} from './AdultBlockerPanel';

interface SettingsAndAndroidViewProps {
  state: GuardianState;
  nowMs: number;
  onToggleDarkMode: () => void;
  onToggleOverlay: () => void;
  onToggleLockScreenPublic: () => void;
  onUpdateDailyGoal: (minutes: number) => void;
  onTogglePermission: (id: PermissionItem['id']) => void;
  onEnableAdultWithVault: (vault: AdultLockVault) => void;
  onUpdateAdultVault: (vault: AdultLockVault) => void;
  onDisableAdultAfterUnlock: () => void;
  onAddBlockedDomain: (domain: string) => void;
  onRemoveBlockedDomainAfterUnlock: (domain: string) => void;
}

interface AndroidFileEntry {
  path: string;
  size: number;
}

export function SettingsAndAndroidView({
  state,
  nowMs,
  onToggleDarkMode,
  onToggleOverlay,
  onToggleLockScreenPublic,
  onUpdateDailyGoal,
  onTogglePermission,
  onEnableAdultWithVault,
  onUpdateAdultVault,
  onDisableAdultAfterUnlock,
  onAddBlockedDomain,
  onRemoveBlockedDomainAfterUnlock,
}: SettingsAndAndroidViewProps) {
  const [files, setFiles] = useState<AndroidFileEntry[]>([]);
  const [selectedPath, setSelectedPath] = useState<string>('');
  const [fileContent, setFileContent] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [loadingFiles, setLoadingFiles] = useState(true);
  const [filesError, setFilesError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/android-files')
      .then((res) => {
        if (!res.ok) throw new Error('Unable to load project files');
        return res.json();
      })
      .then((data: {files: AndroidFileEntry[]}) => {
        if (!active) return;
        setFiles(data.files);
        const preferred =
          data.files.find((f) => f.path.endsWith('AndroidManifest.xml'))?.path ??
          data.files[0]?.path ??
          '';
        if (preferred) setSelectedPath(preferred);
        setLoadingFiles(false);
      })
      .catch(() => {
        if (!active) return;
        setFilesError('Could not load Android source listing.');
        setLoadingFiles(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedPath) return;
    let active = true;
    fetch(`/api/android-file?path=${encodeURIComponent(selectedPath)}`)
      .then((res) => res.json())
      .then((data: {content?: string}) => {
        if (active) setFileContent(data.content ?? '');
      })
      .catch(() => {
        if (active) setFileContent('// Failed to load file content.');
      });
    return () => {
      active = false;
    };
  }, [selectedPath]);

  const handleCopy = async () => {
    if (!fileContent) return;
    await navigator.clipboard.writeText(fileContent).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const timeLabel = new Date(nowMs).toLocaleTimeString('en-US', {hour: '2-digit', minute: '2-digit', hour12: false});
  const dateLabel = new Date(nowMs).toLocaleDateString('en-US', {weekday: 'long', month: 'long', day: 'numeric'});

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Preferences, Permissions &amp; Native Android Project
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Settings &amp; Android Studio Export
        </h1>
      </div>

      {/* Preferences */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Appearance</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Switch between light and dark Material 3 surfaces.
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleDarkMode}
            className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {state.darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            {state.darkMode ? 'Light mode' : 'Dark mode'}
          </button>
        </div>

        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Daily Distraction Goal</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Maximum combined distracting app usage per day to preserve your streak.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={30}
              max={180}
              step={15}
              value={state.dailyGoalMinutes}
              onChange={(e) => onUpdateDailyGoal(Number(e.target.value))}
              className="w-36 accent-teal-700"
              aria-label="Daily distraction goal in minutes"
            />
            <span className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 w-14 text-right tabular-nums">
              {state.dailyGoalMinutes}m
            </span>
          </div>
        </div>

        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Floating Screen-Time Indicator
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Shows used &amp; remaining time when opening monitored apps.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={state.floatingOverlayEnabled}
            onClick={onToggleOverlay}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
              state.floatingOverlayEnabled ? 'bg-teal-700 dark:bg-teal-500' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <span className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${state.floatingOverlayEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
          </button>
        </div>

        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Lock-Screen Full Text Visibility
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Uses NotificationCompat.VISIBILITY_PUBLIC; actual lock-screen visibility depends on phone settings.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={state.lockScreenPublic}
            onClick={onToggleLockScreenPublic}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
              state.lockScreenPublic ? 'bg-teal-700 dark:bg-teal-500' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <span className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${state.lockScreenPublic ? 'translate-x-6' : 'translate-x-1'}`} />
          </button>
        </div>
      </section>

      {/* Adult Website Blocker & 3-Factor Lock Vault */}
      <AdultBlockerPanel
        state={state}
        nowMs={nowMs}
        onEnableWithVault={onEnableAdultWithVault}
        onUpdateVault={onUpdateAdultVault}
        onDisableAfterUnlock={onDisableAdultAfterUnlock}
        onAddBlockedDomain={onAddBlockedDomain}
        onRemoveBlockedDomainAfterUnlock={onRemoveBlockedDomainAfterUnlock}
      />

      {/* Permission Setup Guide + Lock-Screen Notification Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Android Permission Setup Guide
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Toggle permissions below to preview how Focus Guardian adapts (e.g., turning off Overlay triggers the notification fallback).
            </p>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {state.permissions.map((perm) => (
              <div key={perm.id} className="py-3.5 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{perm.title}</span>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{perm.androidApi}</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{perm.description}</p>
                  {!perm.granted && (
                    <p className="text-xs text-amber-700 dark:text-amber-400">{perm.fallbackNote}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onTogglePermission(perm.id)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    perm.granted
                      ? 'text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800'
                      : 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800'
                  }`}
                >
                  {perm.granted ? 'Granted' : 'Enable'}
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 rounded-2xl bg-slate-950 text-slate-50 border border-slate-800 p-6 space-y-5">
          <div className="text-center space-y-1 pt-2">
            <p className="text-xs text-teal-300">Lock-Screen Preview</p>
            <p className="font-mono text-4xl font-semibold tabular-nums">{timeLabel}</p>
            <p className="text-xs text-slate-400">{dateLabel}</p>
          </div>
          <div className="space-y-3">
            <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3.5 space-y-1">
              <p className="text-[11px] text-teal-300">Focus Guardian · Morning Goal</p>
              <p className="text-xs font-semibold text-white">
                {state.lockScreenPublic
                  ? `Day ${String(state.challengeDay).padStart(2, '0')} · Focus Goal: ${state.dailyGoalMinutes}m`
                  : 'Notification content hidden'}
              </p>
              <p className="text-[11px] text-slate-400">
                {state.lockScreenPublic
                  ? `Streak: ${state.currentStreak} days. Your future is created by what you do today.`
                  : 'Unlock device to view reminder.'}
              </p>
            </div>
            <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3.5 space-y-1">
              <p className="text-[11px] text-amber-300">Focus Guardian · Evening Summary</p>
              <p className="text-xs font-semibold text-white">
                {state.lockScreenPublic ? 'Streak safe · Under daily goal' : 'Notification content hidden'}
              </p>
              <p className="text-[11px] text-slate-400">
                {state.lockScreenPublic
                  ? 'Distracting apps stayed within your daily budget. Rest well.'
                  : 'Unlock device to view summary.'}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Android Studio Project Export & Explorer */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <FolderArchive className="w-5 h-5 text-teal-700 dark:text-teal-400" />
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Complete Kotlin &amp; Jetpack Compose Android Project
              </h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 max-w-2xl">
              Includes full Gradle build configuration (debug &amp; signed release), Room database, DataStore, UsageStatsManager, AccessibilityService, SYSTEM_ALERT_WINDOW overlay service, WorkManager, BootReceiver, WallpaperManager, and all 6 Material 3 Compose screens.
            </p>
          </div>
          <a
            href="/api/export-android-zip"
            download="FocusGuardian-Android-Project.zip"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
          >
            <Download className="w-4 h-4" />
            Download Android Project (.zip)
          </a>
        </div>

        {/* APK Build Commands */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 p-4 space-y-1.5">
            <p className="font-semibold text-slate-900 dark:text-slate-100">Build Debug APK (Testing)</p>
            <code className="block font-mono text-slate-700 dark:text-teal-300">./gradlew assembleDebug</code>
            <p className="text-slate-500 dark:text-slate-400">
              Output: app/build/outputs/apk/debug/app-debug.apk
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 p-4 space-y-1.5">
            <p className="font-semibold text-slate-900 dark:text-slate-100">Build Signed Release APK</p>
            <code className="block font-mono text-slate-700 dark:text-teal-300">./gradlew assembleRelease</code>
            <p className="text-slate-500 dark:text-slate-400">
              Reads signing config from keystore.properties or FG_* env vars.
            </p>
          </div>
        </div>

        {/* Source Explorer */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {loadingFiles && (
              <p className="p-4 text-xs text-slate-500">Loading Android source files…</p>
            )}
            {filesError && (
              <p className="p-4 text-xs text-red-600 dark:text-red-400">{filesError}</p>
            )}
            {files.map((f) => {
              const active = f.path === selectedPath;
              const shortName = f.path.split('/').pop() ?? f.path;
              return (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => setSelectedPath(f.path)}
                  className={`w-full text-left px-3.5 py-2.5 flex items-center gap-2 text-xs transition-colors cursor-pointer ${
                    active
                      ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-medium'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-70" />
                  <span className="truncate flex-1">{shortName}</span>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 flex flex-col max-h-96 overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-800 text-xs">
              <span className="font-mono text-slate-300 truncate">{selectedPath || 'Select a file'}</span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-teal-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre className="p-4 text-[11.5px] leading-relaxed font-mono overflow-auto flex-1 text-slate-200">
              {fileContent}
            </pre>
          </div>
        </div>

        {/* Honest Security Disclosure */}
        <div className="flex items-start gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
          <Shield className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Android platform honesty:</strong> APK compilation requires Android Studio / JDK 17 / Android SDK on your computer (this web workspace does not bundle Gradle or Android SDK). In addition, no ordinary third-party Android app without Device Owner/MDM or root privileges can prevent factory reset, ADB uninstall, or Safe Mode bypass. Focus Guardian uses the strongest legitimate defenses available (`allowBackup="false"`, monotonic clock checks, `BootAndPackageReceiver`, and zero mid-cycle reset APIs).
          </p>
        </div>
      </section>
    </div>
  );
}
