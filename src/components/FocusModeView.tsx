import {Check, Hourglass, Lock, Play} from 'lucide-react';
import {useState} from 'react';
import {DAILY_QUOTES} from '../data/seedData';
import type {GuardianState} from '../types';
import {formatCountdownHms, formatDurationCompact} from '../utils/format';

interface FocusModeViewProps {
  state: GuardianState;
  nowMs: number;
  onStartFocus: (label: string, minutes: number, blockedPackages: string[]) => void;
  onCompleteFocusEarly: () => void;
}

const PRESET_DURATIONS = [25, 45, 60, 90, 120];

export function FocusModeView({
  state,
  nowMs,
  onStartFocus,
  onCompleteFocusEarly,
}: FocusModeViewProps) {
  const distractingApps = state.apps.filter((a) => a.isDistracting);
  const [label, setLabel] = useState('Deep Work Session');
  const [duration, setDuration] = useState(45);
  const [selectedPkgs, setSelectedPkgs] = useState<string[]>(
    distractingApps.filter((a) => a.isRestricted).map((a) => a.packageName)
  );

  const togglePkg = (pkg: string) => {
    setSelectedPkgs((prev) => (prev.includes(pkg) ? prev.filter((p) => p !== pkg) : [...prev, pkg]));
  };

  const activeRemainingMs = state.activeFocus
    ? Math.max(0, state.activeFocus.endsAtEpochMs - nowMs)
    : 0;
  const totalFocusedMinutes = state.focusSessions.reduce((sum, s) => sum + s.completedMinutes, 0);
  const quote = DAILY_QUOTES[(state.challengeDay + 1) % DAILY_QUOTES.length];

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          Total focused: {formatDurationCompact(totalFocusedMinutes)}
          <span className="mx-1.5" aria-hidden="true">·</span>
          {state.focusSessions.length} saved sessions
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Focus Mode
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
          Lock selected distracting applications for a fixed session. Apps stay blocked until the countdown reaches zero.
        </p>
      </div>

      {state.activeFocus && activeRemainingMs > 0 ? (
        <section className="rounded-2xl bg-slate-950 text-slate-50 border border-slate-800 p-8 sm:p-10 text-center space-y-6">
          <div className="inline-flex items-center gap-2 text-xs text-teal-300">
            <Hourglass className="w-4 h-4" />
            <span>{state.activeFocus.label} in progress</span>
          </div>
          <p className="font-mono text-5xl sm:text-6xl font-semibold tracking-tight tabular-nums">
            {formatCountdownHms(activeRemainingMs)}
          </p>
          <p className="text-sm text-slate-300 italic max-w-md mx-auto">“{quote}”</p>
          <div className="flex flex-wrap justify-center gap-2 pt-2 text-xs text-slate-400">
            {state.activeFocus.blockedPackages.map((pkg) => {
              const found = state.apps.find((a) => a.packageName === pkg);
              return (
                <span key={pkg} className="inline-flex items-center gap-1">
                  <Lock className="w-3 h-3 text-teal-400" />
                  {found?.name ?? pkg}
                </span>
              );
            })}
          </div>
          <div className="pt-4">
            <button
              type="button"
              onClick={onCompleteFocusEarly}
              className="min-h-[42px] px-4 py-2 rounded-lg border border-slate-700 text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Finish Preview Session &amp; Log Time
            </button>
          </div>
        </section>
      ) : (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 space-y-6">
            <div className="space-y-2">
              <label htmlFor="focus-label" className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Session intention
              </label>
              <input
                id="focus-label"
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Deep Work, Study Block"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400">Focus duration</p>
              <div className="flex flex-wrap gap-2">
                {PRESET_DURATIONS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDuration(mins)}
                    className={`min-h-[40px] px-4 rounded-xl text-sm font-medium tabular-nums transition-colors cursor-pointer ${
                      duration === mins
                        ? 'bg-teal-700 dark:bg-teal-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {mins} min
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Apps to lock during session ({selectedPkgs.length} selected)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {distractingApps.map((app) => {
                  const active = selectedPkgs.includes(app.packageName);
                  return (
                    <button
                      key={app.packageName}
                      type="button"
                      onClick={() => togglePkg(app.packageName)}
                      className={`flex items-center justify-between min-h-[44px] px-3.5 rounded-xl border text-sm transition-colors cursor-pointer ${
                        active
                          ? 'border-teal-600 dark:border-teal-500 bg-teal-50 dark:bg-teal-950/50 text-teal-900 dark:text-teal-200'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>{app.name}</span>
                      {active && <Check className="w-4 h-4 text-teal-700 dark:text-teal-400" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              disabled={selectedPkgs.length === 0}
              onClick={() => onStartFocus(label.trim() || 'Focus Session', duration, selectedPkgs)}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 disabled:opacity-40 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4" />
              Start {duration}-minute Focus Session
            </button>
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              How Strict Focus Works
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              When active on Android, <span className="font-mono text-xs">FocusMonitorAccessibilityService</span> compares every foreground app launch against your locked package list stored in Room. Opening a blocked app launches <span className="font-mono text-xs">BlockedAppActivity</span> with the live countdown.
            </p>
            <p className="text-xs italic text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
              “{quote}”
            </p>
          </div>
        </section>
      )}

      {/* Focus Session History */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Session History
        </h2>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
          {state.focusSessions.map((session) => (
            <div key={session.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {session.label}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {new Date(session.completedAtIso).toLocaleDateString('en-US', {month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'})}
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  Blocked: {session.blockedAppNames.join(', ')}
                </p>
              </div>
              <span className="font-mono text-sm font-semibold text-teal-700 dark:text-teal-400 tabular-nums">
                {session.completedMinutes} min
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
