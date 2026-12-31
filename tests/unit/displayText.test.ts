// v06 · 展示层软连字符：只给已知长英文单词注入 U+00AD，可逆；内容表里新出现的 ≥9 字母英文词必须补进映射（守卫）。
import { describe, expect, it } from 'vitest';
import { softHyphens, stripSoftHyphens } from '../../src/ui/displayText';
import { JOKERS } from '../../src/content/jokers';
import { CONSUMABLES } from '../../src/content/consumables';
import { BOSS_TEXT_EN, CONSUMABLE_TEXT_EN, DECK_TEXT_EN, JOKER_TEXT_EN, STAKE_TEXT_EN } from '../../src/i18n/content.en';
import { BOSSES } from '../../src/content/bosses';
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

  // fix-v07-release-checks：390 宽下「Star Condense」被裁——两词各 <9 字母但并排放不下；守卫扩到 ≥8 字母且覆盖全部内容英文名
  it('v0.7 new English names: every word of 8+ letters has a break point (Condense / Engrave / Shackle / Eclipse / Headstart ...)', () => {
    for (const w of ['Condense', 'Engrave', 'Shackle', 'Eclipse', 'Headstart', 'Headwind', 'Standard', 'Inscription', 'Afterglow', 'Stockpile', 'Resonance']) {
      expect(softHyphens(w), w).toContain(SOFT);
      expect(stripSoftHyphens(softHyphens(w)), w).toBe(w);
    }
  });

  // v0.9 内容扩充（change v09-content-expansion）：16 契符 / 4 星蚀 / 8 星仪的新英文名里 ≥8 字母的词
  it('v0.9 new English names: every word of 8+ letters has a break point (Afternote / Lampkeeper / Reflection / Celestial / Starcrown / Nightfall / Flamehue / Offering)', () => {
    for (const w of ['Afternote', 'Lampkeeper', 'Reflection', 'Celestial', 'Starcrown', 'Nightfall', 'Flamehue', 'Offering']) {
      expect(softHyphens(w), w).toContain(SOFT);
      expect(stripSoftHyphens(softHyphens(w)), w).toBe(w);
    }
    for (const name of ['Twin Reflection', 'Celestial Pivot', 'Star Offering', 'Abiding Light']) {
      expect(stripSoftHyphens(softHyphens(name)), name).toBe(name);
    }
  });

  it('every English Sigil / Instrument / Eclipse / Deck / Stake name word of 8+ letters has a break point (guard for new content)', () => {
    const names = [
      ...JOKERS.map((j) => JOKER_TEXT_EN[j.id as keyof typeof JOKER_TEXT_EN].name),
      ...CONSUMABLES.map((c) => CONSUMABLE_TEXT_EN[c.id as keyof typeof CONSUMABLE_TEXT_EN].name),
      ...BOSSES.map((b) => BOSS_TEXT_EN[b.id as keyof typeof BOSS_TEXT_EN].name),
      ...Object.values(DECK_TEXT_EN).map((d) => d.name),
      ...Object.values(STAKE_TEXT_EN).map((d) => d.name),
    ];
    const long = [...new Set(names.flatMap((n) => n.split(' ')))].filter((w) => /^[A-Za-z]{8,}$/.test(w));
    expect(long).toContain('Condense');
    for (const w of long) expect(softHyphens(w), `${w} 需要软连字符断点`).toContain(SOFT);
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
