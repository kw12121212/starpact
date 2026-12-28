// 9 类牌面标识的视觉身份与效果说明：图标 / 颜色 / 边框+底纹两两不同；两种语言的效果说明键集合一致且英文无中文。
import { describe, expect, it } from 'vitest';
import { GOLD_CARD_INCOME } from '../../src/engine/economy';
import { GLASS_SHATTER_DENOM } from '../../src/engine/cardMods';
import { ALL_MARKS, MARK_VISUALS } from '../../src/ui/cardMarkVisuals';
import { CARD_MARK_EFFECT } from '../../src/i18n/cardMarkEffects';
import { allCardMarkShorts } from '../../src/i18n/cardMarks';
import { UI_EN } from '../../src/i18n/uiTexts.en';
import { UI_ZH } from '../../src/i18n/uiTexts.zh-CN';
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

  it('describes the engine rules it claims to: gold income per card kept in hand, crystal break chance, no forbidden glossary word', () => {
    const zh = CARD_MARK_EFFECT['zh-CN'];
    const en = CARD_MARK_EFFECT.en;
    // 岁金：击破盲注时仍留在手中的每张 +$3（economy.GOLD_CARD_INCOME），不是 $1，且要写明「留在手中」
    expect(zh['gold-year']).toContain(`+$${GOLD_CARD_INCOME}`);
    expect(zh['gold-year']).toMatch(/留在手中/);
    expect(en['gold-year']).toContain(`+$${GOLD_CARD_INCOME}`);
    expect(en['gold-year']).toMatch(/in hand/i);
    expect(zh['gold-year']).not.toContain(`+$${GOLD_CARD_INCOME - 1}`);
    // 琉璃：参与计分后 1/4 碎裂（cardMods.GLASS_SHATTER_DENOM）
    expect(zh.glass).toContain(`1/${GLASS_SHATTER_DENOM}`);
    expect(en.glass).toContain(`1 in ${GLASS_SHATTER_DENOM}`);
    // 术语表：琉璃面向玩家的英文是 Crystal / Glazed，「Glass」严禁使用；帮助里的标识数量用术语表译名
    expect(/\bglass\b/i.test(en.glass)).toBe(false);
    expect(UI_EN.helpMarks).toMatch(/Enchantments/);
    expect(UI_EN.helpMarks).toMatch(/Star Marks/);
    expect(/\b(enhancements|editions)\b/i.test(UI_EN.helpMarks)).toBe(false);
    // 终局差额是分数不是星币：字典插值是 {key}，不能把分数写成 $
    for (const texts of [UI_ZH, UI_EN]) {
      expect(texts.defeatGap).not.toContain('$');
      expect(texts.defeatGap).toMatch(/\{score\}/);
      expect(texts.defeatGap).toMatch(/\{gap\}/);
    }
  });
});
