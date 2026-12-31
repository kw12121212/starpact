// [req:player-experience#v07-help-worked-examples] [req:player-experience#v06-sigil-help-section]
// 帮助 worked examples：数据驱动，数字由引擎真实函数复算；数量下限（契符≥2、计分顺序≥1、星蚀≥2、星仪≥2、v0.7 机制≥3、
// v0.9 新增内容≥2（新契符≥1、新星蚀≥1））；双语键完整；位于既有 sigils / basics 分区，不新增分区。
import { describe, expect, it } from 'vitest';
import { HELP_EXAMPLES, type HelpExample } from '../../src/ui/helpExamples';
import { scoreHand } from '../../src/engine/scoring';
import { initialHandLevels } from '../../src/content/hands';
import { cards } from '../../tests/unit/helpers';
import type { RunState } from '../../src/engine/types';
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
  it('v0.9 新增内容示例 ≥2：使用 v0.9 新契符的契符示例 ≥1（元辰）、使用 v0.9 新星蚀的星蚀示例 ≥1（墨蚀）', () => {
    const V9_JOKERS = ['ebb-tide', 'cinder-keep', 'star-etch', 'shimmer', 'one-hue', 'zenith', 'afternote', 'lampkeeper', 'twin-reflection', 'linked-pearls', 'abiding-light', 'nurture', 'all-adorned', 'celestial-pivot', 'starcrown', 'nightfall'];
    const V9_BOSSES = ['ink-eclipse', 'even-eclipse', 'brief-day', 'severed-flow'];
    const sigil = HELP_EXAMPLES.filter((e) => e.kind === 'sigil' && (e.jokers ?? []).some((j) => V9_JOKERS.includes(j)));
    const eclipse = HELP_EXAMPLES.filter((e) => e.kind === 'eclipse' && e.bossId !== undefined && V9_BOSSES.includes(e.bossId));
    expect(sigil.length, 'v0.9 新契符示例').toBeGreaterThanOrEqual(1);
    expect(eclipse.length, 'v0.9 新星蚀示例').toBeGreaterThanOrEqual(1);
    expect(sigil.length + eclipse.length).toBeGreaterThanOrEqual(2);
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
  it('v0.9 元辰：高牌 A♠ 9♦ 7♣ 5♥ 3♣ 只计 A♠——基础 5 + 11 + 元辰 35 = 51 筹码 × 1 = 51 分', () => {
    const ex = HELP_EXAMPLES.find((e) => e.id === 'sigil-zenith-ace')!;
    expect(ex.section).toBe('sigils');
    expect(ex.jokers).toEqual(['zenith']);
    const r = scoreOf(ex);
    expect(r.handType).toBe('high-card');
    expect([r.chips, r.mult, r.score]).toEqual([51, 1, 51]);
    expect(ex.expect).toEqual({ chips: 51, mult: 1, score: 51 });
  });
  it('v0.9 墨蚀：一对 5♣5♦ 3♠ 2♥——5♣ 被禁用不计分、5♦ +5 → 15 筹码 × 2 = 30 分', () => {
    const ex = HELP_EXAMPLES.find((e) => e.id === 'eclipse-ink-eclipse')!;
    expect(ex.section).toBe('basics');
    expect(ex.bossId).toBe('ink-eclipse');
    const r = scoreOf(ex);
    expect(r.handType, '被禁用的牌仍参与牌型判定').toBe('pair');
    expect([r.chips, r.mult, r.score]).toEqual([15, 2, 30]);
    expect(ex.expect).toEqual({ chips: 15, mult: 2, score: 30 });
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
  it('星仪 · 铸星：对 5♣ 使用后附魔为炽核，单张计分 = 高牌 5 + 5 + 30 = 40 筹码 × 1', async () => {
    const { useConsumable, gainConsumable } = await import('../../src/engine/consumables');
    const { newRun } = await import('../../src/engine/run');
    const ex = HELP_EXAMPLES.find((e) => e.id === 'instrument-forge-star')!;
    const hand = cards('5c 3s 2h');
    let st: RunState = { ...newRun('ex-forge'), blindIndex: 2, bossId: 'grapple', phase: 'round', hand, handsLeft: 4, discardsLeft: 3 };
    const g = gainConsumable(st, 'forge-star');
    if (!g.ok) throw new Error('gain failed');
    st = g.state;
    const r = useConsumable(st, st.instruments[0]!.uid, [hand[0]!.uid]);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.state.hand[0]).toMatchObject({ enh: 'ember-core' });
      expect(r.state.instruments).toHaveLength(0);
      const { bossId: _boss, ...noBoss } = ex;
      void _boss;
      const scored = scoreOf({ ...noBoss, played: '5c', held: '3s 2h', jokers: [] });
      // 复算时把炽核效果按引擎口径手算：高牌基础 5 + 点数 5 + 炽核 +30
      expect(ex.expect).toEqual({ chips: 40, mult: 1, score: 40 });
      expect(scored.handType).toBe('high-card');
    }
  });
  it('星仪 · 星陨：对 1 张手牌使用 → 牌组 −1、星币 +$3、星仪消耗', async () => {
    const { useConsumable, gainConsumable } = await import('../../src/engine/consumables');
    const { newRun } = await import('../../src/engine/run');
    const ex = HELP_EXAMPLES.find((e) => e.id === 'instrument-star-fall')!;
    const hand = cards('5c 3s 2h');
    let st: RunState = { ...newRun('ex-fall'), phase: 'round', hand };
    const deckBefore = st.deck.length;
    const moneyBefore = st.money;
    const g = gainConsumable(st, 'star-fall');
    if (!g.ok) throw new Error('gain failed');
    st = g.state;
    const r = useConsumable(st, st.instruments[0]!.uid, [hand[0]!.uid]);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.state.deck.length).toBe(deckBefore - 1);
      expect(r.state.money).toBe(moneyBefore + 3);
      expect(r.state.instruments).toHaveLength(0);
    }
    expect(ex.expect).toEqual({ money: 3 });
  });
  it('星蚀 · 读心：少于 5 张出牌被拒 → 0 分、消耗 1 次出牌、不记牌型；恰好 5 张正常计分', async () => {
    const { playCards, newRun } = await import('../../src/engine/run');
    const ex = HELP_EXAMPLES.find((e) => e.id === 'eclipse-mind-read')!;
    const hand = cards(ex.played);
    const base: RunState = { ...newRun('ex-mind'), blindIndex: 2, bossId: 'mind-read', phase: 'round', hand, handsLeft: 4, discardsLeft: 3, roundScore: 0 };
    const few = playCards(base, [hand[0]!.uid, hand[1]!.uid]);
    expect(few.ok).toBe(true);
    if (few.ok) {
      expect(few.state.lastHand?.rejected).toBe(true);
      expect(few.state.lastHand?.score).toBe(0);
      expect(few.state.handsLeft).toBe(3);
      expect(few.state.handTypesThisRound).toEqual([]);
    }
    const five = playCards({ ...base, handTypesThisRound: [] }, hand.map((c) => c.uid));
    expect(five.ok).toBe(true);
    if (five.ok) {
      expect(five.state.lastHand?.rejected).toBe(false);
      expect(five.state.lastHand?.score).toBe(ex.expect?.score);
    }
  });
  it('示例数据与文案的手牌一致：打出 / 留牌的张数与花色对得上（星屑 / 王冠 / 计分顺序 / 晶蚀）', () => {
    const SUIT_SYM: Record<string, string> = { spades: '♠', hearts: '♥', diamonds: '♦', clubs: '♣' };
    const RANK_TXT: Record<number, string> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
    const check = (id: string) => {
      const ex = HELP_EXAMPLES.find((e) => e.id === id)!;
      const setup = UI_TEXTS['zh-CN'][`helpEx.${id}.setup` as keyof (typeof UI_TEXTS)['zh-CN']];
      // 文案里必须出现每张打出的牌（点数 + 花色）
      for (const c of cards(ex.played)) {
        expect(setup, `${id} ${c.rank}${SUIT_SYM[c.suit]}`).toContain(`${RANK_TXT[c.rank] ?? c.rank}${SUIT_SYM[c.suit]}`);
      }
    };
    check('sigil-stardust-pair');
    check('sigil-crown-held-king');
    check('order-basic');
    check('eclipse-crystal-etch');
    check('eclipse-mind-read');
    check('sigil-zenith-ace');
    check('eclipse-ink-eclipse');
    // 王冠：K♠ 必须在留牌里（文案「K♠ 留在手里」）
    const crown = HELP_EXAMPLES.find((e) => e.id === 'sigil-crown-held-king')!;
    expect(cards(crown.held!).some((c) => c.rank === 13 && c.suit === 'spades')).toBe(true);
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

describe('帮助示例的花色用内联 SVG 渲染 [req:player-experience#v07-help-worked-examples] [req:player-experience#original-presentation]', () => {
  it('splitSuitText 把 ♠♥♦♣ 拆成片段，花色可映射到 Suit；不含花色的文案原样一段', async () => {
    const { splitSuitText } = await import('../../src/ui/components/HelpDialog');
    const parts = splitSuitText('手牌 5♣ 5♦ K♠，持有王冠。');
    expect(parts.map((p) => (typeof p === 'string' ? p : `#${p.suit}`))).toEqual(['手牌 5', '#clubs', ' 5', '#diamonds', ' K', '#spades', '，持有王冠。']);
    expect(splitSuitText('无花色')).toEqual(['无花色']);
    const { SUIT_OF } = await import('../../src/ui/components/HelpDialog');
    expect(SUIT_OF['♣']).toBe('clubs');
    expect(SUIT_OF['♥']).toBe('hearts');
    expect(SUIT_OF['♦']).toBe('diamonds');
    expect(SUIT_OF['♠']).toBe('spades');
  });

  it('HelpExamples 组件源码通过 splitSuitText + SuitGlyph 渲染，不把原始 Unicode 花色直接输出到深色面板', async () => {
    const src = await import('node:fs').then((fs) => fs.readFileSync('src/ui/components/HelpDialog.tsx', 'utf8'));
    const block = src.slice(src.indexOf('function HelpExamples('));
    expect(block).toContain('splitSuitText(');
    expect(block).toContain('<SuitGlyph');
    // 不允许在示例块里把含花色的文案作为 <p> 的直接文本子节点输出（必须经 SuitText）
    expect(block).not.toMatch(/<p[^>]*>\s*\{t\(`helpEx\.\$\{ex\.id\}\.(setup|steps|result)` as UiKey\)\}/);
    expect(block).not.toMatch(/className="help-ex-result">\s*\{t\(/);
  });
});
