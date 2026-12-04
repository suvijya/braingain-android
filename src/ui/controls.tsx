import { useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Camera from 'lucide-react-native/icons/camera';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import Play from 'lucide-react-native/icons/play';
import Smartphone from 'lucide-react-native/icons/smartphone';
import X from 'lucide-react-native/icons/x';
import { device } from '../model/device';
import { colors, fonts, type } from './theme';

const brandIcon = require('../../assets/favicon.png');

type ButtonProps = {
  label: string;
  onPress(): void;
  tone?: 'primary' | 'secondary' | 'danger' | 'quiet';
  icon?: ReactNode;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({
  label,
  onPress,
  tone = 'secondary',
  icon,
  disabled,
  loading,
  style,
}: ButtonProps) {
  const primary = tone === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        primary && styles.primaryButton,
        tone === 'danger' && styles.dangerButton,
        tone === 'quiet' && styles.quietButton,
        style,
        pressed && styles.pressed,
        (disabled || loading) && styles.disabled,
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={primary ? colors.onAccent : colors.text} /> : icon}
      <Text style={[styles.buttonLabel, primary && styles.primaryLabel, tone === 'danger' && styles.dangerLabel, tone === 'quiet' && styles.quietLabel]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function IconButton({
  label,
  onPress,
  children = <X size={19} color={colors.muted} />,
  disabled,
}: {
  label: string;
  onPress(): void;
  children?: ReactNode;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, pressed && styles.pressed, disabled && styles.disabled]}
    >
      {children}
    </Pressable>
  );
}

export function Section({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.section, style]}>{children}</View>;
}

export function Disclosure({ title, summary, children }: { title: string; summary?: string; children: ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <View style={styles.disclosure}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityHint={summary}
        aria-expanded={expanded}
        onPress={() => setExpanded(!expanded)}
        style={({ pressed }) => [styles.disclosureButton, pressed && styles.pressed]}
      >
        <View style={styles.headingCopy}>
          <Text style={type.label}>{title}</Text>
          {summary ? <Text style={type.caption}>{summary}</Text> : null}
        </View>
        <View style={expanded ? styles.chevronUp : undefined}>
          <ChevronDown size={19} color={colors.muted} />
        </View>
      </Pressable>
      {expanded ? <View style={styles.disclosureContent}>{children}</View> : null}
    </View>
  );
}

export function PageHeading({
  title,
  description,
  wide,
  trailing,
}: {
  title: string;
  description?: string;
  wide: boolean;
  trailing?: ReactNode;
}) {
  return (
    <View style={[styles.pageHeading, wide && styles.pageHeadingWide]}>
      <View style={styles.headingCopy}>
        <Text accessibilityRole="header" style={[type.pageTitle, !wide && type.pageTitleNarrow]}>
          {title}
        </Text>
        {description ? <Text style={type.body}>{description}</Text> : null}
      </View>
      {trailing}
    </View>
  );
}

export function CardHeading({
  title,
  description,
  trailing,
}: {
  title: string;
  description?: string;
  trailing?: ReactNode;
}) {
  return (
    <View style={styles.cardHeading}>
      <View style={styles.headingCopy}>
        <Text accessibilityRole="header" style={type.title}>{title}</Text>
        {description ? <Text style={type.caption}>{description}</Text> : null}
      </View>
      {trailing}
    </View>
  );
}

