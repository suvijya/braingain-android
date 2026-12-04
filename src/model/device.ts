import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

import type { BackupFolderSelection, BackupStatus, DeviceApp, DeviceStatus, ShortFormRow, UsageRow } from './contracts';

interface FocusDevice {
  getStatus(): Promise<DeviceStatus>;
  listApps(): Promise<DeviceApp[]>;
  getAppIcon?(packageName: string): Promise<string | null>;
  getUsage(startAt: number, endAt: number): Promise<UsageRow[]>;
  getShortForm(startAt: number, endAt: number): Promise<ShortFormRow[]>;
  openUsageAccessSettings(): Promise<void>;
  openAccessibilitySettings(): Promise<void>;
  startSession(id: string, startedAt: number, endsAt: number, packages: string[]): Promise<boolean>;
  endSession(id: string): Promise<boolean>;
  setShortFormTracking(enabled: boolean): Promise<void>;
  clearShortFormHistory(): Promise<void>;
  getBackupStatus(): Promise<BackupStatus>;
  pickBackupFolder(): Promise<BackupFolderSelection | null>;
  initializeBackup(uri: string, data: string): Promise<BackupStatus>;
  restoreBackup(uri: string, token: string): Promise<BackupStatus>;
  cancelBackupFolder(uri: string): Promise<void>;
  writeBackup(data: string): Promise<BackupStatus>;
  disconnectBackup(): Promise<void>;
}

export const device = Platform.OS === 'android' ? requireOptionalNativeModule<FocusDevice>('BrainGain') : null;
export const backupDevice = typeof device?.getBackupStatus === 'function' ? device : null;

export const unavailableStatus: DeviceStatus = {
  usageAccess: false,
  accessibilityEnabled: false,
  accessibilityReady: false,
  shortFormTracking: false,
  activeSession: null,
};
