import { useState } from 'react';
import BarChart3 from 'lucide-react-native/icons/chart-no-axes-column-increasing';
import Check from 'lucide-react-native/icons/check';
import Shield from 'lucide-react-native/icons/shield';
import Timer from 'lucide-react-native/icons/timer';
import Trophy from 'lucide-react-native/icons/trophy';
import Zap from 'lucide-react-native/icons/zap';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { FocusAppProps, ShortFormKind } from '../model/contracts';
import { MAX_MANUAL_ENTRY, MAX_TIMER_MINUTES } from '../model/focus';
import { AppsScreen } from './AppsScreen';
import { BrandMark, Button, IconButton } from './controls';
import { FocusScreen } from './FocusScreen';
import { InsightsScreen } from './InsightsScreen';
import { Mascot } from './Mascot';
import { Onboarding } from './Onboarding';
import { ProgressScreen } from './ProgressScreen';
import { colors, fonts, formatCount, panel, type } from './theme';

const tabs = [
  { id: 'focus', label: 'Focus', icon: Timer },
  { id: 'apps', label: 'Apps', icon: Shield },
  { id: 'insights', label: 'Insights', icon: BarChart3 },
  { id: 'progress', label: 'Progress', icon: Trophy },
] as const;

const sources = [
  { kind: 'reels', label: 'Instagram Reels' },
  { kind: 'shorts', label: 'YouTube Shorts' },
] as const;

type Tab = typeof tabs[number]['id'];
type Dialog = 'end' | 'accessibility' | 'usage' | 'estimates' | 'clear' | 'goal' | 'duration' | 'log' | 'restore';

const confirmations = {
  end: {
    title: 'End this session?',
    description: 'Ending early releases the selected apps and ends this session without completion credit.',
    action: 'End session',
    tone: 'danger',
  },
  accessibility: {
    title: 'Allow the BrainGain focus service',
    description: 'BrainGain checks foreground app and window identifiers against your selected apps during a protected session. If you open a selected app, the service returns you to Android Home.',
    detail: 'If you also enable feed estimates, the service can inspect structural events in compatible feeds. Activity stays on this device. You can disable the service in Android Accessibility at any time.',
    action: 'Open Accessibility settings',
    tone: 'primary',
  },
  usage: {
    title: 'Allow app usage access',
    description: 'BrainGain reads app names and foreground time from Android to show your usage over the selected period. This activity stays on this device.',
    detail: 'Manage or remove this access in Android Usage Access.',
    action: 'Open Usage Access settings',
    tone: 'primary',
  },
  estimates: {
    title: 'Enable experimental feed estimates?',
    description: 'BrainGain checks structural screen identifiers and scroll events in compatible Instagram Reels and YouTube Shorts feeds. It looks for new feed impressions while estimates are enabled.',
    detail: 'Counts grouped by minute are kept on this device for up to 30 days. BrainGain does not store the videos, screen text, or screenshots. Turn estimates off at any time in Insights.',
    action: 'Enable estimates',
    tone: 'primary',
  },
  clear: {
    title: 'Clear BrainGain history?',
    description: 'Finish or end any active session first. Clearing history deletes your completed sessions, manual logs, and feed estimates on this device. Your app choices and settings are kept.',
    detail: 'BrainGain updates a linked backup too. Detached copies and Android’s system usage history stay in their original locations.',
    action: 'Clear history',
    tone: 'danger',
  },
  restore: {
    title: 'Restore this backup?',
    description: 'Restore your completed sessions, settings, app choices, and video records from this folder. This replaces the BrainGain data on this install.',
    detail: 'Android permissions can be set up again after restoring.',
    action: 'Restore and link folder',
    tone: 'primary',
  },
} as const;

