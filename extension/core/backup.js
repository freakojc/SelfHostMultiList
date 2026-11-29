// A backup of everything: the list, the tabs and the settings of the panel.
//
// A backup is a different file from an export. An export holds the list only, and importing it adds to
// the current list; a backup can also replace the list, and it brings the colours, the columns, the
// widths, the language and the connection mode back.

import { readSettings, fromFile, toFile } from './vault.js';

export const BACKUP_APP = 'selfhost-multilist-backup';
export const BACKUP_VERSION = 1;

export function createBackup(list, settings, now = new Date()) {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    saved: now.toISOString(),
    list: toFile(list),
    settings: { ...settings },
  };
}

export function readBackup(text) {
  const data = (() => {
    try {
      return JSON.parse(text);
    } catch {
      return undefined;
    }
  })();
  if (data === undefined) return { error: 'notJson' };
  if (!data || data.app !== BACKUP_APP) return { error: 'notBackup' };
  if (data.version !== BACKUP_VERSION) return { error: 'version', version: String(data.version) };
  const list = fromFile(JSON.stringify({ app: 'selfhost-multilist', version: 1, tabs: data.list?.tabs ?? [] }));
  if (list.error) return list;
  const settings = readSettings(data.settings);
  return { list: list.tabs, settings };
}

export const backupName = (date = new Date()) => {
  const pad = (value) => String(value).padStart(2, '0');
  return `selfhostmultilist-backup-${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}.json`;
};
