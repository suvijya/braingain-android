import { StyleSheet } from 'react-native';

export const colors = {
  background: '#201913',
  panel: '#292019',
  panelRaised: '#352920',
  panelQuiet: '#2A2119',
  border: '#49392D',
  borderStrong: '#8F7562',
  text: '#F4ECE0',
  muted: '#CBBAAA',
  onAccent: '#302011',
  scrim: '#160F0ADB',
  accent: '#EBC568',
  accentBar: '#EAA849',
  accentSoft: '#352B1D',
  accentBorder: '#765F3D',
  amber: '#FFBE68',
  amberSoft: '#40291A',
  teal: '#B3D08B',
  tealSoft: '#303423',
  rose: '#F6AF9C',
  roseSoft: '#44291F',
  roseBorder: '#725040',
  sky: '#92C9CE',
  danger: '#FFAAA0',
  dangerSoft: '#482923',
};

export const fonts = {
  display: 'BricolageGrotesque_700Bold',
  body: 'InstrumentSans_400Regular',
  medium: 'InstrumentSans_500Medium',
  semibold: 'InstrumentSans_600SemiBold',
  bold: 'InstrumentSans_700Bold',
};

export const type = StyleSheet.create({
  pageTitle: { fontFamily: fonts.display, fontSize: 41, letterSpacing: -1.5, color: colors.text },
  pageTitleNarrow: { fontSize: 34, letterSpacing: -0.9 },
  title: { fontFamily: fonts.display, fontSize: 22, letterSpacing: -0.6, color: colors.text },
  kicker: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.65, color: colors.muted },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.muted },
  caption: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 19, color: colors.muted },
  label: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
});

export const panel = {
  backgroundColor: colors.panel,
  borderColor: colors.border,
  borderRadius: 12,
  borderWidth: 1,
} as const;

export function formatDuration(milliseconds: number) {
  const minutes = Math.floor(milliseconds / 60_000);
  if (minutes === 0 && milliseconds > 0) return '<1m';
  if (minutes < 60) return minutes + 'm';
  const remainder = minutes % 60;
  return Math.floor(minutes / 60) + 'h' + (remainder ? ' ' + remainder + 'm' : '');
}

export function formatCount(count: number) {
  return count.toLocaleString();
}

export function appName(packageName: string) {
  if (packageName === 'com.instagram.android') return 'Instagram';
  if (packageName === 'com.google.android.youtube') return 'YouTube';
  return packageName;
}
