// 更新缓存（starpact:update:v1）的读写与校验
import { describe, expect, it } from 'vitest';
import { UPDATE_CACHE_KEY, loadKnownUpdate, parseKnownUpdate, saveKnownUpdate } from '../../src/platform/updateCache';
import type { SettingsBackend } from '../../src/platform/settings';

const valid = {
  tag: 'v0.4.0',
  version: '0.4.0',
  notes: '- 更新',
  htmlUrl: 'https://github.com/kw12121212/starpact/releases/tag/v0.4.0',
  publishedAt: '2026-12-26T10:59:35Z',
  assets: [],
};

function memory(): SettingsBackend & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) };
}

describe('parseKnownUpdate', () => {
  it('合法内容原样读出；缺字段、非法版本、非本仓库发布页、非对象一律为 null', () => {
    expect(parseKnownUpdate(valid)).toEqual(valid);
    expect(parseKnownUpdate({ ...valid, tag: 'v4.0.0', publishedAt: 'not a date' })).toEqual({ ...valid, tag: 'v4.0.0', publishedAt: null });
    for (const bad of [
      null,
      'x',
      [],
      {},
      { ...valid, version: '0.4' },
      { ...valid, notes: 42 },
      { ...valid, htmlUrl: 'https://evil.example/x' },
      { ...valid, htmlUrl: 'http://github.com/kw12121212/starpact/releases/tag/v0.4.0' },
    ]) {
      expect(parseKnownUpdate(bad), JSON.stringify(bad)).toBeNull();
    }
 });

  it('资产列表：保留合法条目、丢弃非法地址与非法名字；没有资产按空数组', () => {
    const apk = {
      name: 'Starpact-0.4.0-android.apk',
      url: 'https://github.com/kw12121212/starpact/releases/download/v0.4.0/Starpact-0.4.0-android.apk',
    };
    const withAssets = {
      ...valid,
      assets: [apk, { name: 'evil.apk', url: 'https://evil.example/evil.apk' }, { name: 7, url: apk.url }, 'junk'],
    };
    expect(parseKnownUpdate(withAssets)).toEqual({ ...valid, assets: [apk] });
    expect(parseKnownUpdate({ ...valid, assets: 'x' })).toEqual({ ...valid, assets: [] });
    expect(parseKnownUpdate(valid)).toEqual(valid);
  });
});

describe('load / save', () => {
  it('没有存储、存储不可用或内容损坏时读出 null；保存 null 即清除', () => {
    expect(loadKnownUpdate(null)).toBeNull();
    const mem = memory();
    expect(loadKnownUpdate(mem)).toBeNull();
    saveKnownUpdate(mem, parseKnownUpdate(valid));
    expect(mem.map.get(UPDATE_CACHE_KEY)).toBe(JSON.stringify(valid));
    expect(loadKnownUpdate(mem)).toEqual(valid);
    saveKnownUpdate(mem, null);
    expect(loadKnownUpdate(mem)).toBeNull();
    mem.map.set(UPDATE_CACHE_KEY, '{broken');
    expect(loadKnownUpdate(mem)).toBeNull();
  });

  it('存储抛错时不抛出', () => {
    const throwing: SettingsBackend = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(() => loadKnownUpdate(throwing)).not.toThrow();
    expect(() => saveKnownUpdate(throwing, parseKnownUpdate(valid))).not.toThrow();
    expect(() => saveKnownUpdate(null, parseKnownUpdate(valid))).not.toThrow();
  });
});
