import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import type { FocusAppProps } from '../model/contracts';
import { AppIcon, Button, CardHeading, Disclosure, PageHeading, Section } from './controls';
import { appName, colors, fonts, formatCount, formatDuration, type } from './theme';

const periods = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'Last 7 days' },
] as const;

type InsightsScreenProps = Pick<FocusAppProps,
  | 'apps' | 'nativeAvailable' | 'status' | 'usage' | 'shortForm' | 'manualShortForm'
  | 'insightsPeriod' | 'insightsLoading' | 'busy' | 'onInsightsPeriodChange'
  | 'onRefresh' | 'onToggleShortForm'
> & {
  wide: boolean;
  onRequestUsage(): void;
  onRequestAccessibility(): void;
  onRequestEstimates(): void;
  onRequestLog(): void;
};

export function InsightsScreen({
  apps,
  nativeAvailable,
  status,
  usage,
  shortForm,
  manualShortForm,
  insightsPeriod,
  insightsLoading,
  busy,
  onInsightsPeriodChange,
  onRefresh,
  onToggleShortForm,
  wide,
  onRequestUsage,
  onRequestAccessibility,
  onRequestEstimates,
  onRequestLog,
}: InsightsScreenProps) {
  const [showAllApps, setShowAllApps] = useState(false);
  const deviceUsage = nativeAvailable && status.usageAccess;
  const estimatesOn = nativeAvailable && status.accessibilityReady && status.shortFormTracking;
  const canShowUsage = deviceUsage && !insightsLoading && usage.length > 0;
  const rankedUsage = canShowUsage ? [...usage].sort((first, second) => second.durationMs - first.durationMs) : [];
  const totalUsage = rankedUsage.reduce((total, row) => total + row.durationMs, 0);
  const estimatesRecorded = shortForm.reduce((total, row) => total + row.estimatedCount, 0);
  const manualReels = manualShortForm.find((row) => row.kind === 'reels')?.count ?? 0;
  const manualShorts = manualShortForm.find((row) => row.kind === 'shorts')?.count ?? 0;
  const names = new Map(apps.map((app) => [app.packageName, app.label]));
  const estimatesStatus = estimatesOn ? 'On' : status.shortFormTracking ? 'Paused' : 'Off';
  const estimatesSummary = !insightsLoading && estimatesRecorded > 0
    ? `${formatCount(estimatesRecorded)} estimated videos · ${estimatesStatus}`
    : 'Video estimates ' + estimatesStatus.toLowerCase();

  return (
    <>
      <PageHeading
        title="Insights"
        wide={wide}
        trailing={
          <View style={styles.headingActions}>
            <View style={styles.periods} accessibilityLabel="Reporting period">
              {periods.map(({ id, label }) => (
                <Pressable key={id} accessibilityRole="button"
                  accessibilityState={{ selected: insightsPeriod === id }}
                  onPress={() => { setShowAllApps(false); onInsightsPeriodChange(id); }}
                  style={({ pressed }) => [styles.period, insightsPeriod === id && styles.periodActive, pressed && styles.pressed]}
                >
                  <Text style={[styles.periodText, insightsPeriod === id && styles.periodTextActive]}>{label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        }
      />

      <View style={[styles.layout, wide && styles.layoutWide]}>
        <Section style={wide && styles.shortColumnWide}>
          <CardHeading title="Manual log" />
          <View style={styles.sourceList}>
            <ShortFormLine packageName="com.instagram.android" label="Instagram Reels" value={manualReels} />
            <ShortFormLine packageName="com.google.android.youtube" label="YouTube Shorts" value={manualShorts} />
          </View>
          <Button label="Log videos for today" tone="quiet" onPress={onRequestLog} disabled={busy} />
        </Section>

        <View style={[styles.column, wide && styles.usageColumnWide]}>
          <Section>
            <CardHeading title="Time by app"
              trailing={canShowUsage ? <Text style={styles.usageTotal}>{formatDuration(totalUsage)} total</Text> : null} />
            {!nativeAvailable ? (
              <Text style={type.body}>Available in the BrainGain Android app.</Text>
            ) : !deviceUsage ? (
              <>
                <Text style={type.body}>Allow Usage Access to see time by app.</Text>
                <Button label="Set up Usage Access" tone="quiet" onPress={onRequestUsage} disabled={busy} />
              </>
            ) : insightsLoading ? (
              <View style={styles.loading}><ActivityIndicator color={colors.accent} /><Text style={type.caption}>Loading app time…</Text></View>
            ) : rankedUsage.length === 0 ? (
              <Text style={type.body}>No app time recorded for this period.</Text>
            ) : (
              <>
                <View style={styles.usageList}>
                  {(showAllApps ? rankedUsage : rankedUsage.slice(0, 5)).map((row) => {
                    const name = row.label || names.get(row.packageName) || appName(row.packageName);
                    const duration = formatDuration(row.durationMs);
                    return (
                      <View key={row.packageName} accessible accessibilityLabel={name + ', ' + duration} style={styles.usageRow}>
                        <AppIcon packageName={row.packageName} />
                        <Text style={[type.label, styles.grow]}>{name}</Text>
                        <Text style={styles.value}>{duration}</Text>
                      </View>
                    );
                  })}
                </View>
                {rankedUsage.length > 5 ? (
                  <Button tone="quiet" label={showAllApps ? 'Show fewer apps' : 'Show all apps'} onPress={() => setShowAllApps(!showAllApps)} />
                ) : null}
              </>
            )}
          </Section>
          {nativeAvailable ? <Disclosure title="Activity settings" summary={estimatesSummary}>
            <View style={styles.settingsActions}>
              <Button label="Refresh insights" tone="quiet" onPress={onRefresh} disabled={insightsLoading || busy} />
              {deviceUsage ? <Button label="Manage Usage Access" tone="quiet" onPress={onRequestUsage} disabled={busy} /> : null}
            </View>
            <CardHeading title="Automatic estimates" />
            {insightsLoading ? (
              <View style={styles.loading}><ActivityIndicator color={colors.accent} /><Text style={type.caption}>Loading estimates…</Text></View>
            ) : shortForm.length > 0 ? (
              <View style={styles.sourceList}>
                {shortForm.map((row) => (
                  <ShortFormLine key={row.packageName} packageName={row.packageName}
                    label={row.label || (row.packageName === 'com.instagram.android' ? 'Instagram Reels' : row.packageName === 'com.google.android.youtube' ? 'YouTube Shorts' : appName(row.packageName))}
                    value={row.estimatedCount} />
                ))}
              </View>
            ) : null}
            <Text style={type.body}>
              {estimatesOn && shortForm.length === 0 && !insightsLoading
                ? 'No feed views detected for this period. Some views may be missed.'
                : !estimatesOn && shortForm.length > 0
                  ? 'Past estimates are still visible while tracking is paused.'
                  : 'Estimates include feed views BrainGain can detect.'}
            </Text>
            <View style={styles.cardActions}>
              {status.shortFormTracking ? (
                <Button label="Turn off estimates" onPress={() => onToggleShortForm(false)} disabled={busy} />
              ) : null}
              {!status.accessibilityReady ? (
                <Button label={status.accessibilityEnabled ? 'Manage Android permission' : 'Set up Android permission'}
                  onPress={onRequestAccessibility} disabled={busy} />
              ) : !status.shortFormTracking ? (
                <Button label="Enable feed estimates" onPress={onRequestEstimates} disabled={busy} />
              ) : null}
            </View>
          </Disclosure> : null}
        </View>
      </View>
    </>
  );
}

function ShortFormLine({ packageName, label, value }: { packageName: string; label: string; value: number }) {
  return (
    <View style={styles.sourceRow}>
      <AppIcon packageName={packageName} />
      <Text style={[type.label, styles.grow]}>{label}</Text>
      <Text style={styles.value}>{formatCount(value)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  headingActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  periods: { alignSelf: 'flex-start', flexDirection: 'row', gap: 12 },
  period: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center',
    borderBottomWidth: 1, borderBottomColor: 'transparent' },
  periodActive: { borderBottomColor: colors.accent },
  periodText: { fontFamily: fonts.bold, color: colors.muted, fontSize: 13 },
  periodTextActive: { color: colors.accent },
  pressed: { opacity: 0.7 },
  layout: { gap: 15 },
  layoutWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 24 },
  column: { gap: 15 },
  usageColumnWide: { flex: 1.15, gap: 18 },
  shortColumnWide: { flex: 1 },
  usageTotal: { color: colors.text, fontFamily: fonts.semibold, fontSize: 15 },
  grow: { flex: 1, minWidth: 0 },
  usageList: { gap: 2 },
  usageRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  sourceList: { gap: 3 },
  sourceRow: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 4 },
  value: { color: colors.text, fontSize: 15, fontFamily: fonts.bold, fontVariant: ['tabular-nums'] },
  settingsActions: { alignItems: 'flex-start' },
  cardActions: { gap: 7 },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
