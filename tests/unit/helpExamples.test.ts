// [req:player-experience#v07-help-worked-examples]
// 帮助 worked examples：数据驱动，数字由引擎真实函数复算；数量下限（契符≥2、计分顺序≥1、星蚀≥2、星仪≥2、v0.7 机制≥3）；
// 双语键完整；位于既有 sigils / basics 分区，不新增分区。
import { describe, expect, it } from 'vitest';
import { HELP_EXAMPLES, type HelpExample } from '../../src/ui/helpExamples';
import { scoreHand } from '../../src/engine/scoring';
import { initialHandLevels } from '../../src/content/hands';
import { cards } from '../../tests/unit/helpers';
import { discardsPerRoundFor, handsPerRoundFor, targetScore } from '../../src/engine/bosses';
import { newRun } from '../../src/engine/run';
import { UI_TEXTS } from '../../src/i18n/uiTexts';
import { SECTIONS } from '../../src/ui/helpSections';

const joker = (id: string, uid = 1) => ({ uid, id, disabled: false, faceDown: false }) as never;

/** 用引擎真实计分函数复算一条「计分」示例 */
function scoreOf(ex: HelpExample) {
  const played = cards(ex.played);
  const held = ex.held ? cards(ex.held) : [];
  return scoreHand({
    jokers: (ex.jokers ?? []).map((id, i) => joker(id, i + 1)),
    played,
    held,
    discardsLeft: ex.discardsLeft ?? 3,
    handTypesThisRound: [],
    handLevels: initialHandLevels(),
    playedThisAnte: [],
    bossId: (ex.bossId ?? null) as never,
    shadowFrondActive: false,
  });
}

describe('帮助示例：数量与分区 [req:player-experience#v07-help-worked-examples]', () => {
  it('数量下限：契符 ≥2、计分顺序 ≥1、星蚀 ≥2、星仪 ≥2、v0.7 机制 ≥3；总共 ≥10', () => {
    const byKind = (k: HelpExample['kind']) => HELP_EXAMPLES.filter((e) => e.kind === k).length;
    expect(byKind('sigil')).toBeGreaterThanOrEqual(2);
    expect(byKind('order')).toBeGreaterThanOrEqual(1);
    expect(byKind('eclipse')).toBeGreaterThanOrEqual(2);
    expect(byKind('instrument')).toBeGreaterThanOrEqual(2);
    expect(byKind('mechanic')).toBeGreaterThanOrEqual(3);
    expect(HELP_EXAMPLES.length).toBeGreaterThanOrEqual(10);
  });
  it('只放在既有分区：契符示例在 sigils，其余在 basics；不新增帮助分区', () => {
    for (const e of HELP_EXAMPLES) {
      expect(['sigils', 'basics']).toContain(e.section);
      if (e.kind === 'sigil') expect(e.section).toBe('sigils');
      else expect(e.section).toBe('basics');
    }
    expect(SECTIONS.map((s) => s.id)).toEqual(['basics', 'hands', 'marks', 'sigils', 'economy', 'shortcuts', 'glossary']);
  });
  it('id 唯一', () => {
    expect(new Set(HELP_EXAMPLES.map((e) => e.id)).size).toBe(HELP_EXAMPLES.length);
  });
});

