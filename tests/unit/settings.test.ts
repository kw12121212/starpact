// 设置（starpact:settings:v1）：增量合并写入、逐字段校验、损坏回退、与对局存档相互独立
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  SETTINGS_KEY,
  loadSettings,
  parseSettings,
  patchSettings,
  type GameSettings,
  type SettingsBackend,
} from '../../src/platform/settings';
import { createStorage } from '../../src/platform/storage';
import { newRun } from '../../src/engine/run';

type Mem = SettingsBackend & {
  map: Map<string, string>;
  removeItem(key: string): void;
};

function memory(): Mem {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

const stored = (mem: Mem): unknown => JSON.parse(mem.map.get(SETTINGS_KEY) ?? 'null');

describe('parseSettings 逐字段校验', () => {
  it('缺省与非法输入得到默认值', () => {
    expect(parseSettings(undefined)).toEqual({ ...DEFAULT_SETTINGS });
    expect(parseSettings(null)).toEqual({ ...DEFAULT_SETTINGS });
    expect(parseSettings('text')).toEqual({ ...DEFAULT_SETTINGS });
    expect(parseSettings([1, 2])).toEqual({ ...DEFAULT_SETTINGS });
  });

  it('某个字段非法只回退该字段，不影响其它字段', () => {
    expect(parseSettings({ muted: 'yes', autoUpdateCheck: false, lastUpdateCheckAt: 123 })).toEqual({
      muted: false,
      autoUpdateCheck: false,
      lastUpdateCheckAt: 123,
      locale: null,
      handSort: 'rank', scoreSpeed: 1, reducedMotion: 'system', bgmOn: true, bgmVolume: 0.6, sfxOn: true, sfxVolume: 0.8, onboardingSeen: false,
    });
    expect(parseSettings({ muted: true, autoUpdateCheck: 0 })).toEqual({
      muted: true,
      autoUpdateCheck: true,
      lastUpdateCheckAt: null,
      locale: null,
      handSort: 'rank', scoreSpeed: 1, reducedMotion: 'system', bgmOn: true, bgmVolume: 0.6, sfxOn: true, sfxVolume: 0.8, onboardingSeen: false,
    });
  });

  it('语言：只接受 zh-CN 与 en；缺失、损坏或未知值一律视为未选择（null），不影响其它字段', () => {
    expect(parseSettings({ locale: 'en' })).toEqual({ ...DEFAULT_SETTINGS, locale: 'en' });
    expect(parseSettings({ locale: 'zh-CN', muted: true })).toEqual({ ...DEFAULT_SETTINGS, locale: 'zh-CN', muted: true });
    for (const bad of ['zh', 'en-US', 'fr', '', 1, null, {}]) {
      expect(parseSettings({ locale: bad, autoUpdateCheck: false })).toEqual({ ...DEFAULT_SETTINGS, locale: null, autoUpdateCheck: false });
    }
  });

  it('上次检查时间：负数、非有限数、非数字一律视为从未检查；小数向下取整', () => {
    for (const bad of [-1, Number.NaN, Number.POSITIVE_INFINITY, '123', null]) {
      expect(parseSettings({ lastUpdateCheckAt: bad }).lastUpdateCheckAt).toBeNull();
    }
    expect(parseSettings({ lastUpdateCheckAt: 99.9 }).lastUpdateCheckAt).toBe(99);
    expect(parseSettings({ lastUpdateCheckAt: 0 }).lastUpdateCheckAt).toBe(0);
  });
});

describe('loadSettings', () => {
  it('没有存储或存储为空/损坏时回退默认，不抛错', () => {
    expect(loadSettings(null)).toEqual({ ...DEFAULT_SETTINGS });
    const mem = memory();
    expect(loadSettings(mem)).toEqual({ ...DEFAULT_SETTINGS });
    for (const bad of ['{broken', 'null', '[]', '"x"', '42']) {
      mem.map.set(SETTINGS_KEY, bad);
      expect(loadSettings(mem)).toEqual({ ...DEFAULT_SETTINGS });
    }
  });

  it('存储不可读（getItem 抛错）时回退默认', () => {
    const throwing: SettingsBackend = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => undefined,
    };
    expect(loadSettings(throwing)).toEqual({ ...DEFAULT_SETTINGS });
  });

  it('读出已保存的全部字段', () => {
    const mem = memory();
    mem.map.set(SETTINGS_KEY, JSON.stringify({ muted: true, autoUpdateCheck: false, lastUpdateCheckAt: 500, locale: 'en' }));
    expect(loadSettings(mem)).toEqual({ muted: true, autoUpdateCheck: false, lastUpdateCheckAt: 500, locale: 'en', handSort: 'rank', scoreSpeed: 1, reducedMotion: 'system', bgmOn: true, bgmVolume: 0.6, sfxOn: true, sfxVolume: 0.8, onboardingSeen: false });
  });
});

