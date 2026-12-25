import type {
  DailyReportPoint,
  GuardianState,
  StreakDayEntry,
  WallpaperPreset,
} from '../types';

export const WALLPAPER_PRESETS: WallpaperPreset[] = [
  {
    id: 'misty-pines',
    name: 'Misty Pines',
    subtitle: 'Dawn ridge photography',
    imageUrl: '/src/assets/images/wallpaper_misty_pines_1798194032382.jpg',
    gradientCss: 'linear-gradient(180deg, #0b2527 0%, #134e4a 52%, #0f172a 100%)',
    canvasStops: ['#0b2527', '#134e4a', '#0f172a'],
    accentHex: '#5eead4',
  },
  {
    id: 'calm-ocean',
    name: 'Calm Ocean',
    subtitle: 'Volcanic shoreline aerial',
    imageUrl: '/src/assets/images/wallpaper_calm_ocean_1798194033419.jpg',
    gradientCss: 'linear-gradient(180deg, #082f49 0%, #0f4c5c 50%, #090d16 100%)',
    canvasStops: ['#082f49', '#0f4c5c', '#090d16'],
    accentHex: '#7dd3fc',
  },
  {
    id: 'alpine-dusk',
    name: 'Alpine Dusk',
    subtitle: 'Granite peak above clouds',
    imageUrl: '/src/assets/images/wallpaper_alpine_dusk_1798194032998.jpg',
    gradientCss: 'linear-gradient(180deg, #1e293b 0%, #334155 58%, #0f172a 100%)',
    canvasStops: ['#1e293b', '#334155', '#0f172a'],
    accentHex: '#fcd34d',
  },
  {
    id: 'minimal-sand',
    name: 'Minimal Sand',
    subtitle: 'Blue hour dune ridges',
    imageUrl: '/src/assets/images/wallpaper_desert_minimal_1798194033898.jpg',
    gradientCss: 'linear-gradient(180deg, #292524 0%, #44403c 55%, #1c1917 100%)',
    canvasStops: ['#292524', '#44403c', '#1c1917'],
    accentHex: '#e7e5e4',
  },
  {
    id: 'slate-gradient',
    name: 'Deep Slate',
    subtitle: 'Pure minimal dark gradient',
    imageUrl: null,
    gradientCss: 'linear-gradient(160deg, #0f172a 0%, #134e4a 48%, #020617 100%)',
    canvasStops: ['#0f172a', '#134e4a', '#020617'],
    accentHex: '#5eead4',
  },
  {
    id: 'nordic-fog',
    name: 'Nordic Fog',
    subtitle: 'Soft architectural twilight',
    imageUrl: null,
    gradientCss: 'linear-gradient(170deg, #1e293b 0%, #0f172a 55%, #111827 100%)',
    canvasStops: ['#1e293b', '#0f172a', '#111827'],
    accentHex: '#cbd5e1',
  },
];

export const DAILY_QUOTES: string[] = [
  'Small progress every day leads to big results.',
  'Discipline is choosing what you want most over what you want now.',
  'Protect your attention like it is your most valuable asset.',
  'Quiet hours build loud achievements.',
  'Show up today, even when motivation is absent.',
  'Consistency compounds faster than intensity.',
  'Focus on the work that actually moves your life forward.',
  'You do not need more hours; you need fewer distractions.',
];

export const DAILY_REMINDERS: string[] = [
  'Your future is created by what you do today.',
  'Leave the phone face down during the first hour of work.',
  'One uninterrupted block beats ten distracted checks.',
  'Guard your mornings; the rest of the day follows.',
];

export const MILESTONES = [
  {day: 3, title: 'First Momentum', detail: '3 consecutive days under your distraction limit'},
  {day: 7, title: 'Full Week Discipline', detail: '7 days of consistent focus habits'},
  {day: 14, title: 'Two-Week Anchor', detail: '14 days resisting autopilot scrolling'},
  {day: 30, title: 'Monthly Guardian', detail: '30 days of intentional screen time'},
];

export const WEEKLY_REPORT: DailyReportPoint[] = [
  {label: 'Sat', screenMinutes: 238, distractingMinutes: 108, goalMet: false},
  {label: 'Sun', screenMinutes: 194, distractingMinutes: 82, goalMet: true},
  {label: 'Mon', screenMinutes: 162, distractingMinutes: 64, goalMet: true},
  {label: 'Tue', screenMinutes: 158, distractingMinutes: 58, goalMet: true},
  {label: 'Wed', screenMinutes: 171, distractingMinutes: 74, goalMet: true},
  {label: 'Thu', screenMinutes: 149, distractingMinutes: 52, goalMet: true},
  {label: 'Today', screenMinutes: 136, distractingMinutes: 46, goalMet: true},
];

