import {useMemo, useState} from 'react';
import {MILESTONES, MONTHLY_REPORT, WEEKLY_REPORT, buildStreakCalendar} from '../data/seedData';
import type {GuardianState} from '../types';
import {formatDurationCompact} from '../utils/format';

interface StatisticsViewProps {
  state: GuardianState;
}

export function StatisticsView({state}: StatisticsViewProps) {
  const [range, setRange] = useState<'weekly' | 'monthly'>('weekly');
  const calendar = useMemo(() => buildStreakCalendar(state.challengeDay), [state.challengeDay]);
  const [selectedDayIso, setSelectedDayIso] = useState<string>(calendar[calendar.length - 1].dateIso);

  const reportData = range === 'weekly' ? WEEKLY_REPORT : MONTHLY_REPORT;
  const maxVal = Math.max(...reportData.map((d) => d.screenMinutes), 120);

  const mostUsed = [...state.apps]
    .sort((a, b) => b.usedMinutesToday - a.usedMinutesToday)
    .slice(0, 6);
  const maxAppMins = Math.max(...mostUsed.map((a) => a.usedMinutesToday), 30);

  const selectedDay = calendar.find((d) => d.dateIso === selectedDayIso) ?? calendar[calendar.length - 1];
  const metCount = calendar.filter((d) => d.status === 'met' || d.status === 'today').length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            UsageStatsManager Reports
            <span className="mx-1.5" aria-hidden="true">·</span>
            Today vs previous days
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Statistics &amp; Streak Calendar
          </h1>
        </div>
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 self-start">
          <button
            type="button"
            onClick={() => setRange('weekly')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              range === 'weekly'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Weekly
          </button>
          <button
            type="button"
            onClick={() => setRange('monthly')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              range === 'monthly'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Monthly
          </button>
        </div>
      </div>

      {/* Screen Time Comparison Chart */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {range === 'weekly' ? 'Last 7 Days Screen Time' : 'Last 4 Weeks Daily Average'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Slate shows total screen time; teal shows distracting app usage against your {state.dailyGoalMinutes}m goal.
            </p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Goal line: {state.dailyGoalMinutes}m
          </span>
        </div>

        <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end h-52 pt-4" style={range === 'monthly' ? {gridTemplateColumns: 'repeat(4, minmax(0, 1fr))'} : undefined}>
          {reportData.map((point) => {
            const totalPct = Math.round((point.screenMinutes / maxVal) * 100);
            const distPct = Math.round((point.distractingMinutes / maxVal) * 100);
            return (
              <div key={point.label} className="flex flex-col items-center gap-2 h-full justify-end">
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {formatDurationCompact(point.screenMinutes)}
                </span>
                <div className="relative w-full max-w-[44px] h-36 flex items-end justify-center">
                  <div
                    className="w-full rounded-t-lg bg-slate-200 dark:bg-slate-800 relative overflow-hidden"
                    style={{height: `${Math.max(10, totalPct)}%`}}
                  >
                    <div
                      className={`absolute bottom-0 left-0 right-0 rounded-t-sm ${
                        point.goalMet ? 'bg-teal-600 dark:bg-teal-500' : 'bg-amber-500'
                      }`}
                      style={{height: `${Math.min(100, Math.round((distPct / Math.max(1, totalPct)) * 100))}%`}}
                    />
                  </div>
                </div>
                <span className={`text-xs ${point.label === 'Today' ? 'font-semibold text-teal-700 dark:text-teal-400' : 'text-slate-500 dark:text-slate-400'}`}>
                  {point.label}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Most Used Apps + Streak Calendar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Most Frequently Used Today
          </h2>
          <div className="space-y-4">
            {mostUsed.map((app) => {
              const pct = Math.round((app.usedMinutesToday / maxAppMins) * 100);
              return (
                <div key={app.packageName} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {app.name}
                      <span className="ml-2 text-xs font-normal text-slate-500 dark:text-slate-400 tabular-nums">
                        {app.opensToday} opens
                      </span>
                    </span>
                    <span className="font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                      {app.usedMinutesToday}m
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${app.isDistracting ? 'bg-amber-500' : 'bg-teal-600 dark:bg-teal-400'}`}
                      style={{width: `${Math.max(app.usedMinutesToday > 0 ? 4 : 0, pct)}%`}}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              28-Day Consistency Streak
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {metCount} / 28 days successful
              <span className="mx-1.5" aria-hidden="true">·</span>
              Current streak: {state.currentStreak} days
            </p>
          </div>

          <div className="grid grid-cols-7 gap-2">
            {calendar.map((entry) => {
              const isSelected = entry.dateIso === selectedDayIso;
              const style =
                entry.status === 'today'
                  ? 'bg-teal-700 dark:bg-teal-500 text-white'
                  : entry.status === 'met'
                    ? 'bg-teal-100 dark:bg-teal-950/70 text-teal-900 dark:text-teal-200'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 line-through';
              return (
                <button
                  key={entry.dateIso}
                  type="button"
                  onClick={() => setSelectedDayIso(entry.dateIso)}
                  className={`min-h-[42px] rounded-xl text-xs font-medium tabular-nums transition-transform cursor-pointer ${style} ${
                    isSelected ? 'ring-2 ring-slate-900 dark:ring-white ring-offset-2 dark:ring-offset-slate-900' : ''
                  }`}
                >
                  D{entry.dayNumber}
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <span className="font-medium text-slate-900 dark:text-slate-100 tabular-nums">
              Day {selectedDay.dayNumber} · {selectedDay.displayDate} ·{' '}
              {selectedDay.status === 'missed' ? 'Goal missed' : selectedDay.status === 'today' ? 'In progress' : 'Goal met'}
            </span>
            <span className="text-slate-500 dark:text-slate-400 tabular-nums">
              Distracting: {selectedDay.distractingMinutes}m · Focused: {selectedDay.focusMinutes}m
            </span>
          </div>
        </section>
      </div>

      {/* Milestones */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Personal Milestones
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {MILESTONES.map((m) => {
            const reached = state.currentStreak >= m.day || state.bestStreak >= m.day;
            return (
              <div
                key={m.day}
                className={`rounded-2xl border p-4 space-y-1.5 ${
                  reached
                    ? 'bg-teal-50/70 dark:bg-teal-950/30 border-teal-200 dark:border-teal-800'
                    : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800'
                }`}
              >
                <p className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400 tabular-nums">
                  Day {m.day} · {reached ? 'Reached' : 'Upcoming'}
                </p>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{m.title}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{m.detail}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
