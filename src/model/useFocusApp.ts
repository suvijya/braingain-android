import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import type { DeviceApp, FocusAppProps, FocusSession, InsightsPeriod, OnboardingPreferences, ShortFormKind, ShortFormRow, UsageRow } from './contracts';
import { device, unavailableStatus } from './device';
import {
  addManualEntry, decodeData, getProgress, initialData, isIntegerIn, localDateKey, localDay,
  manualTotals, MAX_MANUAL_ENTRY, MAX_TIMER_MINUTES, MINUTE_MS, periodStart, settleSession,
} from './focus';
import type { AppData } from './focus';
import { usePhoneBackup } from './usePhoneBackup';

const STORAGE_KEY = '@braingain/focus/v1';
const feedLabels: Readonly<Record<string, string>> = {
  'com.instagram.android': 'Instagram Reels',
  'com.google.android.youtube': 'YouTube Shorts',
};

export function useFocusApp(): FocusAppProps {
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(true);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<FocusAppProps['feedback']>(null);
  const [clock, setClock] = useState(Date.now);
  const [status, setStatus] = useState(unavailableStatus);
  const [apps, setApps] = useState<DeviceApp[]>([]);
  const [appCatalogState, setAppCatalogState] = useState<FocusAppProps['appCatalogState']>('loading');
  const [usage, setUsage] = useState<UsageRow[]>([]);
  const [shortForm, setShortForm] = useState<ShortFormRow[]>([]);
  const [insightsPeriod, setInsightsPeriod] = useState<InsightsPeriod>('today');
  const [insightsLoading, setInsightsLoading] = useState(device !== null);
  const savedData = useRef(initialData);
  const hydrated = useRef(false);
  const transaction = useRef(false);
  const refreshId = useRef(0);
  const periodRef = useRef<InsightsPeriod>('today');
  const expiryRetryAt = useRef(0);
  const backup = usePhoneBackup();
  const { load: loadBackup, sync: syncBackup } = backup;

  const save = useCallback(async (next: AppData) => {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    savedData.current = next;
    setData(next);
    return syncBackup(next);
  }, [syncBackup]);

  const finishSession = useCallback(async (sessionId: string, now: number) => {
    const current = savedData.current;
    const next = settleSession(current, sessionId, now);
    if (next === current) return;
    await save(next);

    const completed = next.completed.length > current.completed.length ? next.completed.at(-1) : undefined;
    if (completed) {
      const reward = getProgress([completed], completed.endedAt);
      setFeedback({ minutes: reward.focusMinutesTotal, xp: reward.totalXp });
    } else if (current.activeSession && now < current.activeSession.endsAt) {
      setFeedback('Session ended early.');
    }
  }, [save]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      const current = decodeData(raw);
      savedData.current = current;
      setData(current);
      setNeedsOnboarding(raw === null);
      hydrated.current = true;
      setStorageUnavailable(false);
      setFeedback((message) => message === 'Saved activity could not be read. Refresh to try again.' ? null : message);
      void loadBackup(() => savedData.current);
    } catch {
      setNeedsOnboarding(false);
      setStorageUnavailable(true);
      setFeedback('Saved activity could not be read. Refresh to try again.');
      void loadBackup();
    } finally {
      setLoading(false);
    }
  }, [loadBackup]);

  const refresh = useCallback(async (period: InsightsPeriod) => {
    if (!device) return;
    const refreshRequest = ++refreshId.current;
    const now = Date.now();
    const start = periodStart(now, period);
    setInsightsLoading(true);
    setAppCatalogState('loading');

    try {
      const [statusResult, appsResult] = await Promise.allSettled([device.getStatus(), device.listApps()]);
      if (refreshRequest !== refreshId.current) return;
      if (appsResult.status === 'fulfilled') {
        setApps(appsResult.value);
        setAppCatalogState('ready');
      } else {
        setAppCatalogState('error');
      }
      if (statusResult.status === 'rejected') throw statusResult.reason;

      const current = statusResult.value;
      setStatus(current);
      const [usageResult, feedsResult] = await Promise.allSettled([
        current.usageAccess ? device.getUsage(start, now) : Promise.resolve([]),
        device.getShortForm(start, now),
      ]);
      if (refreshRequest !== refreshId.current) return;

      setUsage(usageResult.status === 'fulfilled' ? usageResult.value : []);
      setShortForm(feedsResult.status === 'fulfilled' ? feedsResult.value.map((item) => ({ ...item, label: feedLabels[item.packageName] })) : []);
      if (usageResult.status === 'rejected' || feedsResult.status === 'rejected') {
        setFeedback('Some Android activity could not be loaded. Refresh to retry.');
      }
    } catch {
      if (refreshRequest !== refreshId.current) return;
      setStatus(unavailableStatus);
      setUsage([]);
      setShortForm([]);
      setFeedback('Android permissions could not be checked. Refresh to retry.');
    } finally {
      if (refreshRequest === refreshId.current) setInsightsLoading(false);
    }
  }, []);

  const run = useCallback(async (operation: () => Promise<void>, errorMessage: string, allowUnreadable = false) => {
    if (transaction.current) return;
    if (!hydrated.current && !allowUnreadable) {
      setFeedback('Refresh to reload your saved activity before making changes.');
      return;
    }

    transaction.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      await operation();
    } catch {
      setFeedback(errorMessage);
    } finally {
      transaction.current = false;
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      setClock(Date.now());
      void refresh(periodRef.current);
      if (hydrated.current && !transaction.current) void syncBackup(savedData.current);
    });
    return () => {
      refreshId.current += 1;
      subscription.remove();
    };
  }, [load, refresh, syncBackup]);

  useEffect(() => {
    const ticker = setInterval(() => setClock(Date.now()), data.activeSession ? 250 : 15_000);
    return () => clearInterval(ticker);
  }, [data.activeSession]);

  const localDate = localDateKey(localDay(clock));
  useEffect(() => {
    void refresh(periodRef.current);
  }, [localDate, refresh]);

  useEffect(() => {
    const session = data.activeSession;
    if (loading || busy || !session || clock < session.endsAt || clock < expiryRetryAt.current) return;
    expiryRetryAt.current = clock + 5000;

    void run(async () => {
      await finishSession(session.id, clock);
      void refresh(periodRef.current);
    }, 'Your session ended. BrainGain will retry saving the result.');
  }, [busy, clock, data.activeSession, finishSession, loading, refresh, run]);

  const start = (timerOnly = false) => void run(async () => {
    if (savedData.current.activeSession) return;
    const currentData = savedData.current;
    const shouldProtect = !timerOnly && currentData.selectedPackages.length > 0 && device !== null;
    const currentStatus = shouldProtect && device ? await device.getStatus() : unavailableStatus;

    if (shouldProtect && !currentStatus.accessibilityReady) {
      setStatus(currentStatus);
      setFeedback('Connect Android Accessibility in Apps, or choose Start timer only.');
      return;
    }

    const startedAt = Date.now();
    const session: FocusSession = {
      id: `${startedAt}-${Math.random().toString(36).slice(2, 12)}`,
      startedAt,
      endsAt: startedAt + currentData.durationMinutes * MINUTE_MS,
      packages: shouldProtect ? currentData.selectedPackages : [],
      protected: shouldProtect,
    };
    expiryRetryAt.current = 0;
    setClock(startedAt);
    await save({ ...currentData, activeSession: session });

    if (shouldProtect && device) {
      try {
        const applied = await device.startSession(session.id, session.startedAt, session.endsAt, session.packages);
        if (!applied) throw new Error('Android could not apply the lock.');
        refreshId.current += 1;
        setStatus({ ...currentStatus, activeSession: session });
      } catch {
        const latest = await device.getStatus().catch(() => null);
        if (latest?.activeSession?.id === session.id) {
          setStatus(latest);
          return;
        }
        await save({ ...currentData, activeSession: null });
        setFeedback('Android could not apply the lock. Check your app selection or start a timer only.');
      } finally {
        void refresh(periodRef.current);
      }
    }
  }, 'The session could not be started. Refresh and try again.');

  const end = () => void run(async () => {
    const current = savedData.current;
    const session = current.activeSession;
    if (!session) return;
    const now = Date.now();

    if (session.protected && device && now < session.endsAt && !await device.endSession(session.id)) {
      const latest = await device.getStatus();
      if (latest.activeSession?.id === session.id) throw new Error('Android did not end the lock.');
    }

    await finishSession(session.id, now);
    void refresh(periodRef.current);
  }, 'The session could not be ended. Try again.');

  const changeNumber = (key: 'durationMinutes' | 'dailyGoalMinutes', value: number) => {
    if (!isIntegerIn(value, 1, key === 'durationMinutes' ? MAX_TIMER_MINUTES : 1440)) return;
    void run(async () => {
      const current = savedData.current;
      if (key === 'durationMinutes' && current.activeSession) return;
      await save({ ...current, [key]: value });
    }, 'Your setting could not be saved. Try again.');
  };

  const toggleApp = (packageName: string) => {
    void run(async () => {
      const current = savedData.current;
      const selected = current.selectedPackages;
      const removing = selected.includes(packageName);
      if (!removing && (selected.length >= 200 || !apps.some((app) => app.packageName === packageName))) return;
      await save({
        ...current,
        selectedPackages: removing ? selected.filter((id) => id !== packageName) : [...selected, packageName],
      });
    }, 'Your app selection could not be saved. Try again.');
  };

  const logShortForm = (kind: ShortFormKind, count: number) => {
    if ((kind !== 'reels' && kind !== 'shorts') || !isIntegerIn(count, 1, MAX_MANUAL_ENTRY)) {
      setFeedback('Enter a whole number from 1 to 999.');
      return;
    }
    void run(async () => {
      const current = savedData.current;
      const now = Date.now();
      await save({ ...current, manual: addManualEntry(current.manual, kind, count, now) });
      setClock(now);
      setFeedback(`${kind === 'reels' ? 'Reels' : 'Shorts'} added to your manual log.`);
    }, 'The entry could not be saved. Try again.');
  };

  const toggleTracking = (enabled: boolean) => void run(async () => {
    if (!device) return;
    if (enabled && !(await device.getStatus()).accessibilityReady) {
      setFeedback('Connect Android Accessibility before enabling feed estimates.');
      return;
    }
    await device.setShortFormTracking(enabled);
    void refresh(periodRef.current);
    setFeedback(enabled ? 'Short-form estimates are on.' : 'Short-form estimates are paused.');
  }, 'The tracking setting could not be saved. Try again.');

  const clearHistory = () => void run(async () => {
    const current = savedData.current;
    if (current.activeSession) {
      setFeedback('Finish or end your active session before clearing history.');
      return;
    }
    await device?.clearShortFormHistory();
    const backedUp = await save({ ...current, completed: [], manual: [] });
    setShortForm([]);
    void refresh(periodRef.current);
    setFeedback(backedUp ? 'BrainGain history cleared.' : 'App history cleared. Update your backup folder to clear its copy.');
  }, 'BrainGain could not clear all history. Try again.');

  const chooseBackupFolder = () => void run(async () => {
    if (savedData.current.activeSession) return;
    if (needsOnboarding) {
      await save(savedData.current);
      setNeedsOnboarding(false);
    }
    if (await backup.choose(hydrated.current ? savedData.current : null)) {
      setFeedback('Local backup is on. BrainGain will keep this copy up to date.');
    }
  }, 'Could not link that folder. Choose an on-device Documents folder with a readable backup, or an empty folder.', true);

  const finishOnboarding = (preferences?: OnboardingPreferences) => void run(async () => {
    if (!needsOnboarding) return;
    if (preferences && (!isIntegerIn(preferences.durationMinutes, 1, MAX_TIMER_MINUTES) ||
      !isIntegerIn(preferences.dailyGoalMinutes, 1, 1440))) return;
    await save({ ...savedData.current, ...preferences });
    setNeedsOnboarding(false);
  }, 'Setup could not be saved. Try again.');

  const restoreBackup = () => void run(async () => {
    const selected = backup.candidate.current;
    if (!selected || savedData.current.activeSession) return;
    let previous: string | null | undefined;
    try {
      previous = await AsyncStorage.getItem(STORAGE_KEY);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(selected.data));
      await backup.confirm();
    } catch (error) {
      await backup.cancel();
      if (previous === null) await AsyncStorage.removeItem(STORAGE_KEY);
      else if (previous !== undefined) await AsyncStorage.setItem(STORAGE_KEY, previous);
      throw error;
    }
    savedData.current = selected.data;
    setData(selected.data);
    hydrated.current = true;
    setStorageUnavailable(false);
    setFeedback('BrainGain data restored. The local backup is linked.');
    void refresh(periodRef.current);
  }, 'The backup could not be restored. Choose the folder again to retry.', true);

  const backUpNow = () => void run(async () => {
    if (await syncBackup(savedData.current)) setFeedback('Your local backup is up to date.');
  }, 'The backup could not be updated.');

  const disconnectBackup = () => void run(async () => {
    await backup.disconnect();
    setFeedback('Backup disconnected. The existing files are still in your folder.');
  }, 'Could not disconnect the backup.', true);

  const openSettings = (type: 'usage' | 'accessibility') => void run(async () => {
    if (!device) return;
    if (type === 'usage') await device.openUsageAccessSettings();
    else await device.openAccessibilitySettings();
  }, 'Android settings could not be opened.');

  const progress = useMemo(() => getProgress(data.completed, localDay(clock).getTime()), [data.completed, localDate]);
  const manualShortForm = useMemo(() => manualTotals(data.manual, clock, insightsPeriod), [data.manual, insightsPeriod, localDate]);
  const session = data.activeSession;

  return {
    loading,
    needsOnboarding,
    storageUnavailable,
    backupSupported: backup.supported,
    backupStatus: backup.status,
    backupIssue: backup.issue,
    backupRestore: backup.restore,
    activeSession: session,
    remainingMs: session ? Math.max(0, session.endsAt - clock) : 0,
    durationMinutes: data.durationMinutes,
    dailyGoalMinutes: data.dailyGoalMinutes,
    selectedPackages: data.selectedPackages,
    apps,
    appCatalogState,
    nativeAvailable: device !== null,
    status,
    usage,
    shortForm,
    manualShortForm,
    insightsPeriod,
    insightsLoading,
    progress,
    feedback,
    busy,
    onFinishOnboarding: finishOnboarding,
    onDurationChange: (value) => changeNumber('durationMinutes', value),
    onDailyGoalChange: (value) => changeNumber('dailyGoalMinutes', value),
    onToggleApp: toggleApp,
    onStart: start,
    onEnd: end,
    onOpenUsageSettings: () => openSettings('usage'),
    onOpenAccessibilitySettings: () => openSettings('accessibility'),
    onToggleShortForm: toggleTracking,
    onClearHistory: clearHistory,
    onChooseBackupFolder: chooseBackupFolder,
    onBackUpNow: backUpNow,
    onRestoreBackup: restoreBackup,
    onCancelBackupRestore: () => { void backup.cancel(); },
    onDisconnectBackup: disconnectBackup,
    onLogShortForm: logShortForm,
    onInsightsPeriodChange: (period) => {
      periodRef.current = period;
      setInsightsPeriod(period);
      setUsage([]);
      setShortForm([]);
      void refresh(period);
    },
    onRefresh: () => {
      if (!hydrated.current) void load();
      setClock(Date.now());
      void refresh(periodRef.current);
    },
    onDismissFeedback: () => setFeedback(null),
  };
}
