// [req:game-rules#joker-content-and-effects] [req:game-rules#star-oracle-cards] [req:game-rules#star-mutation-cards]
// [req:game-rules#regular-boss-blind-effects] [req:player-experience#v06-sigil-help-section]
// v0.7 内容增量：6 契符 / 3 星蚀 / 6 星仪，每张确定性效果；计数以 v0.9 扩充后的现行总数（60 / 27 / 46）为准，见 contentV09.test.ts；i18n 英文。
import { describe, expect, it } from 'vitest';
import { JOKERS, jokerDef } from '../../src/content/jokers';
import { BOSSES } from '../../src/content/bosses';
import { CONSUMABLES, consumableDef } from '../../src/content/consumables';
import { scoreHand } from '../../src/engine/scoring';
import { selectBlind } from '../../src/engine/run';
import { useConsumable, gainConsumable } from '../../src/engine/consumables';
import { handSizeFor, isCardDebuffed, targetScore } from '../../src/engine/bosses';
import { newRun as nr } from '../../src/engine/run';
import { JOKER_TEXT_EN, CONSUMABLE_TEXT_EN, BOSS_TEXT_EN } from '../../src/i18n/content.en';
import { contentText } from '../../src/i18n/content';
import type { Card, ConsumableId, JokerId, OwnedJoker } from '../../src/engine/types';

const card = (rank: number, suit: Card['suit'], uid: number, extra: Partial<Card> = {}): Card => ({ uid, rank, suit, ...extra });
const j = (id: JokerId, uid = 1): OwnedJoker => ({ uid, id, disabled: false, faceDown: false });

function score(played: Card[], opts: { jokers?: OwnedJoker[]; held?: Card[]; discardsLeft?: number; handTypesThisRound?: string[]; handLevel?: number; bossId?: string | null } = {}) {
  const base = nr('content-v07');
  const handLevels = opts.handLevel ? ({ ...base.handLevels, pair: opts.handLevel }) as typeof base.handLevels : base.handLevels;
  return scoreHand({
    jokers: opts.jokers ?? [],
    played,
    held: opts.held ?? [],
    discardsLeft: opts.discardsLeft ?? 3,
    handTypesThisRound: (opts.handTypesThisRound ?? []) as never,
    handLevels,
    playedThisAnte: [],
    bossId: (opts.bossId ?? null) as never,
    shadowFrondActive: false,
  });
}