export const MONTHLY_REPORT: DailyReportPoint[] = [
  {label: 'W1', screenMinutes: 254, distractingMinutes: 126, goalMet: false},
  {label: 'W2', screenMinutes: 218, distractingMinutes: 94, goalMet: false},
  {label: 'W3', screenMinutes: 176, distractingMinutes: 72, goalMet: true},
  {label: 'W4', screenMinutes: 156, distractingMinutes: 59, goalMet: true},
];

export function buildStreakCalendar(challengeDay: number): StreakDayEntry[] {
  const entries: StreakDayEntry[] = [];
  const today = new Date();
  for (let i = 27; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(today.getDate() - i);
    const dayNum = Math.max(1, challengeDay - i);
    const isToday = i === 0;
    const missed = !isToday && (i === 10 || i === 17 || i === 23);
    entries.push({
      dayNumber: dayNum,
      dateIso: date.toISOString().slice(0, 10),
      displayDate: date.toLocaleDateString('en-US', {month: 'short', day: 'numeric'}),
      status: isToday ? 'today' : missed ? 'missed' : 'met',
      distractingMinutes: isToday ? 46 : missed ? 104 + (i % 20) : 48 + (i * 3) % 34,
      focusMinutes: isToday ? 90 : missed ? 25 : 60 + (i * 7) % 75,
    });
  }
  return entries;
}