describe('帮助示例：数字由引擎复算 [req:player-experience#v07-help-worked-examples]', () => {
  it('星屑 + 一对 5♣5♦3♠2♥：基础 10×2，计分牌 +5+5 → 20，星屑 +4 → 20×6=120', () => {
    const ex = HELP_EXAMPLES.find((e) => e.id === 'sigil-stardust-pair')!;
    const r = scoreOf(ex);
    expect([r.chips, r.mult, r.score]).toEqual([20, 6, 120]);
    expect(ex.expect).toEqual({ chips: 20, mult: 6, score: 120 });
  });
  it('王冠留 K♠：一对 20×2，留牌 K ×1.5 → 20×3=60', () => {
    const ex = HELP_EXAMPLES.find((e) => e.id === 'sigil-crown-held-king')!;
    const r = scoreOf(ex);
    expect([r.chips, r.mult, r.score]).toEqual([20, 3, 60]);
    expect(ex.expect).toEqual({ chips: 20, mult: 3, score: 60 });
  });
  it('晶蚀：一对 5♣5♦ → 基础 ceil(10/2)=5 × ceil(2/2)=1，计分牌 +5+5 → 15×1=15', () => {
    const ex = HELP_EXAMPLES.find((e) => e.id === 'eclipse-crystal-etch')!;
    const r = scoreOf(ex);
    expect([r.chips, r.mult, r.score]).toEqual([15, 1, 15]);
    expect(ex.bossId).toBe('crystal-etch');
  });
  it('读心：恰好 5 张才计分（示例为 5 张），少于 5 张 0 分——示例数字与 5 张计分一致', () => {
    const ex = HELP_EXAMPLES.find((e) => e.id === 'eclipse-mind-read')!;
    expect(ex.played.split(' ').length).toBe(5);
    const r = scoreOf(ex);
    expect(r.score).toBeGreaterThan(0);
    expect(ex.expect?.score).toBe(r.score);
  });
  it('计分顺序示例：逐步数字与引擎 contributions 一致（基础 → 计分牌 → 留牌 → 独立）', () => {
    const ex = HELP_EXAMPLES.find((e) => e.kind === 'order')!;
    const r = scoreOf(ex);
    expect(ex.expect).toEqual({ chips: r.chips, mult: r.mult, score: r.score });
    // 顺序：第一条是 hand 基础，之后是 card，再 joker
    const kinds = r.contributions.map((c) => c.source?.kind);
    expect(kinds[0]).toBe('hand');
    expect(kinds.filter((k) => k === 'card').length).toBeGreaterThan(0);
    expect(kinds[kinds.length - 1]).toBe('joker');
  });
  it('v0.7 机制示例：启程 $8；长夜弃牌 2；第 9 底注基础 100,000（小盲 100,000 / 大盲 150,000）', () => {
    const m = HELP_EXAMPLES.find((e) => e.id === 'mechanic-headstart')!;
    expect(newRun('ex', { deckId: 'headstart' }).money).toBe(8);
    expect(m.expect).toEqual({ money: 8 });
    const l = HELP_EXAMPLES.find((e) => e.id === 'mechanic-long-night')!;
    expect(discardsPerRoundFor([], null, [], 'base', 'long-night')).toBe(2);
    expect(l.expect).toEqual({ discards: 2 });
    const a = HELP_EXAMPLES.find((e) => e.id === 'mechanic-ante-9')!;
    const s = { ...newRun('ex'), ante: 9, blindIndex: 0 as const };
    expect(targetScore(s)).toBe(100000);
    expect(targetScore({ ...s, blindIndex: 1 })).toBe(150000);
    expect(a.expect).toEqual({ small: 100000, big: 150000 });
    expect(handsPerRoundFor([], null, [], 'loop')).toBe(5);
  });
});

describe('帮助示例：双语键完整 [req:player-experience#v07-help-worked-examples]', () => {
  it('每条示例在 zh-CN 与 en 下都有标题、逐步文案、结果；键集合一致、无占位符不一致', () => {
    for (const e of HELP_EXAMPLES) {
      for (const key of e.i18nKeys) {
        expect(UI_TEXTS['zh-CN'][key]?.length, `${e.id} ${key} zh`).toBeGreaterThan(0);
        expect(UI_TEXTS.en[key]?.length, `${e.id} ${key} en`).toBeGreaterThan(0);
        const pz = (UI_TEXTS['zh-CN'][key].match(/\{[a-z]+\}/g) ?? []).sort();
        const pe = (UI_TEXTS.en[key].match(/\{[a-z]+\}/g) ?? []).sort();
        expect(pe, `${e.id} ${key} placeholders`).toEqual(pz);
      }
    }
  });
  it('示例区块文案键存在（标题 / 示例标签 / 无其他修正标注）', () => {
    for (const key of ['helpExamplesTitle', 'helpExampleLabel', 'helpExampleNoOther', 'helpExampleWithMods'] as const) {
      expect(UI_TEXTS['zh-CN'][key].length).toBeGreaterThan(0);
      expect(UI_TEXTS.en[key].length).toBeGreaterThan(0);
    }
  });
});