describe('内容计数 [req:game-rules#joker-content-and-effects] [req:game-rules#star-oracle-cards] [req:game-rules#star-mutation-cards]', () => {
  it('现行总数（v0.9 扩充后）：契符 60（普通 31 / 少见 20 / 稀有 9）、星蚀 27（22 常规 + 5 终局）、星仪 46（星轨 12 / 星谕 19 / 星变 15）', () => {
    expect(JOKERS).toHaveLength(60);
    expect(JOKERS.filter((x) => x.rarity === 'common')).toHaveLength(31);
    expect(JOKERS.filter((x) => x.rarity === 'uncommon')).toHaveLength(20);
    expect(JOKERS.filter((x) => x.rarity === 'rare')).toHaveLength(9);
    expect(BOSSES).toHaveLength(27);
    expect(BOSSES.filter((b) => !b.isFinal)).toHaveLength(22);
    expect(BOSSES.filter((b) => b.isFinal)).toHaveLength(5);
    expect(CONSUMABLES).toHaveLength(46);
    expect(CONSUMABLES.filter((c) => c.kind === 'orbit')).toHaveLength(12);
    expect(CONSUMABLES.filter((c) => c.kind === 'oracle')).toHaveLength(19);
    expect(CONSUMABLES.filter((c) => c.kind === 'mutation')).toHaveLength(15);
  });
  it('6 张新契符买价：初光 $4 / 七辰 $4 / 藏星 $5 / 双流 $6 / 异彩 $6 / 星穹 $8；稀有度 普通 3 / 少见 2 / 稀有 1', () => {
    const want: Record<string, [number, string]> = {
      'first-light': [4, 'common'], 'seven-star': [4, 'common'], 'star-keeper': [5, 'common'],
      'twin-flow': [6, 'uncommon'], 'many-hues': [6, 'uncommon'], 'star-vault': [8, 'rare'],
    };
    for (const [id, [cost, rarity]] of Object.entries(want)) {
      expect(jokerDef(id as JokerId), id).toMatchObject({ cost, rarity });
    }
  });
  it('6 张新星仪买价：双刻 $4 / 凝星 $3 / 铭星 $4（星谕）；回星 / 星铸 / 星溢 $5（星变）', () => {
    const want: Record<string, [number, string, string | null, boolean]> = {
      'dual-etch': [4, 'oracle', '{min:1,max:1}', false], 'star-condense': [3, 'oracle', '{min:1,max:1}', false], 'star-engrave': [4, 'oracle', '{min:1,max:2}', false],
      'star-return': [5, 'mutation', null, true], 'star-cast': [5, 'mutation', '{min:1,max:1}', false], 'star-surge': [5, 'mutation', null, false],
    };
    for (const [id, [cost, kind]] of Object.entries(want)) {
      expect(consumableDef(id as ConsumableId), id).toMatchObject({ cost, kind });
    }
    expect(consumableDef('dual-etch').targets).toEqual({ min: 1, max: 1 });
    expect(consumableDef('star-engrave').targets).toEqual({ min: 1, max: 2 });
    expect(consumableDef('star-return').targets).toBeNull();
    expect(consumableDef('star-return').roundOnly).toBe(true);
    expect(consumableDef('star-surge').roundOnly).toBe(false);
  });
  it('i18n：全部 60 / 27 / 46 条英文非空；新星蚀红蚀 / 叠嶂 / 重枷英文', () => {
    expect(Object.keys(JOKER_TEXT_EN)).toHaveLength(60);
    expect(Object.keys(CONSUMABLE_TEXT_EN)).toHaveLength(46);
    expect(Object.keys(BOSS_TEXT_EN)).toHaveLength(27);
    for (const x of JOKERS) expect(contentText('en', 'joker', x.id).desc.length, x.id).toBeGreaterThan(0);
    for (const c of CONSUMABLES) expect(contentText('en', 'consumable', c.id).desc.length, c.id).toBeGreaterThan(0);
    for (const b of BOSSES) expect(contentText('en', 'boss', b.id).desc.length, b.id).toBeGreaterThan(0);
    expect(BOSS_TEXT_EN['red-eclipse'].name).toBe('Red Eclipse');
    expect(BOSS_TEXT_EN['stacked-ridges'].name).toBe('Stacked Ridges');
    expect(BOSS_TEXT_EN['heavy-shackle'].name).toBe('Heavy Shackle');
  });
});

describe('新契符效果 [req:game-rules#joker-content-and-effects]', () => {
  it('初光：本回合首次有效计分 +30 筹码；此前已出过牌则不触发', () => {
    const pair = [card(5, 'clubs', 1), card(5, 'diamonds', 2)];
    const first = score(pair, { jokers: [j('first-light')] });
    expect(first.chips).toBe(10 + 5 + 5 + 30);
    expect(first.mult).toBe(2);
    expect(first.score).toBe(50 * 2);
    const later = score(pair, { jokers: [j('first-light')], handTypesThisRound: ['high-card'] });
    expect(later.chips).toBe(20);
  });
  it('七辰：每张计分的 7 +40 筹码，多张累加', () => {
    const r = score([card(7, 'clubs', 1), card(7, 'hearts', 2), card(3, 'spades', 3)], { jokers: [j('seven-star')] });
    expect(r.chips).toBe(10 + 7 + 40 + 7 + 40); // 一对基础 10，只计两张 7，各 +7+40
  });
  it('藏星：留牌阶段每张带星印的留牌 +5 倍率', () => {
    const held = [card(9, 'clubs', 3, { ed: 'frost-mark' }), card(2, 'hearts', 4, { ed: 'flame-mark' }), card(3, 'spades', 5)];
    const r = score([card(5, 'clubs', 1), card(5, 'diamonds', 2)], { jokers: [j('star-keeper')], held });
    expect(r.mult).toBe(2 + 10);
  });
  it('双流：打出的牌同时含红桃与方片 ×2；只含一种不生效；万华视为任一花色', () => {
    const both = score([card(5, 'hearts', 1), card(5, 'diamonds', 2)], { jokers: [j('twin-flow')] });
    expect(both.mult).toBe(4);
    const one = score([card(5, 'hearts', 1), card(5, 'clubs', 2)], { jokers: [j('twin-flow')] });
    expect(one.mult).toBe(2);
    const myriad = score([card(5, 'hearts', 1), card(5, 'spades', 2, { enh: 'myriad' })], { jokers: [j('twin-flow')] });
    expect(myriad.mult).toBe(4);
  });
  it('异彩：本回合此前已打出 ≥2 种牌型 +40 筹码；不足 2 种不生效', () => {
    const pair = [card(5, 'clubs', 1), card(5, 'diamonds', 2)];
    expect(score(pair, { jokers: [j('many-hues')], handTypesThisRound: ['high-card', 'flush'] }).chips).toBe(60);
    expect(score(pair, { jokers: [j('many-hues')], handTypesThisRound: ['high-card', 'high-card'] }).chips).toBe(20);
  });
  it('星穹：本手牌型等级 ≥3 +50 倍率；等级 <3 不生效', () => {
    const pair = [card(5, 'clubs', 1), card(5, 'diamonds', 2)];
    expect(score(pair, { jokers: [j('star-vault')], handLevel: 3 }).mult).toBe(54); // Lv3 一对基础倍率 4
    // 等级 2：基础倍率 2+1=3，星穹不触发（无 +50）
    expect(score(pair, { jokers: [j('star-vault')], handLevel: 2 }).mult).toBe(3);
    expect(score(pair, { jokers: [j('star-vault')] }).mult).toBe(2);
  });
});

