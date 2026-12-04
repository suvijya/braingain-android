import { useEffect, useState } from 'react';
import Check from 'lucide-react-native/icons/check';
import {
  AccessibilityInfo, Animated, BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions,
  type DimensionValue,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { OnboardingPreferences } from '../model/contracts';
import { DEFAULT_DAILY_GOAL, DEFAULT_DURATION, MINUTE_MS } from '../model/focus';
import { Button } from './controls';
import { Mascot } from './Mascot';
import { colors, fonts, formatDuration, type } from './theme';

const purposes = [
  { id: 'scroll', label: 'Scroll less', durationMinutes: 15, dailyGoalMinutes: 30 },
  { id: 'work', label: 'Study or work', durationMinutes: 25, dailyGoalMinutes: 50 },
  { id: 'habit', label: 'Build a focus habit', durationMinutes: 5, dailyGoalMinutes: 15 },
] as const;

const durations = [5, 15, 25, 45];
const goals = [15, 30, 50, 90];
const scrollingEstimates = [
  { value: 30, label: '30 min' },
  { value: 60, label: '1 hour' },
  { value: 120, label: '2 hours' },
  { value: 180, label: '3 hours' },
  { value: 0, label: 'Little or none' },
  { value: 'unsure', label: 'Not sure' },
] as const;

const steps = [
  { id: 'welcome', title: 'Make time to focus.', detail: 'Pause distracting apps and build a daily focus habit.' },
  { id: 'scrolling', title: 'How much time slips by scrolling?', detail: 'Think about the time you wish you’d spent differently on a typical day.' },
  { id: 'purpose', title: 'What brings you here?', detail: 'We’ll suggest a session length and daily goal.' },
  { id: 'timer', title: 'How long is your first session?', detail: 'Pick a length that feels doable today.' },
  { id: 'goal', title: 'What’s your daily goal?', detail: 'Completed sessions count toward this target.' },
  { id: 'ready', title: 'You’re ready to focus.', detail: 'You can change these settings anytime.' },
] as const;

function ScrollEstimate({ minutes }: { minutes: number }) {
  const [opacity] = useState(() => new Animated.Value(1));
  const [motion, setMotion] = useState(false);

  useEffect(() => {
    let active = true;
    let changed = false;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (reduced) => {
      changed = true;
      setMotion(!reduced);
    });
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => { if (active && !changed) setMotion(!reduced); })
      .catch(() => {});
    return () => {
      active = false;
      subscription?.remove();
    };
  }, []);

  useEffect(() => {
    if (!motion) {
      opacity.setValue(1);
      return;
    }
    opacity.setValue(0.65);
    const fade = Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: Platform.OS !== 'web' });
    fade.start();
    return () => fade.stop();
  }, [minutes, motion, opacity]);

  return (
    <Animated.View aria-live="polite" accessibilityLiveRegion="polite" style={[styles.estimate, { opacity }]}>
      <Text style={styles.estimateHeading}>About <Text style={styles.estimateValue}>{formatDuration(minutes * MINUTE_MS)}</Text> a week at that pace</Text>
      <Text style={type.caption}>What did you keep putting off while you scrolled?</Text>
    </Animated.View>
  );
}

function Choice({ label, selected, onPress, compact }: {
  label: string; selected: boolean; onPress(): void; compact?: boolean;
}) {
  return (
    <Pressable accessibilityRole="radio" accessibilityLabel={label} aria-checked={selected} onPress={onPress}
      style={({ pressed }) => [styles.choice, compact && styles.choiceCompact, pressed && styles.pressed]}>
      <Text style={[styles.choiceLabel, selected && styles.choiceLabelSelected]}>{label}</Text>
      <View style={[styles.choiceIndicator, selected && styles.choiceIndicatorSelected]}>
        {selected ? <Check size={13} color={colors.onAccent} strokeWidth={2.8} /> : null}
      </View>
    </Pressable>
  );
}

