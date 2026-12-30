// v06 · 展示层软连字符：只给已知长英文单词注入 U+00AD，可逆；内容表里新出现的 ≥9 字母英文词必须补进映射（守卫）。
import { describe, expect, it } from 'vitest';
import { softHyphens, stripSoftHyphens } from '../../src/ui/displayText';
import { JOKERS } from '../../src/content/jokers';
import { CONSUMABLES } from '../../src/content/consumables';
import { CONSUMABLE_TEXT_EN, DECK_TEXT_EN, JOKER_TEXT_EN, STAKE_TEXT_EN } from '../../src/i18n/content.en';
import { UI_ZH } from '../../src/i18n/uiTexts.zh-CN';
import { UI_EN } from '../../src/i18n/uiTexts.en';

const SOFT = '\u00AD';

// [req:player-experience#v06-experience-fixes]
describe('display text · soft hyphens', () => {
  it('inserts U+00AD into the known long words only, and stripping restores the original', () => {
    expect(softHyphens('Stockpile')).toBe(`Stock${SOFT}pile`);
    expect(softHyphens('Twin Star')).toBe('Twin Star');
    expect(softHyphens('星屑')).toBe('星屑');
    for (const word of ['Inscription', 'Instrument', 'Afterglow', 'Stockpile', 'Resonance', 'Lingering', 'Returning']) {
      expect(softHyphens(word), word).toContain(SOFT);
      expect(stripSoftHyphens(softHyphens(word)), word).toBe(word);
    }
  });

  it('every English Sigil / Instrument name word of 9+ letters has a break point (guard for new content)', () => {
    const names = [
      ...JOKERS.map((j) => JOKER_TEXT_EN[j.id as keyof typeof JOKER_TEXT_EN].name),
      ...CONSUMABLES.map((c) => CONSUMABLE_TEXT_EN[c.id as keyof typeof CONSUMABLE_TEXT_EN].name),
      // v0.7：牌组 / 难度英文名同样要有断点（标题页选项按钮窄列）
      ...Object.values(DECK_TEXT_EN).map((d) => d.name),
      ...Object.values(STAKE_TEXT_EN).map((d) => d.name),
    ];
    const long = [...new Set(names.flatMap((n) => n.split(' ')))].filter((w) => /^[A-Za-z]{9,}$/.test(w));
    expect(long.length).toBeGreaterThan(0);
    for (const w of long) expect(softHyphens(w), `${w} 需要软连字符断点`).toContain(SOFT);
  });

  // [req:player-experience#v05-ux-polish-help-and-onboarding]
  it('the first-run guide step no longer points left in either language', () => {
    expect(UI_ZH.onboardingShort1).not.toContain('左边');
    expect(UI_EN.onboardingShort1).not.toMatch(/on the left/i);
    expect(UI_ZH.onboardingShort1).toContain('目标');
    expect(UI_EN.onboardingShort1).toContain('target');
  });
});
