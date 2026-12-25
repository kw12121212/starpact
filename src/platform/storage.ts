// localStorage 适配：主槽 + 备份槽，同步写入；三端共用。
// v0.2 起使用 v2 键；读取按 v2 主档 → v2 备份 → v1 主档 → v1 备份取首个有效存档，
// v1 旧档迁移为 v2 后写回 v2 主/备并移除 v1 键。
import type { RunState } from '../engine/types';
import { parseSave, readLegacySave, serializeSave, toEnvelope } from '../engine/save';
import { decodeSaveCode, encodeSaveCode } from './saveCode';

export const SAVE_KEY = 'starpact:save:v2';
export const BACKUP_KEY = 'starpact:save:v2:backup';
/** v0.1.0 的旧键：只读用于迁移，任何 v2 写入/导入/清空都移除它们 */
export const LEGACY_SAVE_KEY = 'starpact:save:v1';
export const LEGACY_BACKUP_KEY = 'starpact:save:v1:backup';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type LoadStatus = 'none' | 'ok' | 'backup' | 'corrupt';

export interface LoadResult {
  status: LoadStatus;
  run: RunState | null;
  message: string | null;
}

export type ImportResult = { ok: true; value: RunState; migrated: boolean } | { ok: false; reason: string };

export interface SaveStorage {
  save(run: RunState): void;
  load(): LoadResult;
  clear(): void;
  exportCode(run: RunState): string;
  importCode(text: string): ImportResult;
}

function defaultBackend(): StorageLike {
  const ls = (globalThis as { localStorage?: StorageLike }).localStorage;
  if (!ls) throw new Error('当前环境没有本地存储');
  return ls;
}

export function createStorage(backend: StorageLike = defaultBackend()): SaveStorage {
  function removeLegacy(): void {
    backend.removeItem(LEGACY_SAVE_KEY);
    backend.removeItem(LEGACY_BACKUP_KEY);
  }

  /** 先把当前有效主档写入备份，再写主档；旧键不再需要 */
  function write(text: string): void {
    const current = backend.getItem(SAVE_KEY);
    if (current !== null && parseSave(current).ok) backend.setItem(BACKUP_KEY, current);
    backend.setItem(SAVE_KEY, text);
    removeLegacy();
  }

  /** 迁移成功：v2 主档与备份都写迁移结果，并移除 v1 键 */
  function adopt(text: string): void {
    backend.setItem(SAVE_KEY, text);
    backend.setItem(BACKUP_KEY, text);
    removeLegacy();
  }

  return {
    save(run) {
      write(serializeSave(run));
    },
    load() {
      const main = backend.getItem(SAVE_KEY);
      const backup = backend.getItem(BACKUP_KEY);
      const mainRes = main === null ? null : parseSave(main);
      if (mainRes?.ok) return { status: 'ok', run: mainRes.value.run, message: null };
      const backupRes = backup === null ? null : parseSave(backup);
      if (backupRes?.ok) {
        return { status: 'backup', run: backupRes.value.run, message: '主存档损坏，已回退到最近一次有效备份' };
      }
      const legacy = backend.getItem(LEGACY_SAVE_KEY);
      const legacyRes = legacy === null ? null : readLegacySave(legacy);
      if (legacyRes?.ok) {
        adopt(JSON.stringify(legacyRes.envelope));
        return { status: 'ok', run: legacyRes.envelope.run, message: '旧版存档已迁移为新版存档' };
      }
      const legacyBackup = backend.getItem(LEGACY_BACKUP_KEY);
      const legacyBackupRes = legacyBackup === null ? null : readLegacySave(legacyBackup);
      if (legacyBackupRes?.ok) {
        adopt(JSON.stringify(legacyBackupRes.envelope));
        return { status: 'backup', run: legacyBackupRes.envelope.run, message: '主存档损坏，已回退到旧版备份并迁移为新版存档' };
      }
      if (main !== null || backup !== null || legacy !== null || legacyBackup !== null) {
        // 不静默清空：保留损坏文件（含旧键），直到玩家开始新局或导入
        return { status: 'corrupt', run: null, message: '存档损坏：请开始新游戏或导入有效存档码' };
      }
      return { status: 'none', run: null, message: null };
    },
    clear() {
      backend.removeItem(SAVE_KEY);
      backend.removeItem(BACKUP_KEY);
      removeLegacy();
    },
    exportCode(run) {
      return encodeSaveCode(toEnvelope(run));
    },
    importCode(text) {
      const decoded = decodeSaveCode(text);
      if (!decoded.ok) return { ok: false, reason: decoded.reason };
      write(JSON.stringify(decoded.envelope));
      return { ok: true, value: decoded.envelope.run, migrated: decoded.migrated };
    },
  };
}
