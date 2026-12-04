import { useState } from 'react';
import Check from 'lucide-react-native/icons/check';
import Search from 'lucide-react-native/icons/search';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { FocusAppProps } from '../model/contracts';
import { AppIcon, Button, Disclosure, PageHeading, Section } from './controls';
import { appName, colors, fonts, type } from './theme';

const pageSize = 8;

type AppsScreenProps = Pick<FocusAppProps,
  'apps' | 'appCatalogState' | 'selectedPackages' | 'activeSession' | 'nativeAvailable' | 'status' | 'busy' | 'onToggleApp' | 'onRefresh'
  | 'backupSupported' | 'backupStatus' | 'backupIssue' | 'onChooseBackupFolder' | 'onBackUpNow' | 'onDisconnectBackup'
> & {
  wide: boolean;
  onRequestAccessibility(): void;
  onRequestClear(): void;
};

export function AppsScreen({
  apps,
  appCatalogState,
  selectedPackages,
  activeSession,
  nativeAvailable,
  status,
  busy,
  onToggleApp,
  onRefresh,
  wide,
  onRequestAccessibility,
  onRequestClear,
  backupSupported,
  backupStatus,
  backupIssue,
  onChooseBackupFolder,
  onBackUpNow,
  onDisconnectBackup,
}: AppsScreenProps) {
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(pageSize);
  const term = query.trim().toLocaleLowerCase();
  const selected = new Set(selectedPackages);
  const installed = new Set(apps.map((app) => app.packageName));
  const removed = selectedPackages.filter((name) => !installed.has(name));
  const filtered = apps.filter(({ label, packageName }) => !term
    || label.toLocaleLowerCase().includes(term)
    || packageName.toLocaleLowerCase().includes(term));
  const needsBlockingSetup = nativeAvailable && !status.accessibilityReady;
  const selectionSummary = nativeAvailable
    ? selectedPackages.length + ' selected' + (appCatalogState === 'ready' ? ' · ' + apps.length + ' installed' : '')
    : undefined;
  const backupRow = backupSupported ? (
    <Disclosure title="Local backup"
      summary={backupIssue ? 'Needs attention' : backupStatus.available ? 'On' : 'Set up or restore'}>
      <Text style={type.body}>
        {backupStatus.folder
          ? `Saved in ${backupStatus.folder}. Choose that folder again after reinstalling.`
          : 'Keep your history and settings after reinstalling. Choose or create a BrainGain folder inside Documents on this phone.'}
      </Text>
      {backupStatus.savedAt ? <Text style={type.caption}>Last saved {new Date(backupStatus.savedAt).toLocaleString()}</Text> : null}
      {backupIssue ? <Text accessibilityRole="alert" style={type.body}>{backupIssue}</Text> : null}
      <View style={styles.backupActions}>
        {backupStatus.available ? <Button label="Back up now" onPress={onBackUpNow} disabled={busy} /> : null}
        <Button label="Choose backup folder" tone={backupStatus.available ? 'secondary' : 'primary'}
          onPress={onChooseBackupFolder} disabled={busy || Boolean(activeSession)} />
        {backupStatus.folder ? <Button label="Disconnect folder" tone="quiet" onPress={onDisconnectBackup} disabled={busy} /> : null}
      </View>
      {activeSession ? <Text style={type.caption}>Finish or end this session to switch backup folders.</Text> : null}
    </Disclosure>
  ) : null;

  return (
    <>
      <PageHeading title={nativeAvailable ? 'Apps to block' : 'Apps'} description={selectionSummary} wide={wide} />
      <View style={[styles.layout, wide && styles.layoutWide]}>
        <Section style={wide && styles.pickerWide}>
          {needsBlockingSetup ? (
            <Button label={status.accessibilityEnabled ? 'Manage Android permission' : 'Set up app blocking'}
              tone="quiet" onPress={onRequestAccessibility} disabled={busy} />
          ) : null}
          {activeSession ? <Text style={type.caption}>Your current session keeps the apps you chose when it started.</Text> : null}
          {nativeAvailable ? (
            <>
              {appCatalogState === 'loading' && apps.length === 0 ? (
                <Text accessibilityLiveRegion="polite" style={type.body}>Finding installed apps…</Text>
              ) : null}
              {appCatalogState === 'error' ? (
                <View>
                  <Text accessibilityRole="alert" style={type.body}>Couldn’t load installed apps.</Text>
                  <Button label="Retry app list" tone="quiet" onPress={onRefresh} />
                </View>
              ) : null}
              {apps.length > pageSize || query ? <View style={styles.search}>
                <Search size={18} color={colors.muted} />
                <TextInput
                  accessibilityLabel="Search installed apps"
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="search"
                  onChangeText={(value) => {
                    setQuery(value);
                    setShown(pageSize);
                  }}
                  placeholder="Search installed apps"
                  placeholderTextColor={colors.muted}
                  value={query}
                  style={styles.searchInput}
                />
              </View> : null}
              {filtered.length === 0 && appCatalogState === 'ready' ? (
                <Text style={type.body}>{term ? 'No apps match your search.' : 'No apps available to block.'}</Text>
              ) : filtered.length > 0 ? (
                <View style={styles.list}>
                  {filtered.slice(0, shown).map(({ packageName, label }) => {
                    const checked = selected.has(packageName);
                    return (
                      <Pressable
                        key={packageName}
                        accessibilityRole="checkbox"
                        accessibilityLabel={label}
                        aria-checked={checked}
                        disabled={busy}
                        onPress={() => onToggleApp(packageName)}
                        style={({ pressed }) => [styles.appRow, pressed && styles.pressed]}
                      >
                        <AppIcon packageName={packageName} />
                        <Text style={[type.label, styles.grow]}>{label}</Text>
                        <View style={[styles.check, checked && styles.checkOn]}>
                          {checked ? <Check size={16} color={colors.onAccent} strokeWidth={2.6} /> : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
              {shown < filtered.length ? (
                <Button label="Show more apps" tone="quiet" onPress={() => setShown((count) => count + pageSize)} />
              ) : null}
              {removed.length > 0 && !term && appCatalogState === 'ready' ? (
                <View style={styles.list}>
                  <Text style={type.kicker}>NO LONGER AVAILABLE</Text>
                  {removed.map((packageName) => (
                    <Button key={packageName} label={'Remove ' + appName(packageName)} onPress={() => onToggleApp(packageName)} disabled={busy} />
                  ))}
                </View>
              ) : null}
            </>
          ) : (
            <Text style={type.body}>App blocking is available in the BrainGain Android app.</Text>
          )}
        </Section>

        <View style={[styles.side, wide && styles.sideWide]}>
          <Disclosure title={backupSupported ? 'Backup and settings' : 'Settings'}
            summary={backupIssue ? 'Backup needs attention' : undefined}>
            {backupRow}
            {nativeAvailable ? <Button label="Refresh installed apps" tone="quiet" onPress={onRefresh}
              disabled={appCatalogState === 'loading' || busy} /> : null}
            {nativeAvailable && status.accessibilityReady ? <Button label="Manage Android permission" tone="quiet"
              onPress={onRequestAccessibility} disabled={busy} /> : null}
            {activeSession ? <Text style={type.caption}>Finish or end this session to clear history.</Text> : null}
            <Button label="Clear BrainGain history" tone="danger"
              onPress={onRequestClear} disabled={busy || Boolean(activeSession)} />
          </Disclosure>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  layout: { gap: 15 },
  layoutWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 38 },
  pickerWide: { flex: 1.48 },
  side: { gap: 15 },
  sideWide: { flex: 1, gap: 18 },
  backupActions: { gap: 8 },
  search: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 9, backgroundColor: colors.panelQuiet, borderColor: colors.border, borderWidth: 1, borderRadius: 12, minHeight: 48 },
  searchInput: { flex: 1, minHeight: 46, color: colors.text, fontFamily: fonts.medium, fontSize: 15, paddingVertical: 8 },
  list: { gap: 2 },
  appRow: { flexDirection: 'row', gap: 11, alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderColor: colors.border, minHeight: 53 },
  grow: { flex: 1 },
  check: { width: 21, height: 21, borderRadius: 5, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  pressed: { opacity: 0.72 },
});
