export interface DeviceApp {
  packageName: string;
  label: string;
}

export interface NativeSession {
  id: string;
  startedAt: number;
  endsAt: number;
  packages: string[];
}

export interface FocusSession extends NativeSession {
  protected: boolean;
}

export interface DeviceStatus {
  usageAccess: boolean;
  accessibilityEnabled: boolean;
  accessibilityReady: boolean;
  shortFormTracking: boolean;
  activeSession: NativeSession | null;
}

export interface BackupStatus {
  folder: string | null;
  available: boolean;
  savedAt: number | null;
}

export interface BackupFolderSelection {
  uri: string;
  folder: string;
  savedAt: number | null;
  data: string | null;
  token: string | null;
}

export interface BackupRestorePreview {
  folder: string;
  savedAt: number;
  sessions: number;
}

export interface UsageRow extends DeviceApp {
  durationMs: number;
}

export interface ShortFormRow {
  packageName: string;
  label?: string;
  estimatedCount: number;
}

export type ShortFormKind = 'reels' | 'shorts';
export type InsightsPeriod = 'today' | 'week';

export interface ManualShortFormRow {
  kind: ShortFormKind;
  count: number;
}

export interface ProgressSnapshot {
  totalXp: number;
  level: number;
  levelXp: number;
  levelXpTarget: number;
  streakDays: number;
  focusMinutesToday: number;
  focusMinutesTotal: number;
  completedSessions: number;
  badges: { id: string; title: string; description: string; earned: boolean }[];
  days: { date: string; label: string; minutes: number; today: boolean }[];
}

export interface SessionReward {
  minutes: number;
  xp: number;
}

export interface OnboardingPreferences {
  durationMinutes: number;
  dailyGoalMinutes: number;
}

export interface FocusAppProps {
  loading: boolean;
  needsOnboarding: boolean;
  storageUnavailable: boolean;
  backupSupported: boolean;
  backupStatus: BackupStatus;
  backupIssue: string | null;
  backupRestore: BackupRestorePreview | null;
  activeSession: FocusSession | null;
  remainingMs: number;
  durationMinutes: number;
  dailyGoalMinutes: number;
  selectedPackages: string[];
  apps: DeviceApp[];
  appCatalogState: 'loading' | 'ready' | 'error';
  nativeAvailable: boolean;
  status: DeviceStatus;
  usage: UsageRow[];
  shortForm: ShortFormRow[];
  manualShortForm: ManualShortFormRow[];
  insightsPeriod: InsightsPeriod;
  insightsLoading: boolean;
  progress: ProgressSnapshot;
  feedback: string | SessionReward | null;
  busy: boolean;
  onFinishOnboarding(preferences?: OnboardingPreferences): void;
  onDurationChange(minutes: number): void;
  onDailyGoalChange(minutes: number): void;
  onToggleApp(packageName: string): void;
  onStart(timerOnly?: boolean): void;
  onEnd(): void;
  onOpenUsageSettings(): void;
  onOpenAccessibilitySettings(): void;
  onToggleShortForm(enabled: boolean): void;
  onClearHistory(): void;
  onChooseBackupFolder(): void;
  onBackUpNow(): void;
  onRestoreBackup(): void;
  onCancelBackupRestore(): void;
  onDisconnectBackup(): void;
  onLogShortForm(kind: ShortFormKind, count: number): void;
  onInsightsPeriodChange(period: InsightsPeriod): void;
  onRefresh(): void;
  onDismissFeedback(): void;
}
