import {
  BarChart3,
  Download,
  Home,
  Hourglass,
  Image as ImageIcon,
  Moon,
  Settings,
  Shield,
  Sun,
} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import {AppLimitsView} from './components/AppLimitsView';
import {BlockedPreviewModal} from './components/BlockedPreviewModal';
import {FloatingIndicator, type FloatingIndicatorData} from './components/FloatingIndicator';
import {FocusModeView} from './components/FocusModeView';
import {HomeView} from './components/HomeView';
import {SettingsAndAndroidView} from './components/SettingsAndAndroidView';
import {StatisticsView} from './components/StatisticsView';
import {WallpapersView} from './components/WallpapersView';
import {createInitialState} from './data/seedData';
import type {GuardianState, MonitoredApp, NavTabId, PermissionItem} from './types';
import {isInsideWorkHours} from './utils/format';

const STORAGE_KEY = 'focus_guardian_state_v1';
const DAY_MS = 24 * 60 * 60 * 1000;

function loadState(): GuardianState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as GuardianState;
    if (!parsed || !Array.isArray(parsed.apps)) return createInitialState();
    const now = Date.now();
    // Auto-rollover legitimately expired 24-hour locks on load
    const rolledApps = parsed.apps.map((app) => {
      if (app.lockedUntilEpochMs > 0 && app.lockedUntilEpochMs <= now) {
        return {
          ...app,
          usedMinutesToday: 0,
          lockedUntilEpochMs: 0,
          cycleStartEpochMs: now,
        };
      }
      return app;
    });
    return {
      ...parsed,
      adultBlockerEnabled: Boolean(parsed.adultBlockerEnabled),
      customBlockedDomains: Array.isArray(parsed.customBlockedDomains) ? parsed.customBlockedDomains : [],
      adultLockVault: parsed.adultLockVault ?? null,
      instagramReelsLockedUntilEpochMs:
        typeof parsed.instagramReelsLockedUntilEpochMs === 'number'
          ? parsed.instagramReelsLockedUntilEpochMs > now
            ? parsed.instagramReelsLockedUntilEpochMs
            : 0
          : 0,
      apps: rolledApps,
      lastWallClockEpochMs: now,
    };
  } catch {
    return createInitialState();
  }
}

const NAV_ITEMS: Array<{id: NavTabId; label: string; shortLabel: string; icon: typeof Home}> = [
  {id: 'home', label: 'Home', shortLabel: 'Home', icon: Home},
  {id: 'limits', label: 'App Limits', shortLabel: 'Limits', icon: Shield},
  {id: 'focus', label: 'Focus Mode', shortLabel: 'Focus', icon: Hourglass},
  {id: 'stats', label: 'Statistics', shortLabel: 'Stats', icon: BarChart3},
  {id: 'wallpapers', label: 'Wallpapers', shortLabel: 'Walls', icon: ImageIcon},
  {id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings},
];

