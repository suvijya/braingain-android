import { useCallback, useRef, useState } from 'react';

import type { BackupRestorePreview, BackupStatus } from './contracts';
import { backupDevice } from './device';
import { decodeBackupData, encodeBackupData } from './focus';
import type { AppData } from './focus';

const disconnected: BackupStatus = { folder: null, available: false, savedAt: null };

interface BackupCandidate extends BackupRestorePreview {
  uri: string;
  token: string;
  data: AppData;
}

export function usePhoneBackup() {
  const [status, setStatus] = useState(disconnected);
  const [issue, setIssue] = useState<string | null>(null);
  const [restore, setRestore] = useState<BackupRestorePreview | null>(null);
  const currentStatus = useRef(disconnected);
  const candidate = useRef<BackupCandidate | null>(null);
  const pendingWrite = useRef(Promise.resolve(true));

  const updateStatus = useCallback((next: BackupStatus) => {
    currentStatus.current = next;
    setStatus(next);
  }, []);

  const sync = useCallback((data: AppData) => {
    const operation = pendingWrite.current.then(async () => {
      if (!backupDevice || !currentStatus.current.folder || candidate.current) return true;
      try {
        updateStatus(await backupDevice.writeBackup(encodeBackupData(data)));
        setIssue(null);
        return true;
      } catch {
        const current = await backupDevice.getBackupStatus().catch(() => null);
        if (current) updateStatus(current);
        setIssue('The backup could not be updated. Try Back up now or reconnect the folder.');
        return false;
      }
    });
    pendingWrite.current = operation;
    return operation;
  }, [updateStatus]);

  const load = useCallback(async (readData?: () => AppData) => {
    if (!backupDevice) return;
    try {
      updateStatus(await backupDevice.getBackupStatus());
      if (readData) await sync(readData());
    } catch {
      setIssue('Backup status is unavailable. Choose the backup folder again.');
    }
  }, [sync, updateStatus]);

  const choose = async (data: AppData | null) => {
    if (!backupDevice) return false;
    await pendingWrite.current;
    const selection = await backupDevice.pickBackupFolder();
    if (!selection) return false;

    try {
      if (selection.data !== null) {
        const restored = decodeBackupData(selection.data);
        if (!selection.token || selection.savedAt === null) throw new Error('The backup is incomplete.');
        const preview = { folder: selection.folder, savedAt: selection.savedAt, sessions: restored.completed.length };
        candidate.current = { ...preview, uri: selection.uri, token: selection.token, data: restored };
        setRestore(preview);
        return false;
      }
      if (data === null) throw new Error('The current app data could not be read.');
      updateStatus(await backupDevice.initializeBackup(selection.uri, encodeBackupData(data)));
      setIssue(null);
      return true;
    } catch (error) {
      await backupDevice.cancelBackupFolder(selection.uri).catch(() => undefined);
      throw error;
    }
  };

  const confirm = async () => {
    const selected = candidate.current;
    if (!backupDevice || !selected) return;
    updateStatus(await backupDevice.restoreBackup(selected.uri, selected.token));
    candidate.current = null;
    setRestore(null);
    setIssue(null);
  };

  const cancel = async () => {
    const selected = candidate.current;
    candidate.current = null;
    setRestore(null);
    if (selected) await backupDevice?.cancelBackupFolder(selected.uri).catch(() => undefined);
  };

  const disconnect = async () => {
    if (!backupDevice) return;
    await pendingWrite.current;
    await backupDevice.disconnectBackup();
    updateStatus(disconnected);
    setIssue(null);
  };

  return { supported: backupDevice !== null, status, issue, restore, candidate, load, choose, sync, confirm, cancel, disconnect };
}
