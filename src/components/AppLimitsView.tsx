import {Lock, ShieldCheck} from 'lucide-react';
import type {GuardianState, MonitoredApp} from '../types';
import {formatCountdownHms, formatHourLabel, isInsideWorkHours} from '../utils/format';

interface AppLimitsViewProps {
  state: GuardianState;
  nowMs: number;
  onToggleRestriction: (packageName: string) => void;
  onUpdateLimit: (packageName: string, minutes: number) => void;
  onSimulateUsage: (packageName: string, addMinutes: number) => void;
  onToggleWorkHours: (enabled: boolean) => void;
  onUpdateWorkHours: (start: number, end: number) => void;
  onAttemptOpenApp: (app: MonitoredApp) => void;
  onLockInstagramReels: () => void;
  onTestInstagramReels: () => void;
}

export function AppLimitsView({
  state,
  nowMs,
  onToggleRestriction,
  onUpdateLimit,
  onSimulateUsage,
  onToggleWorkHours,
  onUpdateWorkHours,
  onAttemptOpenApp,
  onLockInstagramReels,
  onTestInstagramReels,
}: AppLimitsViewProps) {
  const workHoursActiveNow =
    state.strictWorkHoursEnabled && isInsideWorkHours(new Date(nowMs), state.workStartHour, state.workEndHour);
  const reelsRemainingMs =
    state.instagramReelsLockedUntilEpochMs > nowMs ? state.instagramReelsLockedUntilEpochMs - nowMs : 0;
  const reelsLocked = reelsRemainingMs > 0;

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Smart App Blocking
          <span className="mx-1.5" aria-hidden="true">·</span>
          24-hour non-bypassable allowance cycle
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          App Limits
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
          Set per-app daily usage allowances. Once exhausted, the app locks automatically until the next 24-hour cycle—no manual reset or extension button is provided.
        </p>
      </div>

      {/* Strict Working Hours */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Strict Working Hours Lock
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Blocks all restricted distracting apps automatically during your scheduled work window.
              {workHoursActiveNow ? ' Currently active right now.' : ''}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={state.strictWorkHoursEnabled}
            onClick={() => onToggleWorkHours(!state.strictWorkHoursEnabled)}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
              state.strictWorkHoursEnabled ? 'bg-teal-700 dark:bg-teal-500' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                state.strictWorkHoursEnabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <span>Start</span>
            <select
              value={state.workStartHour}
              onChange={(e) => onUpdateWorkHours(Number(e.target.value), state.workEndHour)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-sm text-slate-900 dark:text-slate-100 tabular-nums"
            >
              {Array.from({length: 24}, (_, h) => (
                <option key={h} value={h}>{formatHourLabel(h)}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <span>End</span>
            <select
              value={state.workEndHour}
              onChange={(e) => onUpdateWorkHours(state.workStartHour, Number(e.target.value))}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-sm text-slate-900 dark:text-slate-100 tabular-nums"
            >
              {Array.from({length: 24}, (_, h) => (
                <option key={h} value={h}>{formatHourLabel(h)}</option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {/* Instagram Reels 24-Hour Non-Resettable Lock */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="flex items-center gap-2">
              <Lock className={`w-4 h-4 ${reelsLocked ? 'text-red-600 dark:text-red-400' : 'text-teal-700 dark:text-teal-400'}`} />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Instagram Reels Blocker (24 Hours)
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {reelsLocked
                ? 'Reels inside Instagram are strictly blocked. There is no option to disable, cancel, or reset this lock before 24 hours pass.'
                : 'Blocks only Instagram Reels for a full 24 hours so you can still access DMs and regular posts. Once started, you cannot turn it off or reset it until 24 hours pass.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {reelsLocked ? (
              <>
                <span className="font-mono text-sm font-semibold text-red-600 dark:text-red-400 tabular-nums whitespace-nowrap">
                  {formatCountdownHms(reelsRemainingMs)}
                </span>
                <button
                  type="button"
                  onClick={onTestInstagramReels}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Test Reels (Blocked)
                </button>
                <button
                  type="button"
                  disabled
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-400 dark:text-slate-500 whitespace-nowrap cursor-not-allowed"
                >
                  Locked · Cannot Reset
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onLockInstagramReels}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                Block Instagram Reels for 24 Hours
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Apps List */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
        {state.apps.map((app) => {
          const isLocked = app.lockedUntilEpochMs > nowMs;
          const remaining = Math.max(0, app.dailyLimitMinutes - app.usedMinutesToday);

          return (
            <div key={app.packageName} className="p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      {app.name}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {app.category}
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      {app.packageName}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                    Used today: {app.usedMinutesToday}m
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    Yesterday: {app.yesterdayMinutes}m
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    {isLocked
                      ? `Locked for ${formatCountdownHms(app.lockedUntilEpochMs - nowMs)}`
                      : `Remaining: ${remaining}m`}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {isLocked ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400">
                      <Lock className="w-3.5 h-3.5" />
                      Locked until next cycle
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onToggleRestriction(app.packageName)}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        app.isRestricted
                          ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800'
                          : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {app.isRestricted ? 'Restricted' : 'Unrestricted'}
                    </button>
                  )}
                </div>
              </div>

              {app.isRestricted && (
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-1">
                  <div className="flex items-center gap-3 flex-1 max-w-md">
                    <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      Daily limit
                    </span>
                    <input
                      type="range"
                      min={5}
                      max={120}
                      step={5}
                      disabled={isLocked}
                      value={app.dailyLimitMinutes}
                      onChange={(e) => onUpdateLimit(app.packageName, Number(e.target.value))}
                      aria-label={`Daily limit for ${app.name}`}
                      className="flex-1 accent-teal-700 disabled:opacity-40"
                    />
                    <span className="font-mono text-sm font-medium text-slate-900 dark:text-slate-100 w-12 text-right tabular-nums">
                      {app.dailyLimitMinutes}m
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onAttemptOpenApp(app)}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      {isLocked ? 'Open (Blocked)' : 'Simulate Open'}
                    </button>
                    {!isLocked && (
                      <>
                        <button
                          type="button"
                          onClick={() => onSimulateUsage(app.packageName, 5)}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors tabular-nums cursor-pointer"
                        >
                          +5m used
                        </button>
                        <button
                          type="button"
                          onClick={() => onSimulateUsage(app.packageName, remaining)}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/50 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors cursor-pointer"
                        >
                          Exhaust limit
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </section>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        On Android, usage limits and active lock timestamps are stored in Room (`allowBackup="false"`) and paired with monotonic `SystemClock.elapsedRealtime()` so rolling the device clock backward cannot unlock an app mid-cycle.
      </p>
    </div>
  );
}