describe('新星蚀效果 [req:game-rules#regular-boss-blind-effects]', () => {
  it('叠嶂：星蚀目标 ×3，小盲 / 大盲不变', () => {
    const base = nr('boss-v07');
    const s = { ...base, bossId: 'stacked-ridges' as const };
    expect(targetScore({ ...s, blindIndex: 0 })).toBe(300);
    expect(targetScore({ ...s, blindIndex: 1 })).toBe(450);
    expect(targetScore({ ...s, blindIndex: 2 })).toBe(900);
  });
  it('红蚀：红桃与方片禁用（仍参与牌型、不计分）；黑桃 / 梅花正常；万华也禁用', () => {
    const played = [card(5, 'hearts', 1), card(5, 'diamonds', 2), card(3, 'spades', 3), card(2, 'clubs', 4)];
    const r = score(played, { bossId: 'red-eclipse' });
    expect(r.handType).toBe('pair');
    // 两张 5 都被禁用：只剩基础 10×2 = 20
    expect(r.chips).toBe(10);
    expect(r.score).toBe(20);
    expect(isCardDebuffed(card(1, 'hearts', 9), 'red-eclipse', [], false)).toBe(true);
    expect(isCardDebuffed(card(1, 'diamonds', 9), 'red-eclipse', [], false)).toBe(true);
    expect(isCardDebuffed(card(1, 'spades', 9), 'red-eclipse', [], false)).toBe(false);
    expect(isCardDebuffed(card(1, 'clubs', 9), 'red-eclipse', [], false)).toBe(false);
    expect(isCardDebuffed(card(1, 'spades', 9, { enh: 'myriad' }), 'red-eclipse', [], false)).toBe(true);
  });
  it('重枷：手牌上限 −2；选盲后起手 6 张', () => {
    expect(handSizeFor([], 'heavy-shackle')).toBe(6);
    expect(handSizeFor([], 'shackle')).toBe(7);
    const base = nr('shackle-v07');
    const sel = selectBlind({ ...base, blindIndex: 2, bossId: 'heavy-shackle' });
    expect(sel.ok && sel.state.hand.length === 6).toBe(true);
  });
});

