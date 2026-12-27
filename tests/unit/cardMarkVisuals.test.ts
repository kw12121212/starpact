// 9 类牌面标识的视觉身份与效果说明：图标 / 颜色 / 边框+底纹两两不同；两种语言的效果说明键集合一致且英文无中文。
import { describe, expect, it } from 'vitest';
import { ALL_MARKS, MARK_VISUALS } from '../../src/ui/cardMarkVisuals';
import { CARD_MARK_EFFECT } from '../../src/i18n/cardMarkEffects';
import { allCardMarkShorts } from '../../src/i18n/cardMarks';
import type { Locale } from '../../src/i18n/types';

const CJK = /[\u4e00-\u9fff]/;

describe('card mark visuals', () => {
  it('covers all 9 marks (6 enhancements + 3 editions) with a distinct glyph each', () => {
    expect(ALL_MARKS).toHaveLength(9);
    expect(new Set(ALL_MARKS.map((m) => MARK_VISUALS[m].glyph)).size).toBe(9);
  });

  it('every mark has a distinct colour and a distinct border + texture combination', () => {
    expect(new Set(ALL_MARKS.map((m) => MARK_VISUALS[m].color.toLowerCase())).size).toBe(9);
    const combos = ALL_MARKS.map((m) => `${MARK_VISUALS[m].border}+${MARK_VISUALS[m].texture}`);
    expect(new Set(combos).size).toBe(9);
    for (const m of ALL_MARKS) expect(MARK_VISUALS[m].color).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it('short marks stay pairwise distinct in each language (not the same abbreviation either)', () => {
    for (const locale of ['zh-CN', 'en'] as Locale[]) {
      const shorts = allCardMarkShorts(locale).map((x) => x.short);
      expect(shorts).toHaveLength(9);
      expect(new Set(shorts).size).toBe(9);
    }
  });
});

describe('card mark effects', () => {
  it('both languages describe every mark, with the same key sets, and English has no Chinese', () => {
    const zh = Object.keys(CARD_MARK_EFFECT['zh-CN']).sort();
    const en = Object.keys(CARD_MARK_EFFECT.en).sort();
    expect(zh).toEqual(en);
    expect(zh.sort()).toEqual([...ALL_MARKS].sort());
    for (const m of ALL_MARKS) {
      expect(CARD_MARK_EFFECT['zh-CN'][m].trim().length).toBeGreaterThan(4);
      expect(CARD_MARK_EFFECT.en[m].trim().length).toBeGreaterThan(4);
      expect(CJK.test(CARD_MARK_EFFECT.en[m]), m).toBe(false);
    }
  });
});
