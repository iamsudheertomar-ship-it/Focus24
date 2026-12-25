import type {AdultLockVault} from './utils/cryptoVault';

export type NavTabId = 'home' | 'limits' | 'focus' | 'stats' | 'wallpapers' | 'settings';

export type AppCategory = 'Social' | 'Video' | 'Entertainment' | 'Productivity' | 'Communication';

export interface MonitoredApp {
  packageName: string;
  name: string;
  category: AppCategory;
  isDistracting: boolean;
  isRestricted: boolean;
  dailyLimitMinutes: number;
  usedMinutesToday: number;
  yesterdayMinutes: number;
  opensToday: number;
  /** Epoch ms when current 24h lock expires (0 if unlocked) */
  lockedUntilEpochMs: number;
  cycleStartEpochMs: number;
}

export interface FocusSessionRecord {
  id: string;
  label: string;
  plannedMinutes: number;
  completedMinutes: number;
  completedAtIso: string;
  blockedAppNames: string[];
}

export interface ActiveFocusState {
  label: string;
  durationMinutes: number;
  startedAtEpochMs: number;
  endsAtEpochMs: number;
  blockedPackages: string[];
}

export interface DailyReportPoint {
  label: string;
  screenMinutes: number;
  distractingMinutes: number;
  goalMet: boolean;
}

export interface StreakDayEntry {
  dayNumber: number;
  dateIso: string;
  displayDate: string;
  status: 'met' | 'missed' | 'today';
  distractingMinutes: number;
  focusMinutes: number;
}

export interface WallpaperPreset {
  id: string;
  name: string;
  subtitle: string;
  imageUrl: string | null;
  gradientCss: string;
  canvasStops: [string, string, string];
  accentHex: string;
}

export interface PermissionItem {
  id: 'usage' | 'accessibility' | 'overlay' | 'notifications' | 'battery';
  title: string;
  androidApi: string;
  description: string;
  fallbackNote: string;
  granted: boolean;
}

export interface GuardianState {
  darkMode: boolean;
  floatingOverlayEnabled: boolean;
  strictWorkHoursEnabled: boolean;
  workStartHour: number;
  workEndHour: number;
  dailyGoalMinutes: number;
  lockScreenPublic: boolean;
  challengeDay: number;
  currentStreak: number;
  bestStreak: number;
  selectedWallpaperId: string;
  adultBlockerEnabled: boolean;
  customBlockedDomains: string[];
  adultLockVault: AdultLockVault | null;
  /** Epoch ms when the 24-hour non-resettable Instagram Reels lock expires (0 if unlocked) */
  instagramReelsLockedUntilEpochMs: number;
  apps: MonitoredApp[];
  focusSessions: FocusSessionRecord[];
  activeFocus: ActiveFocusState | null;
  permissions: PermissionItem[];
  lastWallClockEpochMs: number;
  integrityNote: string | null;
}
