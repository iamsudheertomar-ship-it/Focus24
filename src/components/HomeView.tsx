import {ArrowDownRight, ArrowRight, Bell, Hourglass, Lock, Play, ShieldAlert} from 'lucide-react';
import type {GuardianState, MonitoredApp, NavTabId} from '../types';
import {DAILY_QUOTES} from '../data/seedData';
import {formatCountdownHms, formatDurationCompact} from '../utils/format';

interface HomeViewProps {
  state: GuardianState;
  nowMs: number;
  onNavigate: (tab: NavTabId) => void;
  onTriggerOverlay: (app: MonitoredApp) => void;
  onOpenLockPreview: () => void;
}

export function HomeView({
  state,
  nowMs,
  onNavigate,
  onTriggerOverlay,
  onOpenLockPreview,
}: HomeViewProps) {
  const totalScreenToday = state.apps.reduce((sum, a) => sum + a.usedMinutesToday, 0);
  const distractingToday = state.apps.filter((a) => a.isDistracting).reduce((sum, a) => sum + a.usedMinutesToday, 0);
  const distractingYesterday = state.apps.filter((a) => a.isDistracting).reduce((sum, a) => sum + a.yesterdayMinutes, 0);
  const totalFocused = state.focusSessions.reduce((sum, s) => sum + s.completedMinutes, 0);
  const restrictedApps = state.apps.filter((a) => a.isRestricted);
  const lockedAppsCount = restrictedApps.filter((a) => a.lockedUntilEpochMs > nowMs).length;

  const pct = Math.min(100, Math.round((distractingToday / Math.max(1, state.dailyGoalMinutes)) * 100));
  const deltaVsYesterday = distractingYesterday - distractingToday;
  const quote = DAILY_QUOTES[(state.challengeDay - 1) % DAILY_QUOTES.length];

  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - pct / 100);
  const overGoal = distractingToday > state.dailyGoalMinutes;

  const focusRemainingMs = state.activeFocus ? Math.max(0, state.activeFocus.endsAtEpochMs - nowMs) : 0;

  return (
    <div className="space-y-8">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Day {String(state.challengeDay).padStart(2, '0')}
            <span className="mx-1.5" aria-hidden="true">·</span>
            Streak {state.currentStreak} consecutive days
            <span className="mx-1.5" aria-hidden="true">·</span>
            {new Date(nowMs).toLocaleDateString('en-US', {weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'})}
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Digital Wellness Overview
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('focus')}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Play className="w-4 h-4" />
          {focusRemainingMs > 0 ? 'View Focus Session' : 'Start Focus Session'}
        </button>
      </div>

      {/* Primary Focal Anchor + Supporting Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 flex flex-col justify-between gap-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Daily Distraction Budget
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                Goal: {state.dailyGoalMinutes} min maximum today
              </p>
            </div>
            <span className={`text-xs font-medium whitespace-nowrap ${overGoal ? 'text-red-600 dark:text-red-400' : 'text-teal-700 dark:text-teal-400'}`}>
              {overGoal ? 'Over goal' : 'On track'}
            </span>
          </div>

          <div className="flex items-center gap-6">
            <div className="relative w-32 h-32 shrink-0">
              <svg viewBox="0 0 128 128" className="w-full h-full -rotate-90" aria-hidden="true">
                <circle
                  cx="64"
                  cy="64"
                  r={radius}
                  fill="none"
                  strokeWidth="10"
                  className="stroke-slate-100 dark:stroke-slate-800"
                />
                <circle
                  cx="64"
                  cy="64"
                  r={radius}
                  fill="none"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className={overGoal ? 'stroke-red-500' : pct > 80 ? 'stroke-amber-500' : 'stroke-teal-600 dark:stroke-teal-400'}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
                  {distractingToday}m
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  of {state.dailyGoalMinutes}m
                </span>
              </div>
            </div>

            <div className="space-y-2.5 min-w-0">
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {overGoal
                  ? `You are ${distractingToday - state.dailyGoalMinutes}m past today's target. Keep restricted apps paused.`
                  : `${state.dailyGoalMinutes - distractingToday} minutes of distracting budget remaining today.`}
              </p>
              <p className="text-xs text-teal-700 dark:text-teal-400 flex items-center gap-1 tabular-nums">
                <ArrowDownRight className="w-3.5 h-3.5 shrink-0" />
                {deltaVsYesterday >= 0
                  ? `${deltaVsYesterday}m less than yesterday (${distractingYesterday}m)`
                  : `${Math.abs(deltaVsYesterday)}m more than yesterday`}
              </p>
            </div>
          </div>

          <p className="text-xs italic text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-4">
            “{quote}”
          </p>
        </section>

        {/* Metrics Grid */}
        <section className="lg:col-span-7 grid grid-cols-2 gap-4 sm:gap-6">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col justify-between">
            <span className="text-xs text-slate-500 dark:text-slate-400">Daily screen time</span>
            <div className="mt-4">
              <p className="font-mono text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
                {formatDurationCompact(totalScreenToday)}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                {state.apps.reduce((s, a) => s + a.opensToday, 0)} total app opens today
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col justify-between">
            <span className="text-xs text-slate-500 dark:text-slate-400">Focused time saved</span>
            <div className="mt-4">
              <p className="font-mono text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
                {formatDurationCompact(totalFocused)}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                Across {state.focusSessions.length} completed sessions
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col justify-between">
            <span className="text-xs text-slate-500 dark:text-slate-400">Restricted apps locked</span>
            <div className="mt-4">
              <p className="font-mono text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
                {lockedAppsCount} / {restrictedApps.length}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {state.strictWorkHoursEnabled
                  ? `Work hours lock ${String(state.workStartHour).padStart(2, '0')}:00–${String(state.workEndHour).padStart(2, '0')}:00`
                  : '24-hour allowance mode'}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col justify-between">
            <span className="text-xs text-slate-500 dark:text-slate-400">Consistency streak</span>
            <div className="mt-4">
              <p className="font-mono text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
                {state.currentStreak} days
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                Best streak: {state.bestStreak} days
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Active Focus Banner */}
      {state.activeFocus && focusRemainingMs > 0 && (
        <div className="rounded-2xl bg-teal-900 text-teal-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <Hourglass className="w-5 h-5 text-teal-300 shrink-0" />
            <div>
              <p className="text-sm font-semibold">{state.activeFocus.label} is running</p>
              <p className="text-xs text-teal-200">
                {state.activeFocus.blockedPackages.length} distracting apps locked until session ends
              </p>
            </div>
          </div>
          <span className="font-mono text-2xl font-semibold tabular-nums">
            {formatCountdownHms(focusRemainingMs)}
          </span>
        </div>
      )}

      {/* Active Instagram Reels 24-Hour Lock */}
      {state.instagramReelsLockedUntilEpochMs > nowMs && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Lock className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
            <p className="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100">
              Instagram Reels locked for 24 hours · Cannot be reset early
            </p>
          </div>
          <span className="font-mono text-sm font-semibold text-red-600 dark:text-red-400 tabular-nums whitespace-nowrap">
            {formatCountdownHms(state.instagramReelsLockedUntilEpochMs - nowMs)}
          </span>
        </div>
      )}

      {/* Restricted Apps Allowance List */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Restricted App Allowances
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tap Preview Overlay to see the non-intrusive floating screen-time reminder.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('limits')}
            className="inline-flex items-center gap-1 text-sm font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Manage Limits
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
          {restrictedApps.map((app) => {
            const locked = app.lockedUntilEpochMs > nowMs;
            const remaining = Math.max(0, app.dailyLimitMinutes - app.usedMinutesToday);
            const ratio = Math.min(100, Math.round((app.usedMinutesToday / Math.max(1, app.dailyLimitMinutes)) * 100));
            return (
              <div key={app.packageName} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {app.name}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {app.category}
                    </span>
                    {locked && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400">
                        <Lock className="w-3 h-3" />
                        Locked
                      </span>
                    )}
                  </div>
                  <div className="mt-2 h-1.5 w-full max-w-sm rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        locked ? 'bg-red-500' : ratio >= 80 ? 'bg-amber-500' : 'bg-teal-600 dark:bg-teal-400'
                      }`}
                      style={{width: `${ratio}%`}}
                    />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
                    Used {app.usedMinutesToday}m of {app.dailyLimitMinutes}m daily allowance
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    {locked
                      ? `Unlocks in ${formatCountdownHms(app.lockedUntilEpochMs - nowMs)}`
                      : `${remaining}m remaining`}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onTriggerOverlay(app)}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {locked ? 'Test Block Screen' : 'Preview Overlay'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Quick Motivation Tools */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={onOpenLockPreview}
          className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 hover:border-teal-600/50 transition-colors flex items-start gap-4 cursor-pointer"
        >
          <Bell className="w-5 h-5 text-teal-700 dark:text-teal-400 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Lock-Screen Motivation Preview
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Inspect how daily goal alerts, morning reminders, and evening summaries appear on a locked Android screen.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('wallpapers')}
          className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 hover:border-teal-600/50 transition-colors flex items-start gap-4 cursor-pointer"
        >
          <ShieldAlert className="w-5 h-5 text-teal-700 dark:text-teal-400 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Day {String(state.challengeDay).padStart(2, '0')} Wallpaper Challenge
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Preview and download today’s 1080×1920 wallpaper with your live streak, date, and focus quote.
            </p>
          </div>
        </button>
      </section>
    </div>
  );
}
