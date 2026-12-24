// localStorage 适配：主槽 + 备份槽，同步写入；三端共用。
import type { RunState } from '../engine/types';
import { parseSave, serializeSave, toEnvelope, type ValidationResult } from '../engine/save';
import { decodeSaveCode, encodeSaveCode } from './saveCode';

export const SAVE_KEY = 'starpact:save:v1';
export const BACKUP_KEY = 'starpact:save:v1:backup';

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

export interface SaveStorage {
  save(run: RunState): void;
  load(): LoadResult;
  clear(): void;
  exportCode(run: RunState): string;
  importCode(text: string): ValidationResult<RunState>;
}

function defaultBackend(): StorageLike {
  const ls = (globalThis as { localStorage?: StorageLike }).localStorage;
  if (!ls) throw new Error('当前环境没有本地存储');
  return ls;
}

export function createStorage(backend: StorageLike = defaultBackend()): SaveStorage {
  /** 先把当前有效主档写入备份，再写主档 */
  function write(text: string): void {
    const current = backend.getItem(SAVE_KEY);
    if (current !== null && parseSave(current).ok) backend.setItem(BACKUP_KEY, current);
    backend.setItem(SAVE_KEY, text);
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
      if (main !== null || backup !== null) {
        // 不静默清空：保留损坏文件，直到玩家开始新局或导入
        return { status: 'corrupt', run: null, message: '存档损坏：请开始新游戏或导入有效存档码' };
      }
      return { status: 'none', run: null, message: null };
    },
    clear() {
      backend.removeItem(SAVE_KEY);
      backend.removeItem(BACKUP_KEY);
    },
    exportCode(run) {
      return encodeSaveCode(toEnvelope(run));
    },
    importCode(text) {
      const decoded = decodeSaveCode(text);
      if (!decoded.ok) return { ok: false, reason: decoded.reason };
      write(JSON.stringify(decoded.envelope));
      return { ok: true, value: decoded.envelope.run };
    },
  };
}