describe('新星仪效果 [req:game-rules#star-oracle-cards] [req:game-rules#star-mutation-cards]', () => {
  function roundWithHand(hand: Card[], bossId: 'silent-echo' | 'grapple' = 'grapple') {
    const base = nr('instr-v07');
    const run = { ...base, blindIndex: 2 as const, bossId, phase: 'round' as const, hand, handSize: 8, handsLeft: 4, discardsLeft: bossId === 'silent-echo' ? 0 : 3 };
    return run;
  }
  function withInstr(run: ReturnType<typeof nr>, id: ConsumableId) {
    const g = gainConsumable(run, id);
    if (!g.ok) throw new Error('gain failed');
    return g.state;
  }
  it('双刻：附魔流彩 + 星印霜印', () => {
    const run = withInstr(roundWithHand([card(5, 'clubs', 1)]), 'dual-etch');
    const r = useConsumable(run, run.instruments[0]!.uid, [1]);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.state.hand[0]).toMatchObject({ enh: 'flow-tint', ed: 'frost-mark' });
  });
  it('凝星：附魔炽核 + 星印虹印', () => {
    const run = withInstr(roundWithHand([card(5, 'clubs', 1)]), 'star-condense');
    const r = useConsumable(run, run.instruments[0]!.uid, [1]);
    expect(r.ok && r.state.hand[0]).toMatchObject({ enh: 'ember-core', ed: 'rainbow-mark' });
  });
  it('铭星：1–2 张星印焰印；只选 1 张也可以', () => {
    const run = withInstr(roundWithHand([card(5, 'clubs', 1), card(9, 'spades', 2)]), 'star-engrave');
    const one = useConsumable(run, run.instruments[0]!.uid, [1]);
    expect(one.ok && one.state.hand.map((c) => c.ed)).toEqual(['flame-mark', undefined]);
    const run2 = withInstr(roundWithHand([card(5, 'clubs', 1), card(9, 'spades', 2)]), 'star-engrave');
    const two = useConsumable(run2, run2.instruments[0]!.uid, [1, 2]);
    expect(two.ok && two.state.hand.map((c) => c.ed)).toEqual(['flame-mark', 'flame-mark']);
  });
  it('回星：对局中本回合剩余弃牌 +1；非对局阶段不可用', () => {
    const run = withInstr(roundWithHand([card(5, 'clubs', 1)]), 'star-return');
    const r = useConsumable(run, run.instruments[0]!.uid, []);
    expect(r.ok && r.state.discardsLeft).toBe(4);
    const shopRun = withInstr({ ...roundWithHand([card(5, 'clubs', 1)]), phase: 'shop' }, 'star-return');
    expect(useConsumable(shopRun, shopRun.instruments[0]!.uid, []).ok).toBe(false);
  });
  it('回星在绝响下拒绝且不消耗，弃牌仍为 0', () => {
    const run = withInstr(roundWithHand([card(5, 'clubs', 1)], 'silent-echo'), 'star-return');
    const r = useConsumable(run, run.instruments[0]!.uid, []);
    expect(r.ok).toBe(false);
    expect(run.instruments).toHaveLength(1);
  });
  it('星铸：附魔岁金 + 星印虹印', () => {
    const run = withInstr(roundWithHand([card(5, 'clubs', 1)]), 'star-cast');
    const r = useConsumable(run, run.instruments[0]!.uid, [1]);
    expect(r.ok && r.state.hand[0]).toMatchObject({ enh: 'gold-year', ed: 'rainbow-mark' });
  });
  it('星溢：获得 $4 并随机使 1 个牌型等级 +1（可复现）', () => {
    const run = withInstr(roundWithHand([card(5, 'clubs', 1)]), 'star-surge');
    const r = useConsumable(run, run.instruments[0]!.uid, []);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.state.money).toBe(run.money + 4);
      const levels = Object.values(r.state.handLevels) as number[];
      expect(levels.filter((l) => l === 2)).toHaveLength(1);
      expect(levels.filter((l) => l === 1)).toHaveLength(11);
    }
  });
});

describe('初光 × 读心联测 [req:game-rules#joker-content-and-effects] [req:game-rules#regular-boss-blind-effects]', () => {
  it('读心下被拒的出牌不计入牌型记录、不消耗「本回合首次有效计分」：首次被拒后再出 5 张，初光仍 +30 筹码', async () => {
    const { newRun, playCards, selectBlind } = await import('../../src/engine/run');
    const base = newRun('fl-mind');
    const sel = selectBlind({ ...base, blindIndex: 2, bossId: 'mind-read' });
    if (!sel.ok) throw new Error('select failed');
    const hand = sel.state.hand;
    const withJ = { ...sel.state, jokers: [j('first-light', sel.state.jokers.length + 1)] };
    const rejected = playCards(withJ, [hand[0]!.uid, hand[1]!.uid]);
    if (!rejected.ok) throw new Error('play rejected');
    expect(rejected.state.lastHand?.rejected).toBe(true);
    expect(rejected.state.handTypesThisRound).toEqual([]);
    expect(rejected.state.handsLeft).toBe(sel.state.handsLeft - 1);
    // 再从手牌补到的牌里出 5 张（手牌上限 8；被拒后补牌），这手是本回合首次有效计分 → 初光触发
    const five = playCards(rejected.state, rejected.state.hand.slice(0, 5).map((c) => c.uid));
    if (!five.ok) throw new Error('play rejected');
    expect(five.state.lastHand?.rejected).toBe(false);
    const contributions = five.state.lastHand?.contributions ?? [];
    expect(contributions.some((c) => c.kind === 'chips' && c.value === 30)).toBe(true);
  });
});
