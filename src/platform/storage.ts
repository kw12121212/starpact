// localStorage 适配：主槽 + 备份槽，同步写入；三端共用。
// v0.3 起使用 v3 键；读取按 v3 主档 → v3 备份 → v2 主档 → v2 备份 → v1 主档 → v1 备份取首个有效存档，
// v1/v2 旧档迁移为 v3 后写回 v3 主/备并移除旧键。
import type { RunState } from '../engine/types';
import { parseSave, readLegacySave, serializeSave, toEnvelope } from '../engine/save';
import { decodeSaveCode, encodeSaveCode } from './saveCode';
import { msg, type Message } from '../i18n/messageCore';

export const SAVE_KEY = 'starpact:save:v3';
export const BACKUP_KEY = 'starpact:save:v3:backup';
/** v0.2 的旧键：只读用于迁移，任何 v3 写入/导入/清空都移除它们 */
export const LEGACY_V2_SAVE_KEY = 'starpact:save:v2';
export const LEGACY_V2_BACKUP_KEY = 'starpact:save:v2:backup';
/** v0.1.0 的旧键：同上 */
export const LEGACY_SAVE_KEY = 'starpact:save:v1';
export const LEGACY_BACKUP_KEY = 'starpact:save:v1:backup';

/** 全部旧键（v2 与 v1 的主备），写入/导入/清空时一并移除 */
export const LEGACY_KEYS: readonly string[] = [LEGACY_V2_SAVE_KEY, LEGACY_V2_BACKUP_KEY, LEGACY_SAVE_KEY, LEGACY_BACKUP_KEY];

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type LoadStatus = 'none' | 'ok' | 'backup' | 'corrupt';

export interface LoadResult {
  status: LoadStatus;
  run: RunState | null;
  /** 读档提示（结构化，界面按语言渲染）：回退备份 / 迁移 / 损坏 */
  message: Message | null;
}

export type ImportResult = { ok: true; value: RunState; migrated: boolean } | { ok: false; reason: Message };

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
    for (const key of LEGACY_KEYS) backend.removeItem(key);
  }

  /** 先把当前有效主档写入备份，再写主档；旧键不再需要 */
  function write(text: string): void {
    const current = backend.getItem(SAVE_KEY);
    if (current !== null && parseSave(current).ok) backend.setItem(BACKUP_KEY, current);
    backend.setItem(SAVE_KEY, text);
    removeLegacy();
  }

  /** 迁移成功：v3 主档与备份都写迁移结果，并移除 v1/v2 键 */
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
        return { status: 'backup', run: backupRes.value.run, message: msg('load.backup') };
      }
      // 旧代按 v2 主 → v2 备 → v1 主 → v1 备 的顺序尝试迁移
      const legacySlots: [key: string, fromBackup: boolean][] = [
        [LEGACY_V2_SAVE_KEY, false],
        [LEGACY_V2_BACKUP_KEY, true],
        [LEGACY_SAVE_KEY, false],
        [LEGACY_BACKUP_KEY, true],
      ];
      let anyPresent = main !== null || backup !== null;
      for (const [key, fromBackup] of legacySlots) {
        const text = backend.getItem(key);
        if (text === null) continue;
        anyPresent = true;
        const res = readLegacySave(text);
        if (res.ok) {
          adopt(JSON.stringify(res.envelope));
          if (fromBackup) {
            return { status: 'backup', run: res.envelope.run, message: msg('load.backup-migrated') };
          }
          return { status: 'ok', run: res.envelope.run, message: msg('load.migrated') };
        }
      }
      if (anyPresent) {
        // 不静默清空：保留损坏文件（含旧键），直到玩家开始新局或导入
        return { status: 'corrupt', run: null, message: msg('load.corrupt') };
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