export function FocusApp(props: FocusAppProps) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width >= 820;
  const [tab, setTab] = useState<Tab>('focus');
  const [requestedDialog, setDialog] = useState<Exclude<Dialog, 'restore'> | null>(null);
  const dialog = props.backupRestore ? 'restore' : requestedDialog;
  const [amount, setAmount] = useState('');
  const [source, setSource] = useState<ShortFormKind>('reels');
  const [error, setError] = useState<string | null>(null);

  function openDialog(next: Exclude<Dialog, 'restore'>) {
    setDialog(next);
    setAmount(next === 'goal' ? String(props.dailyGoalMinutes) : next === 'duration' ? String(props.durationMinutes) : '');
    setSource('reels');
    setError(null);
  }

  function closeDialog() {
    if (dialog === 'restore') {
      if (!props.busy) props.onCancelBackupRestore();
    } else {
      setDialog(null);
    }
  }

  function submitAmount() {
    const trimmed = amount.trim();
    const count = Number(trimmed);
    const maximum = dialog === 'goal' ? 1440 : dialog === 'duration' ? MAX_TIMER_MINUTES : MAX_MANUAL_ENTRY;
    if (!/^\d+$/.test(trimmed) || !Number.isInteger(count) || count < 1 || count > maximum) {
      setError('Enter a whole number from 1 to ' + maximum + '.');
      return;
    }
    setDialog(null);
    if (dialog === 'goal') props.onDailyGoalChange(count);
    else if (dialog === 'duration') props.onDurationChange(count);
    else if (dialog === 'log') props.onLogShortForm(source, count);
  }

  function acceptConfirmation() {
    setDialog(null);
    switch (dialog) {
      case 'end': props.onEnd(); break;
      case 'accessibility': props.onOpenAccessibilitySettings(); break;
      case 'usage': props.onOpenUsageSettings(); break;
      case 'estimates': props.onToggleShortForm(true); break;
      case 'clear': props.onClearHistory(); break;
      case 'restore': props.onRestoreBackup(); break;
    }
  }

  const confirmation = dialog && dialog in confirmations
    ? confirmations[dialog as keyof typeof confirmations]
    : null;
  const formTitle = dialog === 'log' ? 'Log short videos' : dialog === 'goal' ? 'Set your daily goal' : 'Custom duration';
  const formDescription = dialog === 'log'
    ? 'Add to your manual count for today.'
    : dialog === 'goal'
      ? 'Choose a target for completed focus minutes each day.'
      : 'Choose a session length from 1 to ' + MAX_TIMER_MINUTES + ' minutes.';
  const minutesInput = dialog !== 'log';
  if (!props.loading && props.needsOnboarding) {
    return (
      <Onboarding busy={props.busy} error={typeof props.feedback === 'string' ? props.feedback : null}
        onFinish={props.onFinishOnboarding}
        onRestore={props.backupSupported ? () => { setTab('apps'); props.onChooseBackupFolder(); } : undefined} />
    );
  }

  const navigation = (
    <View style={[styles.tabBar, wide && styles.tabBarWide]} accessibilityRole="tablist">
      {tabs.map(({ id, label, icon: Icon }) => {
        const active = id === tab;
        return (
          <Pressable
            key={id}
            accessibilityRole="tab"
            aria-selected={active}
            onPress={() => setTab(id)}
            style={({ pressed }) => [styles.tab, wide && styles.tabWide, pressed && styles.pressed]}
          >
            <Icon color={active ? colors.accent : colors.muted} size={wide ? 18 : 22} strokeWidth={active ? 2.5 : 2} />
            <Text style={[styles.tabText, active && styles.activeTabText]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View style={[styles.app, { paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }]}>
      {wide ? (
        <View style={styles.header}>
          <View style={[styles.headerInner, styles.shellWide]}>
            <View style={styles.wordmark}>
              <BrandMark size={27} />
              <Text style={styles.brand}>BrainGain</Text>
            </View>
            {!props.loading ? navigation : null}
          </View>
        </View>
      ) : null}

      {props.loading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={type.caption}>Loading BrainGain…</Text>
        </View>
      ) : (
        <>
          <ScrollView key={tab} style={styles.scroller} contentContainerStyle={[styles.scrollContent, tab === 'focus' && styles.focusScroll]}
            keyboardShouldPersistTaps="handled">
            <View style={[styles.content, wide && styles.shellWide, tab === 'focus' && styles.focusContent]}>
              {props.feedback && typeof props.feedback !== 'string' ? (
                <View style={styles.reward}>
                  <Mascot size={46} />
                  <View style={styles.rewardCopy} aria-live="polite" accessibilityLiveRegion="polite">
                    <Text accessibilityRole="header" style={type.title}>Session complete</Text>
                    <Text style={type.caption}>{props.feedback.minutes === 1 ? '1 minute focused' : formatCount(props.feedback.minutes) + ' minutes focused'}</Text>
                    <View style={styles.rewardXp}>
                      <Zap size={13} color={colors.amber} fill={colors.amber} />
                      <Text style={styles.rewardXpLabel}>+{formatCount(props.feedback.xp)} XP</Text>
                    </View>
                  </View>
                  <IconButton label="Dismiss message" onPress={props.onDismissFeedback} />
                </View>
              ) : props.feedback ? (
                <View style={styles.feedback}>
                  <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[type.label, styles.feedbackCopy]}>
                    {props.feedback}
                  </Text>
                  {props.storageUnavailable ? (
                    <Button label="Retry" onPress={props.onRefresh} />
                  ) : (
                    <IconButton label="Dismiss message" onPress={props.onDismissFeedback} />
                  )}
                </View>
              ) : null}

              {tab === 'focus' ? (
                <FocusScreen
                  {...props}
                  onOpenApps={() => setTab('apps')}
                  onRequestAccessibility={() => openDialog('accessibility')}
                  onRequestEnd={() => openDialog('end')}
                  onRequestDuration={() => openDialog('duration')}
                />
              ) : tab === 'apps' ? (
                <AppsScreen
                  {...props}
                  wide={wide}
                  onRequestAccessibility={() => openDialog('accessibility')}
                  onRequestClear={() => openDialog('clear')}
                />
              ) : tab === 'insights' ? (
                <InsightsScreen
                  {...props}
                  wide={wide}
                  onRequestUsage={() => openDialog('usage')}
                  onRequestAccessibility={() => openDialog('accessibility')}
                  onRequestEstimates={() => openDialog('estimates')}
                  onRequestLog={() => openDialog('log')}
                />
              ) : (
                <ProgressScreen {...props} wide={wide} onRequestGoal={() => openDialog('goal')} />
              )}
            </View>
          </ScrollView>

          {!wide ? <View style={[styles.footer, { paddingBottom: Math.max(7, insets.bottom) }]}>{navigation}</View> : null}
        </>
      )}

      <Modal
        visible={dialog !== null}
        transparent
        animationType="none"
        onRequestClose={closeDialog}
        statusBarTranslucent
      >
        <KeyboardAvoidingView style={styles.modalBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View accessibilityViewIsModal style={styles.dialog}>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.dialogContent}>
              <View style={styles.dialogHeader}>
                <Text accessibilityRole="header" style={[type.title, styles.dialogTitle]}>
                  {confirmation?.title ?? formTitle}
                </Text>
                <IconButton label="Close dialog" onPress={closeDialog} disabled={dialog === 'restore' && props.busy} />
              </View>
              <Text style={type.body}>{confirmation?.description ?? formDescription}</Text>
              {dialog === 'restore' && props.backupRestore ? (
                <Text style={type.label}>
                  {props.backupRestore.folder} · {new Date(props.backupRestore.savedAt).toLocaleString()}
                  {'\n'}{props.backupRestore.sessions} completed {props.backupRestore.sessions === 1 ? 'session' : 'sessions'}
                </Text>
              ) : null}
              {confirmation && 'detail' in confirmation ? <Text style={type.body}>{confirmation.detail}</Text> : null}
              {!confirmation && dialog === 'log' ? (
                <View style={styles.options}>
                  {sources.map(({ kind, label }) => (
                    <Pressable
                      key={kind}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: source === kind }}
                      onPress={() => setSource(kind)}
                      style={({ pressed }) => [styles.option, source === kind && styles.optionActive, pressed && styles.pressed]}
                    >
                      <Text style={[type.label, styles.dialogTitle]}>{label}</Text>
                      {source === kind ? <Check size={18} color={colors.accent} /> : null}
                    </Pressable>
                  ))}
                </View>
              ) : null}
              {!confirmation ? (
                <View style={styles.field}>
                  <Text style={type.label}>{minutesInput ? 'Minutes' : 'Number of videos'}</Text>
                  <TextInput
                    accessibilityLabel={minutesInput ? 'Minutes' : 'Number of videos'}
                    keyboardType="number-pad"
                    onChangeText={(value) => { setAmount(value); setError(null); }}
                    onSubmitEditing={submitAmount}
                    placeholder={minutesInput ? '25' : '12'}
                    placeholderTextColor={colors.muted}
                    value={amount}
                    style={[styles.fieldInput, error && styles.invalidField]}
                  />
                  {error ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
                </View>
              ) : null}
              <View style={styles.options}>
                <Button
                  label={confirmation?.action ?? (dialog === 'log' ? 'Save count' : 'Save minutes')}
                  onPress={confirmation ? acceptConfirmation : submitAmount}
                  tone={confirmation?.tone ?? 'primary'}
                  disabled={props.busy}
                />
                <Button label="Cancel" onPress={closeDialog} disabled={dialog === 'restore' && props.busy} />
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1, backgroundColor: colors.background },
  header: { borderBottomWidth: 1, borderColor: colors.border },
  headerInner: { width: '100%', paddingHorizontal: 17, paddingVertical: 11, alignSelf: 'center', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 9 },
  shellWide: { maxWidth: 1040, paddingHorizontal: 24 },
  wordmark: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9 },
  brand: { color: colors.text, fontFamily: fonts.display, fontSize: 22, letterSpacing: -0.5, flexShrink: 1 },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 11 },
  scroller: { flex: 1 },
  scrollContent: { paddingTop: 27, paddingBottom: 28 },
  focusScroll: { flexGrow: 1, justifyContent: 'center' },
  content: { width: '100%', maxWidth: 650, alignSelf: 'center', paddingHorizontal: 22 },
  focusContent: { maxWidth: 444 },
  feedback: { flexDirection: 'row', alignItems: 'center', gap: 10, borderLeftColor: colors.accent, borderLeftWidth: 3, backgroundColor: colors.panel, paddingVertical: 7, paddingHorizontal: 10, marginBottom: 18 },
  feedbackCopy: { flex: 1, color: colors.text },
  reward: { ...panel, flexDirection: 'row', alignItems: 'center', gap: 9, padding: 11, marginBottom: 18 },
  rewardCopy: { flex: 1, minWidth: 0, gap: 3 },
  rewardXp: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5 },
  rewardXpLabel: { color: colors.amber, fontFamily: fonts.bold, fontSize: 13 },
  footer: { paddingTop: 6, backgroundColor: colors.background, borderTopColor: colors.border, borderTopWidth: 1 },
  tabBar: { width: '100%', maxWidth: 650, alignSelf: 'center', flexDirection: 'row', paddingHorizontal: 10, gap: 4 },
  tabBarWide: { width: 410, flexShrink: 0, gap: 3, paddingHorizontal: 0 },
  tab: { flex: 1, minHeight: 53, gap: 3, padding: 4, justifyContent: 'center', alignItems: 'center', borderRadius: 11 },
  tabWide: { minHeight: 44, flexDirection: 'row', gap: 6, paddingHorizontal: 9 },
  tabText: { color: colors.muted, fontSize: 12, fontFamily: fonts.semibold, textAlign: 'center' },
  activeTabText: { color: colors.accent, fontFamily: fonts.bold },
  pressed: { opacity: 0.72 },
  modalBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.scrim, padding: 17 },
  dialog: { ...panel, width: '100%', maxWidth: 480, maxHeight: '92%', borderColor: colors.borderStrong },
  dialogContent: { gap: 15, padding: 18 },
  dialogHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dialogTitle: { flex: 1 },
  options: { gap: 8 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 46, padding: 11, borderRadius: 12, borderWidth: 1, borderColor: colors.border },
  optionActive: { backgroundColor: colors.accentSoft, borderColor: colors.accentBorder },
  field: { gap: 7 },
  fieldInput: { minHeight: 48, borderColor: colors.borderStrong, borderWidth: 1, borderRadius: 12, backgroundColor: colors.panelQuiet, paddingHorizontal: 11, paddingVertical: 7, color: colors.text, fontFamily: fonts.medium, fontSize: 16 },
  invalidField: { borderColor: colors.danger },
  error: { color: colors.danger, fontFamily: fonts.medium, fontSize: 14 },
});