describe('patchSettings 增量合并写入', () => {
  it('只覆盖本次给出的字段，保留其它已知字段与未知字段', () => {
    const mem = memory();
    mem.map.set(
      SETTINGS_KEY,
      JSON.stringify({ muted: true, autoUpdateCheck: false, lastUpdateCheckAt: 123, futureField: 'keep', nested: { a: 1 } }),
    );
    const next = patchSettings({ muted: false }, mem);
    expect(stored(mem)).toEqual({ muted: false, autoUpdateCheck: false, lastUpdateCheckAt: 123, futureField: 'keep', nested: { a: 1 } });
    expect(next).toEqual({ muted: false, autoUpdateCheck: false, lastUpdateCheckAt: 123, locale: null, handSort: 'rank', scoreSpeed: 1, reducedMotion: 'system', bgmOn: true, bgmVolume: 0.6, sfxOn: true, sfxVolume: 0.8, onboardingSeen: false });
  });

  it('切换语言只写 locale，保留静音、自动检查与未知字段', () => {
    const mem = memory();
    mem.map.set(
      SETTINGS_KEY,
      JSON.stringify({ muted: true, autoUpdateCheck: false, lastUpdateCheckAt: 123, futureField: 'keep' }),
    );
    const next = patchSettings({ locale: 'en' }, mem);
    expect(stored(mem)).toEqual({ muted: true, autoUpdateCheck: false, lastUpdateCheckAt: 123, futureField: 'keep', locale: 'en' });
    expect(next).toEqual({ muted: true, autoUpdateCheck: false, lastUpdateCheckAt: 123, locale: 'en', handSort: 'rank', scoreSpeed: 1, reducedMotion: 'system', bgmOn: true, bgmVolume: 0.6, sfxOn: true, sfxVolume: 0.8, onboardingSeen: false });
  });

  it('从空存储开始：只写给出的字段（与旧版只含 muted 的写法逐字一致）', () => {
    const mem = memory();
    patchSettings({ muted: true }, mem);
    expect(mem.map.get(SETTINGS_KEY)).toBe(JSON.stringify({ muted: true }));
    patchSettings({ autoUpdateCheck: false }, mem);
    expect(stored(mem)).toEqual({ muted: true, autoUpdateCheck: false });
  });

  it('存储损坏时以空对象为基础重写，不再保留损坏内容', () => {
    const mem = memory();
    mem.map.set(SETTINGS_KEY, '{broken');
    expect(patchSettings({ autoUpdateCheck: false }, mem)).toEqual({
      muted: false,
      autoUpdateCheck: false,
      lastUpdateCheckAt: null,
      locale: null,
      handSort: 'rank', scoreSpeed: 1, reducedMotion: 'system', bgmOn: true, bgmVolume: 0.6, sfxOn: true, sfxVolume: 0.8, onboardingSeen: false,
    });
    expect(stored(mem)).toEqual({ autoUpdateCheck: false });
  });

  it('没有存储或写入抛错时不抛出，并返回按现有设置合并的结果', () => {
    const current: GameSettings = { muted: true, autoUpdateCheck: true, lastUpdateCheckAt: 7, locale: null, handSort: 'rank', scoreSpeed: 1, reducedMotion: 'system', bgmOn: true, bgmVolume: 0.6, sfxOn: true, sfxVolume: 0.8, onboardingSeen: false };
    expect(patchSettings({ autoUpdateCheck: false }, null, current)).toEqual({
      muted: true,
      autoUpdateCheck: false,
      lastUpdateCheckAt: 7,
      locale: null,
      handSort: 'rank', scoreSpeed: 1, reducedMotion: 'system', bgmOn: true, bgmVolume: 0.6, sfxOn: true, sfxVolume: 0.8, onboardingSeen: false,
    });
    const throwing: SettingsBackend = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(patchSettings({ lastUpdateCheckAt: 9 }, throwing, current)).toEqual({
      muted: true,
      autoUpdateCheck: true,
      lastUpdateCheckAt: 9,
      locale: null,
      handSort: 'rank', scoreSpeed: 1, reducedMotion: 'system', bgmOn: true, bgmVolume: 0.6, sfxOn: true, sfxVolume: 0.8, onboardingSeen: false,
    });
  });

  it('读取抛错的存储也能写入', () => {
    let written: string | null = null;
    const mem: SettingsBackend = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: (_k, v) => {
        written = v;
      },
    };
    patchSettings({ muted: true }, mem);
    expect(written).toBe(JSON.stringify({ muted: true }));
  });
});

describe('设置与对局存档相互独立', () => {
  it('保存、读取、清空对局存档都不触碰设置键；写设置不触碰存档键', () => {
    const mem = memory();
    const storage = createStorage(mem);
    patchSettings({ muted: true, autoUpdateCheck: false }, mem);
    const settingsRaw = mem.map.get(SETTINGS_KEY);
    storage.save(newRun('SETTINGS-INDEPENDENT'));
    storage.load();
    expect(mem.map.get(SETTINGS_KEY)).toBe(settingsRaw);
    const keysBefore = [...mem.map.keys()].sort();
    patchSettings({ lastUpdateCheckAt: 1 }, mem);
    expect([...mem.map.keys()].sort()).toEqual(keysBefore);
    storage.clear();
    expect(mem.map.get(SETTINGS_KEY)).toBe(JSON.stringify({ muted: true, autoUpdateCheck: false, lastUpdateCheckAt: 1 }));
  });
});