export function createInitialState(): GuardianState {
  const now = Date.now();
  const cycleStart = now - 6 * 60 * 60 * 1000;
  return {
    darkMode: false,
    floatingOverlayEnabled: true,
    strictWorkHoursEnabled: true,
    workStartHour: 9,
    workEndHour: 17,
    dailyGoalMinutes: 90,
    lockScreenPublic: true,
    challengeDay: 7,
    currentStreak: 7,
    bestStreak: 12,
    selectedWallpaperId: 'misty-pines',
    adultBlockerEnabled: false,
    customBlockedDomains: [],
    adultLockVault: null,
    instagramReelsLockedUntilEpochMs: 0,
    lastWallClockEpochMs: now,
    integrityNote: null,
    activeFocus: null,
    apps: [
      {
        packageName: 'com.instagram.android',
        name: 'Instagram',
        category: 'Social',
        isDistracting: true,
        isRestricted: true,
        dailyLimitMinutes: 30,
        usedMinutesToday: 18,
        yesterdayMinutes: 46,
        opensToday: 11,
        lockedUntilEpochMs: 0,
        cycleStartEpochMs: cycleStart,
      },
      {
        packageName: 'com.zhiliaoapp.musically',
        name: 'TikTok',
        category: 'Social',
        isDistracting: true,
        isRestricted: true,
        dailyLimitMinutes: 20,
        usedMinutesToday: 20,
        yesterdayMinutes: 38,
        opensToday: 8,
        lockedUntilEpochMs: now + (17 * 60 + 42) * 60 * 1000,
        cycleStartEpochMs: cycleStart,
      },
      {
        packageName: 'com.google.android.youtube',
        name: 'YouTube',
        category: 'Video',
        isDistracting: true,
        isRestricted: true,
        dailyLimitMinutes: 45,
        usedMinutesToday: 8,
        yesterdayMinutes: 54,
        opensToday: 4,
        lockedUntilEpochMs: 0,
        cycleStartEpochMs: cycleStart,
      },
      {
        packageName: 'com.twitter.android',
        name: 'X',
        category: 'Social',
        isDistracting: true,
        isRestricted: true,
        dailyLimitMinutes: 15,
        usedMinutesToday: 0,
        yesterdayMinutes: 22,
        opensToday: 0,
        lockedUntilEpochMs: 0,
        cycleStartEpochMs: cycleStart,
      },
      {
        packageName: 'com.reddit.frontpage',
        name: 'Reddit',
        category: 'Social',
        isDistracting: true,
        isRestricted: false,
        dailyLimitMinutes: 25,
        usedMinutesToday: 0,
        yesterdayMinutes: 14,
        opensToday: 0,
        lockedUntilEpochMs: 0,
        cycleStartEpochMs: cycleStart,
      },
      {
        packageName: 'com.netflix.mediaclient',
        name: 'Netflix',
        category: 'Entertainment',
        isDistracting: true,
        isRestricted: false,
        dailyLimitMinutes: 60,
        usedMinutesToday: 0,
        yesterdayMinutes: 35,
        opensToday: 0,
        lockedUntilEpochMs: 0,
        cycleStartEpochMs: cycleStart,
      },
      {
        packageName: 'com.notion.id',
        name: 'Notion',
        category: 'Productivity',
        isDistracting: false,
        isRestricted: false,
        dailyLimitMinutes: 180,
        usedMinutesToday: 42,
        yesterdayMinutes: 39,
        opensToday: 9,
        lockedUntilEpochMs: 0,
        cycleStartEpochMs: cycleStart,
      },
      {
        packageName: 'com.google.android.gm',
        name: 'Gmail',
        category: 'Communication',
        isDistracting: false,
        isRestricted: false,
        dailyLimitMinutes: 120,
        usedMinutesToday: 26,
        yesterdayMinutes: 31,
        opensToday: 14,
        lockedUntilEpochMs: 0,
        cycleStartEpochMs: cycleStart,
      },
      {
        packageName: 'com.spotify.music',
        name: 'Spotify',
        category: 'Entertainment',
        isDistracting: false,
        isRestricted: false,
        dailyLimitMinutes: 180,
        usedMinutesToday: 22,
        yesterdayMinutes: 29,
        opensToday: 3,
        lockedUntilEpochMs: 0,
        cycleStartEpochMs: cycleStart,
      },
    ],
    focusSessions: [
      {
        id: 'fs-1',
        label: 'Morning Deep Work',
        plannedMinutes: 45,
        completedMinutes: 45,
        completedAtIso: new Date(now - 3 * 3600_000).toISOString(),
        blockedAppNames: ['Instagram', 'TikTok', 'YouTube', 'X'],
      },
      {
        id: 'fs-2',
        label: 'Architecture Reading',
        plannedMinutes: 45,
        completedMinutes: 45,
        completedAtIso: new Date(now - 26 * 3600_000).toISOString(),
        blockedAppNames: ['Instagram', 'TikTok', 'YouTube'],
      },
      {
        id: 'fs-3',
        label: 'Writing Sprint',
        plannedMinutes: 60,
        completedMinutes: 60,
        completedAtIso: new Date(now - 50 * 3600_000).toISOString(),
        blockedAppNames: ['Instagram', 'TikTok', 'YouTube', 'X'],
      },
    ],
    permissions: [
      {
        id: 'usage',
        title: 'Usage Access',
        androidApi: 'UsageStatsManager',
        description: 'Tracks foreground screen time and app launch counts for daily, weekly, and monthly wellness reports.',
        fallbackNote: 'Without Usage Access, screen-time totals and automatic allowance exhaustion cannot update.',
        granted: true,
      },
      {
        id: 'accessibility',
        title: 'Accessibility Service',
        androidApi: 'AccessibilityService',
        description: 'Detects when a restricted app moves to the foreground so Focus Guardian can pause it immediately. Never reads screen contents.',
        fallbackNote: 'Required on standard Android devices to enforce real-time app blocking.',
        granted: true,
      },
      {
        id: 'overlay',
        title: 'Display Over Other Apps',
        androidApi: 'SYSTEM_ALERT_WINDOW',
        description: 'Shows the compact, auto-dismissing floating screen-time indicator when you open a monitored app.',
        fallbackNote: 'If unavailable, Focus Guardian automatically falls back to a transient high-priority notification.',
        granted: true,
      },
      {
        id: 'notifications',
        title: 'Notifications',
        androidApi: 'POST_NOTIFICATIONS',
        description: 'Delivers morning motivation, evening wellness summaries, streak reminders, and distraction alerts.',
        fallbackNote: 'Actual lock-screen visibility depends on your Android System Notification Privacy settings.',
        granted: true,
      },
      {
        id: 'battery',
        title: 'Unrestricted Battery',
        androidApi: 'Ignore Battery Optimizations',
        description: 'Helps prevent aggressive OEM background killers from stopping WorkManager and monitoring services.',
        fallbackNote: 'Recommended on Samsung, Xiaomi, OnePlus, and Oppo devices.',
        granted: false,
      },
    ],
  };
}