export function LabelChip({ label, tone = 'neutral' }: { label: string; tone?: 'green' | 'amber' | 'neutral' }) {
  return (
    <View style={[styles.chip, tone === 'green' && styles.chipGreen, tone === 'amber' && styles.chipAmber]}>
      <Text
        style={[
          styles.chipText,
          tone === 'green' && styles.chipTextGreen,
          tone === 'amber' && styles.chipTextAmber,
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

export function ProgressTrack({ fraction, label }: { fraction: number; label: string }) {
  const percent = Math.round(Math.max(0, Math.min(fraction, 1)) * 100);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      style={styles.track}
    >
      <View style={[styles.trackFill, { width: percent + '%' as `${number}%` }]} />
    </View>
  );
}

export function AppIcon({ packageName }: { packageName: string }) {
  const [icon, setIcon] = useState<{ packageName: string; uri: string } | null>(null);

  useEffect(() => {
    let active = true;
    void device?.getAppIcon?.(packageName).then((uri) => {
      if (active && uri) setIcon({ packageName, uri });
    }).catch(() => {});
    return () => { active = false; };
  }, [packageName]);

  if (icon?.packageName === packageName) {
    return <Image source={{ uri: icon.uri }} style={styles.installedIcon} resizeMode="contain"
      onError={() => setIcon(null)} accessible={false} />;
  }
  if (packageName === 'com.instagram.android') {
    return <View style={[styles.appIcon, styles.instagram]}><Camera size={19} color={colors.rose} /></View>;
  }
  if (packageName === 'com.google.android.youtube') {
    return <View style={[styles.appIcon, styles.youtube]}><Play size={18} color={colors.danger} fill={colors.danger} /></View>;
  }
  return <View style={styles.appIcon}><Smartphone size={19} color={colors.muted} /></View>;
}

export function BrandMark({ size = 38 }: { size?: number }) {
  return <Image source={brandIcon} style={{ width: size, height: size }} accessible={false} />;
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    minHeight: 48,
    borderRadius: 9,
    borderColor: colors.borderStrong,
    borderWidth: 1,
    backgroundColor: 'transparent',
    paddingVertical: 10,
    paddingHorizontal: 15,
  },
  buttonLabel: { color: colors.text, fontFamily: fonts.bold, fontSize: 16, textAlign: 'center', flexShrink: 1 },
  primaryButton: { backgroundColor: colors.accent, borderColor: colors.accent },
  primaryLabel: { color: colors.onAccent },
  quietButton: { borderWidth: 0, backgroundColor: 'transparent', justifyContent: 'flex-start', paddingHorizontal: 0, alignSelf: 'flex-start' },
  quietLabel: { color: colors.accent },
  dangerButton: { backgroundColor: colors.dangerSoft, borderColor: colors.roseBorder },
  dangerLabel: { color: colors.danger },
  iconButton: {
    justifyContent: 'center',
    alignItems: 'center',
    width: 44,
    height: 44,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: 'transparent',
  },
  pressed: { opacity: 0.76 },
  disabled: { opacity: 0.55 },
  section: { borderTopColor: colors.border, borderTopWidth: 1, paddingTop: 17, paddingBottom: 12, gap: 12 },
  disclosure: { borderTopColor: colors.border, borderTopWidth: 1 },
  disclosureButton: { flexDirection: 'row', alignItems: 'center', minHeight: 54, paddingVertical: 10, gap: 12 },
  disclosureContent: { gap: 10, paddingBottom: 16 },
  chevronUp: { transform: [{ rotate: '180deg' }] },
  pageHeading: { gap: 15, marginBottom: 21 },
  pageHeadingWide: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 28 },
  headingCopy: { flex: 1, minWidth: 0, gap: 3 },
  cardHeading: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  chip: { alignSelf: 'flex-start', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 9, backgroundColor: colors.panelRaised },
  chipGreen: { backgroundColor: colors.tealSoft },
  chipAmber: { backgroundColor: colors.amberSoft },
  chipText: { color: colors.muted, fontFamily: fonts.bold, fontSize: 11 },
  chipTextGreen: { color: colors.teal },
  chipTextAmber: { color: colors.amber },
  track: { height: 6, borderRadius: 6, overflow: 'hidden', backgroundColor: colors.border },
  trackFill: { height: '100%', borderRadius: 6, backgroundColor: colors.accent },
  appIcon: { width: 37, height: 37, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.panelRaised },
  installedIcon: { width: 37, height: 37 },
  instagram: { backgroundColor: colors.roseSoft },
  youtube: { backgroundColor: colors.dangerSoft },
});