export default function App() {
  const [state, setState] = useState<GuardianState>(loadState);
  const [activeTab, setActiveTab] = useState<NavTabId>('home');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [overlayData, setOverlayData] = useState<FloatingIndicatorData | null>(null);
  const [blockedPreview, setBlockedPreview] = useState<{
    appName: string;
    reason: string;
    unlockAtEpochMs: number;
  } | null>(null);

  // Sync Tailwind v4 class-based dark mode on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.darkMode]);

  // Persist state to localStorage across reloads
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  // Live 1-second clock tick for countdown timers, wallpaper live time, and auto-completion
  useEffect(() => {
    const interval = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      setState((prev) => {
        let changed = false;
        let nextActiveFocus = prev.activeFocus;
        let nextSessions = prev.focusSessions;

        if (prev.activeFocus && prev.activeFocus.endsAtEpochMs <= current) {
          const blockedNames = prev.activeFocus.blockedPackages.map(
            (pkg) => prev.apps.find((a) => a.packageName === pkg)?.name ?? pkg
          );
          nextSessions = [
            {
              id: `fs-${current}`,
              label: prev.activeFocus.label,
              plannedMinutes: prev.activeFocus.durationMinutes,
              completedMinutes: prev.activeFocus.durationMinutes,
              completedAtIso: new Date(current).toISOString(),
              blockedAppNames: blockedNames,
            },
            ...prev.focusSessions,
          ];
          nextActiveFocus = null;
          changed = true;
        }

        const nextApps = prev.apps.map((app) => {
          if (app.lockedUntilEpochMs > 0 && app.lockedUntilEpochMs <= current) {
            changed = true;
            return {...app, usedMinutesToday: 0, lockedUntilEpochMs: 0, cycleStartEpochMs: current};
          }
          return app;
        });

        let nextReelsLock = prev.instagramReelsLockedUntilEpochMs;
        if (nextReelsLock > 0 && nextReelsLock <= current) {
          nextReelsLock = 0;
          changed = true;
        }

        if (!changed) return prev;
        return {
          ...prev,
          apps: nextApps,
          activeFocus: nextActiveFocus,
          focusSessions: nextSessions,
          instagramReelsLockedUntilEpochMs: nextReelsLock,
        };
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const hasOverlayPermission = state.permissions.find((p) => p.id === 'overlay')?.granted ?? false;

  const triggerOverlayOrBlock = useCallback(
    (app: MonitoredApp) => {
      const current = Date.now();
      if (state.activeFocus && state.activeFocus.endsAtEpochMs > current && state.activeFocus.blockedPackages.includes(app.packageName)) {
        setBlockedPreview({
          appName: app.name,
          reason: `Focus Session active: ${state.activeFocus.label}`,
          unlockAtEpochMs: state.activeFocus.endsAtEpochMs,
        });
        return;
      }

      if (app.lockedUntilEpochMs > current) {
        setBlockedPreview({
          appName: app.name,
          reason: `Daily allowance reached (${app.dailyLimitMinutes} min / 24h cycle)`,
          unlockAtEpochMs: app.lockedUntilEpochMs,
        });
        return;
      }

      if (
        state.strictWorkHoursEnabled &&
        app.isRestricted &&
        app.isDistracting &&
        isInsideWorkHours(new Date(current), state.workStartHour, state.workEndHour)
      ) {
        const end = new Date(current);
        end.setHours(state.workEndHour, 0, 0, 0);
        if (end.getTime() <= current) end.setDate(end.getDate() + 1);
        setBlockedPreview({
          appName: app.name,
          reason: `Strict Working Hours (${String(state.workStartHour).padStart(2, '0')}:00–${String(state.workEndHour).padStart(2, '0')}:00)`,
          unlockAtEpochMs: end.getTime(),
        });
        return;
      }

      if (state.floatingOverlayEnabled) {
        setOverlayData({
          appName: app.name,
          usedMinutes: app.usedMinutesToday,
          remainingMinutes: Math.max(0, app.dailyLimitMinutes - app.usedMinutesToday),
          isFallbackNotification: !hasOverlayPermission,
        });
      }
    },
    [state.activeFocus, state.floatingOverlayEnabled, state.strictWorkHoursEnabled, state.workEndHour, state.workStartHour, hasOverlayPermission]
  );

  const handleToggleRestriction = (packageName: string) => {
    setState((prev) => ({
      ...prev,
      apps: prev.apps.map((app) => {
        if (app.packageName !== packageName || app.lockedUntilEpochMs > Date.now()) return app;
        return {...app, isRestricted: !app.isRestricted};
      }),
    }));
  };

  const handleUpdateLimit = (packageName: string, minutes: number) => {
    setState((prev) => ({
      ...prev,
      apps: prev.apps.map((app) => {
        if (app.packageName !== packageName || app.lockedUntilEpochMs > Date.now()) return app;
        return {...app, dailyLimitMinutes: minutes};
      }),
    }));
  };

  const handleLockInstagramReels = () => {
    const current = Date.now();
    setState((prev) => {
      if (prev.instagramReelsLockedUntilEpochMs > current) return prev;
      return {...prev, instagramReelsLockedUntilEpochMs: current + DAY_MS};
    });
  };

  const handleTestInstagramReels = () => {
    const current = Date.now();
    if (state.instagramReelsLockedUntilEpochMs > current) {
      setBlockedPreview({
        appName: 'Instagram Reels',
        reason: 'Instagram Reels blocked for 24 hours (cannot reset early)',
        unlockAtEpochMs: state.instagramReelsLockedUntilEpochMs,
      });
    }
  };

  const handleSimulateUsage = (packageName: string, addMinutes: number) => {
    const current = Date.now();
    let appToNotify: MonitoredApp | null = null;
    setState((prev) => {
      const nextApps = prev.apps.map((app) => {
        if (app.packageName !== packageName || app.lockedUntilEpochMs > current) return app;
        const nextUsed = app.usedMinutesToday + Math.max(0, addMinutes);
        const exhausted = app.isRestricted && nextUsed >= app.dailyLimitMinutes;
        const updated: MonitoredApp = {
          ...app,
          usedMinutesToday: nextUsed,
          opensToday: app.opensToday + 1,
          lockedUntilEpochMs: exhausted ? current + DAY_MS : app.lockedUntilEpochMs,
        };
        appToNotify = updated;
        return updated;
      });
      return {...prev, apps: nextApps};
    });

    window.setTimeout(() => {
      if (!appToNotify) return;
      const target = appToNotify as MonitoredApp;
      if (target.lockedUntilEpochMs > Date.now()) {
        setBlockedPreview({
          appName: target.name,
          reason: `Daily allowance reached (${target.dailyLimitMinutes} min / 24h cycle)`,
          unlockAtEpochMs: target.lockedUntilEpochMs,
        });
      } else {
        setOverlayData({
          appName: target.name,
          usedMinutes: target.usedMinutesToday,
          remainingMinutes: Math.max(0, target.dailyLimitMinutes - target.usedMinutesToday),
          isFallbackNotification: !hasOverlayPermission,
        });
      }
    }, 20);
  };

  const handleStartFocus = (label: string, minutes: number, blockedPackages: string[]) => {
    const current = Date.now();
    setState((prev) => ({
      ...prev,
      activeFocus: {
        label,
        durationMinutes: minutes,
        startedAtEpochMs: current,
        endsAtEpochMs: current + minutes * 60 * 1000,
        blockedPackages,
      },
    }));
  };

  const handleCompleteFocusEarly = () => {
    const current = Date.now();
    setState((prev) => {
      if (!prev.activeFocus) return prev;
      const elapsedMin = Math.max(1, Math.round((current - prev.activeFocus.startedAtEpochMs) / 60000));
      const blockedNames = prev.activeFocus.blockedPackages.map(
        (pkg) => prev.apps.find((a) => a.packageName === pkg)?.name ?? pkg
      );
      return {
        ...prev,
        activeFocus: null,
        focusSessions: [
          {
            id: `fs-${current}`,
            label: prev.activeFocus.label,
            plannedMinutes: prev.activeFocus.durationMinutes,
            completedMinutes: elapsedMin,
            completedAtIso: new Date(current).toISOString(),
            blockedAppNames: blockedNames,
          },
          ...prev.focusSessions,
        ],
      };
    });
  };

  const handleTogglePermission = (id: PermissionItem['id']) => {
    setState((prev) => ({
      ...prev,
      permissions: prev.permissions.map((p) => (p.id === id ? {...p, granted: !p.granted} : p)),
    }));
  };

  const liveBlockedRemaining = blockedPreview
    ? Math.max(0, blockedPreview.unlockAtEpochMs - nowMs)
    : 0;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 p-5 justify-between">
        <div className="space-y-8">
          <div className="px-2">
            <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              Focus Guardian
            </span>
          </div>

          <nav className="space-y-1" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3 min-h-[44px] rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 pt-4 border-t border-slate-100 dark:border-slate-800">
          <a
            href="/api/export-android-zip"
            download="FocusGuardian-Android-Project.zip"
            className="w-full flex items-center justify-center gap-2 min-h-[42px] px-3 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            Android Project (.zip)
          </a>
          <button
            type="button"
            onClick={() => setState((p) => ({...p, darkMode: !p.darkMode}))}
            className="w-full flex items-center justify-center gap-2 min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {state.darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            {state.darkMode ? 'Light mode' : 'Dark mode'}
          </button>
        </div>
      </aside>

      {/* Mobile Compact Header */}
      <header className="lg:hidden sticky top-0 z-30 h-14 px-4 flex items-center justify-between gap-4 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
        <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
          Focus Guardian
        </span>
        <button
          type="button"
          onClick={() => setState((p) => ({...p, darkMode: !p.darkMode}))}
          aria-label="Toggle theme"
          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          {state.darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 pb-24 lg:pb-12">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-10">
          {activeTab === 'home' && (
            <HomeView
              state={state}
              nowMs={nowMs}
              onNavigate={setActiveTab}
              onTriggerOverlay={triggerOverlayOrBlock}
              onOpenLockPreview={() => setActiveTab('settings')}
            />
          )}
          {activeTab === 'limits' && (
            <AppLimitsView
              state={state}
              nowMs={nowMs}
              onToggleRestriction={handleToggleRestriction}
              onUpdateLimit={handleUpdateLimit}
              onSimulateUsage={handleSimulateUsage}
              onToggleWorkHours={(enabled) => setState((p) => ({...p, strictWorkHoursEnabled: enabled}))}
              onUpdateWorkHours={(start, end) => setState((p) => ({...p, workStartHour: start, workEndHour: end}))}
              onAttemptOpenApp={triggerOverlayOrBlock}
              onLockInstagramReels={handleLockInstagramReels}
              onTestInstagramReels={handleTestInstagramReels}
            />
          )}
          {activeTab === 'focus' && (
            <FocusModeView
              state={state}
              nowMs={nowMs}
              onStartFocus={handleStartFocus}
              onCompleteFocusEarly={handleCompleteFocusEarly}
            />
          )}
          {activeTab === 'stats' && <StatisticsView state={state} />}
          {activeTab === 'wallpapers' && (
            <WallpapersView
              state={state}
              nowMs={nowMs}
              onSelectPreset={(id) => setState((p) => ({...p, selectedWallpaperId: id}))}
            />
          )}
          {activeTab === 'settings' && (
            <SettingsAndAndroidView
              state={state}
              nowMs={nowMs}
              onToggleDarkMode={() => setState((p) => ({...p, darkMode: !p.darkMode}))}
              onToggleOverlay={() => setState((p) => ({...p, floatingOverlayEnabled: !p.floatingOverlayEnabled}))}
              onToggleLockScreenPublic={() => setState((p) => ({...p, lockScreenPublic: !p.lockScreenPublic}))}
              onUpdateDailyGoal={(minutes) => setState((p) => ({...p, dailyGoalMinutes: minutes}))}
              onTogglePermission={handleTogglePermission}
              onEnableAdultWithVault={(vault) =>
                setState((p) => ({...p, adultBlockerEnabled: true, adultLockVault: vault}))
              }
              onUpdateAdultVault={(vault) =>
                setState((p) => ({...p, adultLockVault: vault}))
              }
              onDisableAdultAfterUnlock={() =>
                setState((p) => ({
                  ...p,
                  adultBlockerEnabled: false,
                  adultLockVault: p.adultLockVault
                    ? {...p.adultLockVault, failedAttempts: 0, lockoutUntilEpochMs: 0}
                    : null,
                }))
              }
              onAddBlockedDomain={(domain) =>
                setState((p) => ({
                  ...p,
                  customBlockedDomains: p.customBlockedDomains.includes(domain)
                    ? p.customBlockedDomains
                    : [...p.customBlockedDomains, domain],
                }))
              }
              onRemoveBlockedDomainAfterUnlock={(domain) =>
                setState((p) => ({
                  ...p,
                  customBlockedDomains: p.customBlockedDomains.filter((d) => d !== domain),
                }))
              }
            />
          )}
        </div>
      </main>

      {/* Mobile Bottom Tab Bar (Thumb Zone) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 grid grid-cols-6 items-center bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center min-h-[48px] transition-colors cursor-pointer ${
                active ? 'text-teal-700 dark:text-teal-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium mt-0.5 truncate max-w-full">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Auto-dismissing Floating Overlay Indicator */}
      <FloatingIndicator data={overlayData} onDismiss={() => setOverlayData(null)} />

      {/* Non-bypassable Blocked App Modal */}
      <BlockedPreviewModal
        data={blockedPreview ? {...blockedPreview, remainingMs: liveBlockedRemaining} : null}
        onClose={() => setBlockedPreview(null)}
      />
    </div>
  );
}
