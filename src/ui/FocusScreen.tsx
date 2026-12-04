import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { FocusAppProps } from '../model/contracts';
import { MINUTE_MS } from '../model/focus';
import { Button, ProgressTrack } from './controls';
import { colors, fonts, type } from './theme';

const presets = [5, 15, 25, 45];

type FocusScreenProps = Pick<FocusAppProps,
  | 'activeSession' | 'remainingMs' | 'durationMinutes'
  | 'selectedPackages' | 'nativeAvailable' | 'status'
  | 'busy' | 'onDurationChange' | 'onStart'
> & {
  onOpenApps(): void;
  onRequestAccessibility(): void;
  onRequestEnd(): void;
  onRequestDuration(): void;
};

function clockText(milliseconds: number) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
}

export function FocusScreen({
  activeSession,
  remainingMs,
  durationMinutes,
  selectedPackages,
  nativeAvailable,
  status,
  busy,
  onDurationChange,
  onStart,
  onOpenApps,
  onRequestAccessibility,
  onRequestEnd,
  onRequestDuration,
}: FocusScreenProps) {
  const shieldReady = nativeAvailable && status.accessibilityReady;
  const protectionActive = activeSession?.protected && shieldReady && status.activeSession?.id === activeSession.id;
  const willProtect = !activeSession && shieldReady && selectedPackages.length > 0;
  const blockingAction = shieldReady ? 'Choose apps' : status.accessibilityEnabled ? 'Manage app blocking' : 'Set up app blocking';
  const custom = !presets.includes(durationMinutes);
  const time = clockText(activeSession ? remainingMs : durationMinutes * MINUTE_MS);
  const endTime = activeSession
    ? new Date(activeSession.endsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : '';
  const sessionNote = protectionActive
    ? 'Selected apps are paused until ' + endTime + '.'
    : activeSession?.protected
      ? 'App blocking is unavailable. Timer ends at ' + endTime + '.'
      : 'Timer ends at ' + endTime + '.';

  return (
    <View style={styles.screen}>
      <Text accessibilityRole="header" style={styles.heading}>
        {activeSession ? 'Session in progress' : 'Focus session'}
      </Text>

      <Text accessibilityLabel={time + (activeSession ? ' remaining' : ' focus duration')}
        style={[styles.time, time.length > 5 && styles.longTime]} numberOfLines={1} adjustsFontSizeToFit>
        {time}
      </Text>

      {activeSession ? (
        <ProgressTrack fraction={remainingMs / Math.max(1, activeSession.endsAt - activeSession.startedAt)}
          label="Time remaining" />
      ) : (
        <View style={styles.presets} accessibilityLabel="Session duration">
          {presets.map((minutes) => (
            <Pressable key={minutes} accessibilityRole="button" accessibilityLabel={minutes + ' minutes'}
              accessibilityState={{ selected: durationMinutes === minutes, disabled: busy }}
              disabled={busy} onPress={() => onDurationChange(minutes)}
              style={({ pressed }) => [styles.preset, durationMinutes === minutes && styles.presetSelected, pressed && styles.pressed]}>
              <Text style={[styles.presetText, durationMinutes === minutes && styles.presetTextSelected]}>{minutes}m</Text>
            </Pressable>
          ))}
          <Pressable accessibilityRole="button" accessibilityLabel="Custom focus duration"
            accessibilityState={{ selected: custom, disabled: busy }}
            disabled={busy} onPress={onRequestDuration}
            style={({ pressed }) => [styles.preset, custom && styles.presetSelected, pressed && styles.pressed]}>
            <Text style={[styles.presetText, custom && styles.presetTextSelected]}>{custom ? durationMinutes + 'm · Edit' : 'Custom'}</Text>
          </Pressable>
        </View>
      )}

      <Button label={activeSession ? 'End session' : willProtect ? 'Start focus' : 'Start timer'}
        tone={activeSession ? 'secondary' : 'primary'}
        onPress={activeSession ? onRequestEnd : () => onStart(!willProtect)} loading={busy} />

      {activeSession ? (
        <Text style={[type.caption, styles.sessionNote]}>{sessionNote}</Text>
      ) : nativeAvailable ? (
        <View style={styles.blocking}>
          {willProtect ? (
            <Text style={[type.caption, styles.selection]}>
              {selectedPackages.length} {selectedPackages.length === 1 ? 'app' : 'apps'} selected
            </Text>
          ) : null}
          <Button label={blockingAction} tone="quiet" disabled={busy}
            onPress={shieldReady ? onOpenApps : onRequestAccessibility} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { width: '100%', maxWidth: 340, alignSelf: 'center', gap: 24 },
  heading: { fontFamily: fonts.display, fontSize: 23, letterSpacing: -0.6, color: colors.text, textAlign: 'center' },
  time: { fontSize: 83, letterSpacing: -3, color: colors.text, fontFamily: fonts.display, fontVariant: ['tabular-nums'], textAlign: 'center' },
  longTime: { fontSize: 68 },
  presets: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 4 },
  preset: { minWidth: 44, minHeight: 44, paddingVertical: 8, paddingHorizontal: 9, justifyContent: 'center', alignItems: 'center',
    borderBottomColor: 'transparent', borderBottomWidth: 1 },
  presetSelected: { borderBottomColor: colors.accent },
  presetText: { color: colors.muted, fontFamily: fonts.semibold, fontSize: 14 },
  presetTextSelected: { color: colors.accent },
  pressed: { opacity: 0.72 },
  sessionNote: { textAlign: 'center' },
  blocking: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', columnGap: 12 },
  selection: { flexShrink: 1 },
});
