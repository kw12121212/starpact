// v06 · 帮助「契符（星契卡）」节的数据：44 张全部列出、按稀有度 24/14/6（v0.7 起）、双语数据齐全、文案键集合与插值一致、
// 规则说明引用的数字（槽位、售价）与引擎 / 内容表一致——派生而非手抄。
import { describe, expect, it } from 'vitest';
import { JOKERS, sellPrice } from '../../src/content/jokers';
import { JOKER_SLOTS } from '../../src/content/constants';
import { jokerLimitFor } from '../../src/engine/vouchers';
import { contentText } from '../../src/i18n/content';
import { JOKER_TEXT_EN } from '../../src/i18n/content.en';
import { UI_ZH } from '../../src/i18n/uiTexts.zh-CN';
import { UI_EN } from '../../src/i18n/uiTexts.en';

const HELP_SIGIL_KEYS = Object.keys(UI_ZH).filter((k) => k.startsWith('helpSigils')) as (keyof typeof UI_ZH)[];
const placeholders = (s: string): string[] => (s.match(/\{[a-z]+\}/g) ?? []).sort();
const countBy = (r: string): number => JOKERS.filter((j) => j.rarity === r).length;

// [req:player-experience#v05-ux-polish-help-and-onboarding] [req:player-experience#v06-sigil-help-section]
describe('help · Pact Sigils section data', () => {
  it('lists all 44 Sigils grouped by rarity 24 / 14 / 6', () => {
    expect(JOKERS).toHaveLength(44);
    expect(countBy('common')).toBe(24);
    expect(countBy('uncommon')).toBe(14);
    expect(countBy('rare')).toBe(6);
    expect(new Set(JOKERS.map((j) => j.id)).size, 'ids unique').toBe(44);
  });

  it('every Sigil has a name and effect text in zh-CN and English', () => {
    for (const j of JOKERS) {
      const zh = contentText('zh-CN', 'joker', j.id);
      expect(zh.name, j.id).not.toBe('');
      expect(zh.desc, j.id).not.toBe('');
      const en = JOKER_TEXT_EN[j.id];
      expect(en, `English entry for ${j.id}`).toBeDefined();
      expect(en.name, j.id).not.toBe('');
      expect(en.desc, j.id).not.toBe('');
      expect(contentText('en', 'joker', j.id).name).toBe(en.name);
    }
  });

  it('help text keys exist in both languages with identical placeholders', () => {
    expect(HELP_SIGIL_KEYS.length).toBeGreaterThanOrEqual(10);
    for (const k of HELP_SIGIL_KEYS) {
      expect(UI_EN[k], k).toBeDefined();
      expect(placeholders(UI_EN[k]!), k).toEqual(placeholders(UI_ZH[k]));
    }
    expect(UI_ZH.helpSigilsTitle).toBe('契符（星契卡）');
    expect(UI_EN.helpSigilsTitle).toBe('Pact Sigils (Sigils)');
    expect(UI_ZH.helpSigilsAlias).toContain('同指');
    expect(UI_ZH.helpSigilsAlias).toContain('星契商店');
    expect(UI_EN.helpSigilsAlias).toContain('Starpact Shop');
    expect(UI_EN.helpSigilsAlias).toContain('Pact Sigils');
  });

  it('the slot and sell figures in the help text match the engine', () => {
    expect(JOKER_SLOTS).toBe(5);
    expect(jokerLimitFor({ vouchers: [] })).toBe(5);
    expect(jokerLimitFor({ vouchers: ['broad-pact'] })).toBe(6);
    expect(placeholders(UI_ZH.helpSigilsSlots)).toEqual(['{base}', '{broad}']);
    for (const j of JOKERS) {
      expect(sellPrice(j), j.id).toBe(Math.max(1, Math.floor(j.cost / 2)));
      expect(sellPrice(j), j.id).toBeGreaterThanOrEqual(1);
    }
    expect(UI_ZH.helpSigilsSell).toContain('最低 $1');
    expect(UI_EN.helpSigilsSell).toContain('at least $1');
  });
});
