// 牌面角标短标识：6 种附魔 + 3 种星印在每种语言下各自两两不同（替代旧实现「取名称首字」，英文里 F 曾同时代表流彩 / 霜印 / 焰印）
import { describe, expect, it } from 'vitest';
import { EDITIONS, ENHANCEMENTS } from '../../src/engine/cardMods';
import { EDITION_SHORT, ENHANCEMENT_SHORT, allCardMarkShorts, cardMarkShort, isEdition } from '../../src/i18n/cardMarks';
import { LOCALES } from '../../src/i18n/types';

describe('card mark short labels', () => {
  it('覆盖全部 6 种附魔与 3 种星印', () => {
    expect(Object.keys(ENHANCEMENT_SHORT['zh-CN']).sort()).toEqual([...ENHANCEMENTS].sort());
    expect(Object.keys(EDITION_SHORT['zh-CN']).sort()).toEqual([...EDITIONS].sort());
    expect(Object.keys(ENHANCEMENT_SHORT.en).sort()).toEqual([...ENHANCEMENTS].sort());
    expect(Object.keys(EDITION_SHORT.en).sort()).toEqual([...EDITIONS].sort());
  });

  it.each(LOCALES)('%s：9 类短标识两两不同、非空且不含空白', (locale) => {
    const all = allCardMarkShorts(locale);
    expect(all).toHaveLength(9);
    const shorts = all.map((x) => x.short);
    expect(new Set(shorts).size).toBe(9);
    for (const short of shorts) {
      expect(short.trim()).toBe(short);
      expect(short.length).toBeGreaterThan(0);
      expect(short.length).toBeLessThanOrEqual(2);
    }
  });

  it('cardMarkShort 按语言取词，isEdition 区分两类', () => {
    expect(cardMarkShort('en', 'flow-tint')).not.toBe(cardMarkShort('en', 'frost-mark'));
    expect(cardMarkShort('en', 'flow-tint')).not.toBe(cardMarkShort('en', 'flame-mark'));
    expect(isEdition('frost-mark')).toBe(true);
    expect(isEdition('ember-core')).toBe(false);
    expect(cardMarkShort('zh-CN', 'ember-core')).toBe(ENHANCEMENT_SHORT['zh-CN']['ember-core']);
    expect(cardMarkShort('en', 'rainbow-mark')).toBe(EDITION_SHORT.en['rainbow-mark']);
  });
});
