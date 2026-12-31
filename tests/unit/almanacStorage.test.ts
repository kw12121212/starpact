// 图鉴 / 统计本地存储 [req:platform-and-save#v09-almanac-local-persistence]：
// 只读写 starpact:almanac:v1；读取逐字段校验、不回写；写/删抛错静默；重置只清本键。
import { describe, expect, it } from 'vitest';
import type { RunState } from '../../src/engine/types';
import { newRun } from '../../src/engine/run';
import { ALMANAC_KEY, createAlmanacStorage, type AlmanacBackend } from '../../src/platform/almanac';
import { emptyAlmanac, recordDefeat, recordSeen, recordSettlement, recordVictory, type Almanac } from '../../src/engine/almanac';
import { SAVE_KEY, BACKUP_KEY } from '../../src/platform/storage';
import { SETTINGS_KEY } from '../../src/platform/settings';

const OTHER_KEYS = [SAVE_KEY, BACKUP_KEY, 'starpact:save:v2', SETTINGS_KEY, 'starpact:update:v1'] as const;

function memory(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  const backend: AlmanacBackend & { map: Map<string, string> } = {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
  return backend;
}

function fakeRun(seed: string, deckId: 'base' | 'loop', stakeId: 'standard' | 'headwind', ante: number, blindsBeaten: number, bestHandScore: number): RunState {
  return { ...newRun(seed), seed, deckId, stakeId, ante, stats: { handsPlayed: blindsBeaten * 4, blindsBeaten, bestHandScore } };
}

const preset = (): Almanac => {
  let a = recordSeen(emptyAlmanac(), 'joker', ['zenith']);
  a = recordSettlement(a, ['zenith', 'stardust']);
  a = recordVictory(a, fakeRun('p', 'base', 'standard', 8, 24, 1));
  a = recordDefeat(a, fakeRun('q', 'loop', 'headwind', 3, 6, 2));
  return a;
};

describe('键与隔离', () => {
  it('键名固定为 starpact:almanac:v1；save 只写该键，其它键（存档主/备、旧键、设置、更新缓存）原样', () => {
    const init = Object.fromEntries(OTHER_KEYS.map((k, i) => [k, `orig-${i}`]));
    const backend = memory(init);
    const store = createAlmanacStorage(backend);
    store.save(preset());
    expect([...backend.map.keys()].sort()).toEqual([ALMANAC_KEY, ...OTHER_KEYS].sort());
    expect(ALMANAC_KEY).toBe('starpact:almanac:v1');
    for (const k of OTHER_KEYS) expect(backend.map.get(k)).toBe(init[k]);
    const parsed = JSON.parse(backend.map.get(ALMANAC_KEY)!) as Almanac;
    expect(parsed.version).toBe(1);
    expect(parsed.wins).toBe(1);
  });

  it('load 不回写、不清空：读取前后 backend 的键与值完全一致', () => {
    const backend = memory({ [ALMANAC_KEY]: JSON.stringify(preset()), [SAVE_KEY]: 'save!' });
    const before = new Map(backend.map);
    const a = createAlmanacStorage(backend).load();
    expect(a.wins).toBe(1);
    expect(backend.map).toEqual(before);
  });

  it('clear 只删 starpact:almanac:v1，其它键不变；之后再 load 为空', () => {
    const init = Object.fromEntries(OTHER_KEYS.map((k, i) => [k, `keep-${i}`]));
    const backend = memory({ ...init, [ALMANAC_KEY]: JSON.stringify(preset()) });
    createAlmanacStorage(backend).clear();
    expect(backend.map.has(ALMANAC_KEY)).toBe(false);
    for (const k of OTHER_KEYS) expect(backend.map.get(k)).toBe(init[k]);
    expect(createAlmanacStorage(backend).load()).toEqual(emptyAlmanac());
  });
});

describe('读取降级 [req:platform-and-save#v09-almanac-local-persistence]', () => {
  it('无键 → 空数据；损坏 JSON → 空数据且不抛错、不删键', () => {
    const backend = memory({ [ALMANAC_KEY]: '{not json' });
    const store = createAlmanacStorage(backend);
    expect(store.load()).toEqual(emptyAlmanac());
    expect(backend.map.get(ALMANAC_KEY)).toBe('{not json');
    expect(createAlmanacStorage(memory()).load()).toEqual(emptyAlmanac());
  });

  it('版本不支持 → 空；未知 id 过滤、重复去重、负数 / 越界 / 超 5 条按字段回退；合法字段保留', () => {
    const raw = {
      version: 1,
      seen: { joker: ['zenith', 'zenith', 'ghost'], boss: ['grapple'] },
      wins: 2,
      highestAnte: 99,
      highestEndless: 4,
      jokerSettlements: { zenith: 3, bogus: 1, stardust: -2 },
      recentRuns: Array.from({ length: 8 }, (_, i) => ({ seed: `s${i}`, deckId: 'base', stakeId: 'standard', won: false, ante: 1, blindsBeaten: 0, bestHandScore: 0 })),
    };
    const a = createAlmanacStorage(memory({ [ALMANAC_KEY]: JSON.stringify(raw) })).load();
    expect(a.seen.joker).toEqual(['zenith']);
    expect(a.seen.boss).toEqual(['grapple']);
    expect([a.wins, a.highestAnte, a.highestEndless]).toEqual([2, 0, 4]);
    expect(a.jokerSettlements).toEqual({ zenith: 3 });
    expect(a.recentRuns).toHaveLength(5);
    expect(createAlmanacStorage(memory({ [ALMANAC_KEY]: JSON.stringify({ ...raw, version: 2 }) })).load()).toEqual(emptyAlmanac());
  });

  it('getItem 抛错或不可用 → 空数据，不抛错；随后记录仍可保存在内存并由 save 写出', () => {
    let broken = true;
    const backend = memory();
    const flaky: AlmanacBackend = {
      getItem: (k) => {
        if (broken) throw new Error('SecurityError');
        return backend.getItem(k);
      },
      setItem: (k, v) => backend.setItem(k, v),
      removeItem: (k) => backend.removeItem(k),
    };
    const store = createAlmanacStorage(flaky);
    expect(store.load()).toEqual(emptyAlmanac());
    broken = false;
    store.save(recordSeen(emptyAlmanac(), 'deck', ['loop']));
    expect(createAlmanacStorage(backend).load().seen.deck).toEqual(['loop']);
  });
});

describe('写入失败与重置', () => {
  it('未提供 localStorage：默认 backend 不抛错，load 为空、save / clear 静默（图鉴键降级，不阻断游戏）[req:platform-and-save#v09-almanac-local-persistence]', () => {
    const g = globalThis as { localStorage?: unknown };
    const saved = g.localStorage;
    try {
      delete g.localStorage;
      let store: ReturnType<typeof createAlmanacStorage> | null = null;
      expect(() => {
        store = createAlmanacStorage();
      }).not.toThrow();
      expect(store!.load()).toEqual(emptyAlmanac());
      expect(() => store!.save(preset())).not.toThrow();
      expect(() => store!.clear()).not.toThrow();
      expect(store!.load()).toEqual(emptyAlmanac());
    } finally {
      g.localStorage = saved;
    }
  });

  it('setItem / removeItem 抛错：save / clear 不抛错、不阻断，其它键不受影响', () => {
    const backend = memory({ [SAVE_KEY]: 'keep' });
    const failing: AlmanacBackend = {
      getItem: backend.getItem,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    };
    const store = createAlmanacStorage(failing);
    expect(() => store.save(preset())).not.toThrow();
    expect(() => store.clear()).not.toThrow();
    expect(backend.map.get(SAVE_KEY)).toBe('keep');
    expect(backend.map.has(ALMANAC_KEY)).toBe(false);
  });

  it('正常写入后「刷新」（新建 storage）保留已见与统计；重置后刷新仍为空 [req:platform-and-save#v09-almanac-local-persistence]', () => {
    const backend = memory({ [SAVE_KEY]: 'save', [SETTINGS_KEY]: 'settings' });
    createAlmanacStorage(backend).save(preset());
    const reloaded = createAlmanacStorage(backend).load();
    expect(reloaded.seen.joker).toEqual(['zenith']);
    expect(reloaded.wins).toBe(1);
    expect(reloaded.recentRuns.map((r) => r.seed)).toEqual(['q', 'p']);
    createAlmanacStorage(backend).clear();
    expect(createAlmanacStorage(backend).load()).toEqual(emptyAlmanac());
    expect(backend.map.get(SAVE_KEY)).toBe('save');
    expect(backend.map.get(SETTINGS_KEY)).toBe('settings');
  });
});