export function Onboarding({ busy, error, onFinish, onRestore }: {
  busy: boolean;
  error: string | null;
  onFinish(preferences?: OnboardingPreferences): void;
  onRestore?: () => void;
}) {
  const [step, setStep] = useState(0);
  const [scrolling, setScrolling] = useState<(typeof scrollingEstimates)[number]['value'] | null>(null);
  const [purpose, setPurpose] = useState<(typeof purposes)[number]['id'] | null>(null);
  const [duration, setDuration] = useState(DEFAULT_DURATION);
  const [goal, setGoal] = useState(DEFAULT_DAILY_GOAL);
  const [customizedDuration, setCustomizedDuration] = useState(false);
  const [customizedGoal, setCustomizedGoal] = useState(false);
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const current = steps[step] ?? steps[0];
  const welcome = current.id === 'welcome';
  const ready = current.id === 'ready';
  const lostMinutes = typeof scrolling === 'number' ? scrolling * 7 : 0;
  const unanswered = (current.id === 'scrolling' && scrolling === null) || (current.id === 'purpose' && purpose === null);
  const progress = ((step + 1) / steps.length * 100 + '%') as DimensionValue;

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (busy) return true;
      if (step === 0) return false;
      setStep(step - 1);
      return true;
    });
    return () => subscription.remove();
  }, [busy, step]);

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }]}>
      <View style={styles.headerWrap}>
        <View style={[styles.column, styles.header]}>
          <Text style={styles.brand}>BrainGain</Text>
          <Button label="Skip setup" tone="quiet" style={styles.skip} onPress={() => onFinish()} disabled={busy} />
        </View>
        <View accessibilityRole="progressbar" accessibilityLabel="Setup progress"
          accessibilityValue={{ min: 0, max: steps.length, now: step + 1 }}
          aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={step + 1}
          style={[styles.column, styles.progress]}>
          <View style={[styles.progressFill, { width: progress }]} />
        </View>
      </View>

      <ScrollView key={step} style={styles.scroll} contentContainerStyle={[styles.scrollContent, welcome && styles.welcomeContent]}>
        <View style={[styles.column, styles.content, !welcome && height >= 780 && styles.spacious]}>
          {welcome ? <Mascot size={86} /> : null}
          <View style={styles.copy} aria-live="polite" accessibilityLiveRegion="polite">
            <Text accessibilityRole="header" style={[styles.title, width >= 620 && styles.titleWide]}>{current.title}</Text>
            <Text style={type.body}>{current.detail}</Text>
          </View>

          {current.id === 'scrolling' ? (
            <>
              <View accessibilityRole="radiogroup" accessibilityLabel="Unwanted scrolling per day" style={styles.choicesGrid}>
                {scrollingEstimates.map(({ value, label }) => (
                  <Choice key={value} label={label} compact selected={scrolling === value} onPress={() => setScrolling(value)} />
                ))}
              </View>
              {lostMinutes > 0 ? <ScrollEstimate minutes={lostMinutes} /> : null}
            </>
          ) : null}
          {current.id === 'purpose' ? (
            <View accessibilityRole="radiogroup" accessibilityLabel="Focus purpose">
              {purposes.map(({ id, label, durationMinutes, dailyGoalMinutes }) => (
                <Choice key={id} label={label} selected={purpose === id} onPress={() => {
                  setPurpose(id);
                  if (!customizedDuration) setDuration(durationMinutes);
                  if (!customizedGoal) setGoal(dailyGoalMinutes);
                }} />
              ))}
            </View>
          ) : null}
          {current.id === 'timer' ? (
            <View accessibilityRole="radiogroup" accessibilityLabel="Session length" style={styles.choicesGrid}>
              {durations.map((minutes) => (
                <Choice key={minutes} label={minutes + ' min'} compact selected={duration === minutes}
                  onPress={() => { setDuration(minutes); setCustomizedDuration(true); }} />
              ))}
            </View>
          ) : null}
          {current.id === 'goal' ? (
            <View accessibilityRole="radiogroup" accessibilityLabel="Daily focus goal" style={styles.choicesGrid}>
              {goals.map((minutes) => (
                <Choice key={minutes} label={minutes + ' min'} compact selected={goal === minutes}
                  onPress={() => { setGoal(minutes); setCustomizedGoal(true); }} />
              ))}
            </View>
          ) : null}
          {ready ? (
            <View>
              <Text style={styles.planRow}>{duration} min session</Text>
              <Text style={styles.planRow}>{goal} min daily goal</Text>
            </View>
          ) : null}
          {welcome && onRestore ? <Button label="Restore a backup" tone="quiet" onPress={onRestore} disabled={busy} /> : null}
          {error ? <Text accessibilityRole="alert" style={[type.body, styles.error]}>{error}</Text> : null}
        </View>
      </ScrollView>

      <View style={[styles.footerWrap, { paddingBottom: Math.max(14, insets.bottom) }]}>
        <View style={[styles.column, styles.actions]}>
          {welcome ? null : <Button label="Back" tone="quiet" style={styles.back} onPress={() => setStep(step - 1)} disabled={busy} />}
          <Button label={welcome ? 'Get started' : ready ? 'Open BrainGain' : 'Continue'} tone="primary"
            style={styles.next} loading={busy} disabled={unanswered}
            onPress={() => {
              if (ready) onFinish({ durationMinutes: duration, dailyGoalMinutes: goal });
              else setStep(step + 1);
            }} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  column: { width: '100%', maxWidth: 456, alignSelf: 'center' },
  headerWrap: { paddingHorizontal: 22 },
  header: { minHeight: 62, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  brand: { fontFamily: fonts.display, fontSize: 22, color: colors.text, letterSpacing: -0.45 },
  skip: { alignSelf: 'center' },
  progress: { height: 2, overflow: 'hidden', backgroundColor: colors.border },
  progressFill: { height: 2, backgroundColor: colors.accent },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 22, paddingTop: 24, paddingBottom: 24 },
  welcomeContent: { flexGrow: 1, justifyContent: 'center' },
  content: { gap: 22 },
  spacious: { paddingTop: 20 },
  copy: { gap: 9 },
  title: { fontFamily: fonts.display, color: colors.text, fontSize: 35, letterSpacing: -0.9, lineHeight: 39 },
  titleWide: { fontSize: 43, letterSpacing: -1.3, lineHeight: 48 },
  choicesGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 14 },
  choice: { minHeight: 52, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1,
    borderColor: colors.border, paddingVertical: 8, gap: 8 },
  choiceCompact: { width: '47%' },
  choiceLabel: { flex: 1, minWidth: 0, fontFamily: fonts.semibold, fontSize: 16, color: colors.text },
  choiceLabelSelected: { color: colors.accent },
  choiceIndicator: { width: 19, height: 19, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center' },
  choiceIndicatorSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  pressed: { opacity: 0.68 },
  footerWrap: { paddingHorizontal: 22, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  back: { alignSelf: 'center', minWidth: 48 },
  next: { flex: 1, minHeight: 52 },
  planRow: { ...type.label, borderBottomWidth: 1, borderColor: colors.border, paddingVertical: 14 },
  estimate: { gap: 8 },
  estimateHeading: { fontFamily: fonts.medium, color: colors.text, fontSize: 17, lineHeight: 27 },
  estimateValue: { color: colors.accent, fontFamily: fonts.display, fontSize: 26 },
  error: { color: colors.danger },
});
