import Clock from 'lucide-react-native/icons/clock';
import Flame from 'lucide-react-native/icons/flame';
import Trophy from 'lucide-react-native/icons/trophy';
import Zap from 'lucide-react-native/icons/zap';
import { StyleSheet, Text, View } from 'react-native';

import type { FocusAppProps } from '../model/contracts';
import { Button, CardHeading, Disclosure, LabelChip, PageHeading, ProgressTrack, Section } from './controls';
import { colors, fonts, formatCount, formatDuration, type } from './theme';

type ProgressScreenProps = Pick<FocusAppProps, 'progress' | 'dailyGoalMinutes'> & {
  wide: boolean;
  onRequestGoal(): void;
};

const badgeLooks = {
  first: { icon: Zap, color: colors.accent },
  hour: { icon: Clock, color: colors.sky },
  sessions: { icon: Trophy, color: colors.rose },
  streak: { icon: Flame, color: colors.amber },
};

export function ProgressScreen({ progress, dailyGoalMinutes, wide, onRequestGoal }: ProgressScreenProps) {
  const { totalXp, level, levelXp, levelXpTarget, streakDays, focusMinutesToday, focusMinutesTotal, completedSessions, badges, days } = progress;
  const milestones = badges.filter((badge) => badge.earned).length;
  const graphMaximum = Math.max(1, dailyGoalMinutes, ...days.map((day) => day.minutes));
  const goalReached = focusMinutesToday >= dailyGoalMinutes;

  return (
    <>
      <PageHeading title="Progress" wide={wide} />
      <View style={[styles.layout, wide && styles.layoutWide]}>
        <View style={[styles.column, wide && styles.columnWide]}>
          <Section>
            <CardHeading title="Today’s goal"
              description={focusMinutesToday + ' of ' + dailyGoalMinutes + ' minutes completed' + (goalReached ? ' · Goal reached' : '')}
              trailing={<Button label="Edit goal" tone="quiet" onPress={onRequestGoal} />}
            />
            <ProgressTrack fraction={focusMinutesToday / dailyGoalMinutes} label="Completed daily focus minutes" />
          </Section>
          <Section>
            <View style={styles.levelHeader}>
              <View style={styles.grow}>
                <Text accessibilityRole="header" style={type.title}>Level {level}</Text>
                <Text style={type.caption}>{formatCount(levelXpTarget - levelXp)} XP to level {level + 1}</Text>
              </View>
              <Text style={styles.levelTotal}>{formatCount(totalXp)} XP total</Text>
            </View>
            <ProgressTrack fraction={levelXp / levelXpTarget} label="Progress to the next level" />
          </Section>
        </View>

        <View style={[styles.column, wide && styles.badgesWide]}>
          <Disclosure title="Last 7 days" summary={streakDays > 0 ? streakDays + '-day streak' : undefined}>
            <View style={styles.chart}>
              {days.map(({ date, label, minutes, today }) => (
                <View key={date} accessible accessibilityLabel={label + ', ' + minutes + ' focus minutes' + (today ? ', today' : '')}
                  style={styles.chartDay}>
                  <Text style={[type.caption, today && styles.today]}>{minutes ? minutes + 'm' : '–'}</Text>
                  <View style={styles.chartTrack}>
                    <View
                      style={[
                        styles.chartBar,
                        today && styles.chartToday,
                        {
                          height: (100 * minutes / graphMaximum + '%') as `${number}%`,
                          minHeight: minutes > 0 ? 4 : 2,
                          opacity: minutes > 0 ? 1 : 0.34,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[type.caption, today && styles.today]} numberOfLines={1}>{label}</Text>
                </View>
              ))}
            </View>
            <View style={styles.stats}>
              <View style={styles.stat}>
                <Text style={type.label}>{formatCount(streakDays)} days</Text>
                <Text style={type.caption}>Current streak</Text>
              </View>
              <View style={styles.stat}>
                <Text style={type.label}>{formatDuration(focusMinutesTotal * 60_000)}</Text>
                <Text style={type.caption}>All-time focus</Text>
              </View>
              <View style={styles.stat}>
                <Text style={type.label}>{formatCount(completedSessions)}</Text>
                <Text style={type.caption}>All-time sessions</Text>
              </View>
            </View>
          </Disclosure>
          <Disclosure title="Badges" summary={`${milestones} of ${badges.length} earned`}>
            <View>
              {badges.map((badge) => {
                const { icon: Icon, color } = badgeLooks[badge.id as keyof typeof badgeLooks] ?? badgeLooks.first;
                return (
                  <View key={badge.id} style={styles.badge}>
                    <View style={[styles.badgeIcon, badge.earned && { backgroundColor: color }]}>
                      <Icon size={20} color={badge.earned ? colors.onAccent : colors.muted} />
                    </View>
                    <View style={styles.grow}>
                      <Text style={type.label}>{badge.title}</Text>
                      <Text style={type.caption}>{badge.description}</Text>
                    </View>
                    <LabelChip label={badge.earned ? 'Earned' : 'Locked'} tone={badge.earned ? 'green' : 'neutral'} />
                  </View>
                );
              })}
            </View>
          </Disclosure>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  levelHeader: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  levelTotal: { color: colors.accent, fontFamily: fonts.bold, fontSize: 15, maxWidth: '35%', textAlign: 'right' },
  grow: { flex: 1, minWidth: 0 },
  stats: { flexDirection: 'row', borderTopColor: colors.border, borderTopWidth: 1, paddingTop: 12 },
  stat: { flex: 1, minWidth: 0, gap: 3, paddingRight: 8 },
  layout: { gap: 15 },
  layoutWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 38 },
  column: { gap: 15 },
  columnWide: { flex: 1.1, gap: 18 },
  badgesWide: { flex: 1 },
  chart: { flexDirection: 'row', gap: 8 },
  chartDay: { flex: 1, minWidth: 0, alignItems: 'center', gap: 7 },
  chartTrack: { height: 93, width: '100%', maxWidth: 52, borderRadius: 7, backgroundColor: colors.panelQuiet, justifyContent: 'flex-end', overflow: 'hidden' },
  chartBar: { borderRadius: 7, backgroundColor: colors.accentBar },
  chartToday: { backgroundColor: colors.accent },
  today: { color: colors.accent },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 61, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  badgeIcon: { width: 37, height: 37, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.panelRaised },
});
