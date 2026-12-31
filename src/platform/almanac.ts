// 图鉴 / 统计的本机持久化（v0.9）：独立键 starpact:almanac:v1（version:1 JSON），三端共用同一份 localStorage。
// 与对局存档（starpact:save:v3 及备份/旧键迁移）和设置（starpact:settings:v1）完全隔离：
// - load：解析 + 归一化（损坏 / 版本不支持 → 空；非法字段逐项回退），本身不回写、不清空；
// - save / clear：只触碰本键；写入或删除抛错（隐私模式、配额等）静默，不阻断游戏，由控制器保留内存态；
// - 不发起任何网络请求。
import { emptyAlmanac, normalizeAlmanac, type Almanac } from '../engine/almanac';

export const ALMANAC_KEY = 'starpact:almanac:v1';

export interface AlmanacBackend {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface AlmanacStorage {
  load(): Almanac;
  save(data: Almanac): void;
  clear(): void;
}

function defaultBackend(): AlmanacBackend {
  const ls = (globalThis as { localStorage?: AlmanacBackend }).localStorage;
  if (!ls) throw new Error('当前环境没有本地存储');
  return ls;
}

export function createAlmanacStorage(injected?: AlmanacBackend): AlmanacStorage {
  // 不在参数默认值里取 localStorage（没有时会在创建处抛错）；每次操作时再取，取不到由各操作的 try 兜住 → 空数据 / 静默
  const at = (): AlmanacBackend => injected ?? defaultBackend();
  return {
    load() {
      let text: string | null = null;
      try {
        text = at().getItem(ALMANAC_KEY);
      } catch {
        return emptyAlmanac();
      }
      if (text === null) return emptyAlmanac();
      try {
        return normalizeAlmanac(JSON.parse(text));
      } catch {
        return emptyAlmanac();
      }
    },
    save(data) {
      try {
        at().setItem(ALMANAC_KEY, JSON.stringify(normalizeAlmanac(data)));
      } catch {
        // 写失败静默：保留调用方内存态，游戏继续
      }
    },
    clear() {
      try {
        at().removeItem(ALMANAC_KEY);
      } catch {
        // 删除失败静默
      }
    },
  };
}
