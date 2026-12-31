// [req:game-rules#joker-content-and-effects] [req:game-rules#star-oracle-cards] [req:game-rules#star-mutation-cards]
// [req:game-rules#regular-boss-blind-effects] [req:game-rules#boss-blind-selection] [req:game-rules#endless-mode]
// [req:game-rules#economy-and-settlement] [req:game-rules#difficulty-stakes] [req:game-rules#voucher-system]
// [req:game-rules#round-play-and-draw] [req:game-rules#wildcard-suit-semantics]
// [req:player-experience#v04-localization] [req:player-experience#v06-experience-fixes] [req:player-experience#v06-sigil-help-section]
// v0.9 内容增量（change v09-content-expansion）：16 契符 / 4 常规星蚀 / 8 星仪，每项确定性效果与边界；计数 60 / 27 / 46；i18n 英文与软连字符。
// 规格出处：.strict-spec-driven/changes/v09-content-expansion/specs/game-rules.yaml（场景 id 见各用例标题）。
import { describe, expect, it } from 'vitest';
import { JOKERS, jokerDef } from '../../src/content/jokers';
import { BOSSES, bossDef } from '../../src/content/bosses';
import { CONSUMABLES, consumableDef } from '../../src/content/consumables';
import { scoreHand } from '../../src/engine/scoring';
import { newRun as nr, selectBlind } from '../../src/engine/run';
import { useConsumable, gainConsumable } from '../../src/engine/consumables';
import { bossCandidates, discardsPerRoundFor, handSizeFor, handsPerRoundFor, isCardDebuffed, targetScore } from '../../src/engine/bosses';
import { computeCashout, jokerEndOfRoundIncome } from '../../src/engine/economy';
import { jokerModifiers } from '../../src/engine/jokers';
import { EDITIONS } from '../../src/engine/cardMods';
import { Rng } from '../../src/engine/rng';
import { JOKER_TEXT_EN, CONSUMABLE_TEXT_EN, BOSS_TEXT_EN } from '../../src/i18n/content.en';
import { contentText } from '../../src/i18n/content';
import { softHyphens, stripSoftHyphens } from '../../src/ui/displayText';
import type { Card, ConsumableId, JokerId, OwnedJoker } from '../../src/engine/types';

const card = (rank: number, suit: Card['suit'], uid: number, extra: Partial<Card> = {}): Card => ({ uid, rank, suit, ...extra });
const j = (id: JokerId, uid = 1): OwnedJoker => ({ uid, id, disabled: false, faceDown: false });
const PAIR = [card(5, 'clubs', 1), card(5, 'diamonds', 2)];

type ScoreOpts = {
  jokers?: OwnedJoker[];
  held?: Card[];
  discardsLeft?: number;
  handTypesThisRound?: string[];
  bossId?: string | null;
};
function score(played: Card[], opts: ScoreOpts = {}) {
  const base = nr('content-v09');
  return scoreHand({
    jokers: opts.jokers ?? [],
    played,
    held: opts.held ?? [],
    discardsLeft: opts.discardsLeft ?? 3,
    handTypesThisRound: (opts.handTypesThisRound ?? []) as never,
    handLevels: base.handLevels,
    playedThisAnte: [],
    bossId: (opts.bossId ?? null) as never,
    shadowFrondActive: false,
  });
}

/** 对局中的一手牌（供星仪用例） */
function roundWithHand(hand: Card[], bossId: 'grapple' | 'silent-echo' | 'brief-day' | 'severed-flow' = 'grapple', handsLeft = 4, discardsLeft = 3) {
  const base = nr('instr-v09');
  return { ...base, blindIndex: 2 as const, bossId, phase: 'round' as const, hand, handSize: 8, handsLeft, discardsLeft };
}
function withCard(run: ReturnType<typeof nr>, id: ConsumableId) {
  const g = gainConsumable(run, id);
  if (!g.ok) throw new Error('gain failed');
  return g.state;
}

describe('内容计数 [req:game-rules#joker-content-and-effects] [req:game-rules#star-oracle-cards] [req:game-rules#star-mutation-cards] [req:game-rules#regular-boss-blind-effects]', () => {
  it('契符 60（普通 31 / 少见 20 / 稀有 9）、星蚀 27（22 常规 + 5 终局）、星仪 46（星轨 12 / 星谕 19 / 星变 15）；id 唯一', () => {
    expect(JOKERS).toHaveLength(60);
    expect(JOKERS.filter((x) => x.rarity === 'common')).toHaveLength(31);
    expect(JOKERS.filter((x) => x.rarity === 'uncommon')).toHaveLength(20);
    expect(JOKERS.filter((x) => x.rarity === 'rare')).toHaveLength(9);
    expect(new Set(JOKERS.map((x) => x.id)).size).toBe(60);
    expect(BOSSES).toHaveLength(27);
    expect(BOSSES.filter((b) => !b.isFinal)).toHaveLength(22);
    expect(BOSSES.filter((b) => b.isFinal)).toHaveLength(5);
    expect(BOSSES.filter((b) => b.minAnte === 1)).toHaveLength(10);
    expect(BOSSES.filter((b) => b.minAnte === 2)).toHaveLength(8);
    expect(BOSSES.filter((b) => b.minAnte === 3)).toHaveLength(4);
    expect(new Set(BOSSES.map((b) => b.id)).size).toBe(27);
    expect(CONSUMABLES).toHaveLength(46);
    expect(CONSUMABLES.filter((c) => c.kind === 'orbit')).toHaveLength(12);
    expect(CONSUMABLES.filter((c) => c.kind === 'oracle')).toHaveLength(19);
    expect(CONSUMABLES.filter((c) => c.kind === 'mutation')).toHaveLength(15);
    expect(new Set(CONSUMABLES.map((c) => c.id)).size).toBe(46);
  });

  it('16 张新契符买价与稀有度：落潮 $5 / 拾烬 $4 / 星纹 $5 / 流光 $5 / 独色 $5 / 元辰 $4 / 余音 $5（普通）；守灯 $6 / 对影 $6 / 连珠 $6 / 长存 $6 / 养星 $6 / 全饰 $7（少见）；辰枢 $8 / 星冕 $8 / 尽夜 $8（稀有）', () => {
    const want: Record<string, [number, string]> = {
      'ebb-tide': [5, 'common'], 'cinder-keep': [4, 'common'], 'star-etch': [5, 'common'], 'shimmer': [5, 'common'],
      'one-hue': [5, 'common'], zenith: [4, 'common'], afternote: [5, 'common'],
      lampkeeper: [6, 'uncommon'], 'twin-reflection': [6, 'uncommon'], 'linked-pearls': [6, 'uncommon'],
      'abiding-light': [6, 'uncommon'], nurture: [6, 'uncommon'], 'all-adorned': [7, 'uncommon'],
      'celestial-pivot': [8, 'rare'], starcrown: [8, 'rare'], nightfall: [8, 'rare'],
    };
    for (const [id, [cost, rarity]] of Object.entries(want)) expect(jokerDef(id as JokerId), id).toMatchObject({ cost, rarity });
  });

  it('4 个新常规星蚀：墨蚀 底注 1 起 / 偶蚀 底注 2 起 / 短昼、断流 底注 3 起；reqMult 2、reward 5、非终局', () => {
    expect(bossDef('ink-eclipse')).toMatchObject({ minAnte: 1, isFinal: false, reqMult: 2, reward: 5 });
    expect(bossDef('even-eclipse')).toMatchObject({ minAnte: 2, isFinal: false, reqMult: 2, reward: 5 });
    expect(bossDef('brief-day')).toMatchObject({ minAnte: 3, isFinal: false, reqMult: 2, reward: 5 });
    expect(bossDef('severed-flow')).toMatchObject({ minAnte: 3, isFinal: false, reqMult: 2, reward: 5 });
  });

  it('8 张新星仪：霜金 / 铁焰 / 璃霜 / 焰彩 $4 星谕 选 1；流衣 / 献星 / 铁衣 / 璃焰 $5 星变（流衣、铁衣选 1–2）', () => {
    const one = { min: 1, max: 1 };
    const oracle: Record<string, string> = { 'gilded-frost': '岁金', 'iron-flame': '铁星', 'glass-frost': '琉璃', flamehue: '流彩' };
    for (const [id] of Object.entries(oracle)) expect(consumableDef(id as ConsumableId), id).toMatchObject({ cost: 4, kind: 'oracle', targets: one, roundOnly: false });
    const mutation: Record<string, { min: number; max: number }> = {
      'flow-weave': { min: 1, max: 2 }, 'star-offering': one, 'iron-weave': { min: 1, max: 2 }, glassflame: one,
    };
    for (const [id, targets] of Object.entries(mutation)) expect(consumableDef(id as ConsumableId), id).toMatchObject({ cost: 5, kind: 'mutation', targets, roundOnly: false });
  });

  it('中文、英文、id 三者无重名：新 28 项的中文名 / 英文名不与既有内容重合', () => {
    const zhNames = [...JOKERS.map((x) => x.name), ...BOSSES.map((b) => b.name), ...CONSUMABLES.map((c) => c.name)];
    expect(new Set(zhNames).size, '中文名唯一').toBe(zhNames.length);
    const enNames = [
      ...Object.values(JOKER_TEXT_EN).map((t) => t.name),
      ...Object.values(BOSS_TEXT_EN).map((t) => t.name),
      ...Object.values(CONSUMABLE_TEXT_EN).map((t) => t.name),
    ];
    expect(new Set(enNames).size, '英文名唯一').toBe(enNames.length);
  });

  it('i18n [req:player-experience#v04-localization]：全部 60 / 27 / 46 条英文非空；28 个新英文名与 design 定稿一致（璃霜 / 璃焰按术语表用 Crystal，不用 Glass）', () => {
    expect(Object.keys(JOKER_TEXT_EN)).toHaveLength(60);
    expect(Object.keys(CONSUMABLE_TEXT_EN)).toHaveLength(46);
    expect(Object.keys(BOSS_TEXT_EN)).toHaveLength(27);
    for (const x of JOKERS) {
      expect(contentText('en', 'joker', x.id).name.length, x.id).toBeGreaterThan(0);
      expect(contentText('en', 'joker', x.id).desc.length, x.id).toBeGreaterThan(0);
    }
    for (const c of CONSUMABLES) expect(contentText('en', 'consumable', c.id).desc.length, c.id).toBeGreaterThan(0);
    for (const b of BOSSES) expect(contentText('en', 'boss', b.id).desc.length, b.id).toBeGreaterThan(0);
    const jokerNames: Record<string, string> = {
      'ebb-tide': 'Ebb Tide', 'cinder-keep': 'Cinder Keep', 'star-etch': 'Star Etch', shimmer: 'Shimmer', 'one-hue': 'One Hue',
      zenith: 'Zenith', afternote: 'Afternote', lampkeeper: 'Lampkeeper', 'twin-reflection': 'Twin Reflection',
      'linked-pearls': 'Linked Pearls', 'abiding-light': 'Abiding Light', nurture: 'Nurture', 'all-adorned': 'All Adorned',
      'celestial-pivot': 'Celestial Pivot', starcrown: 'Starcrown', nightfall: 'Nightfall',
    };
    const bossNames: Record<string, string> = { 'ink-eclipse': 'Ink Eclipse', 'even-eclipse': 'Even Eclipse', 'brief-day': 'Brief Day', 'severed-flow': 'Severed Flow' };
    const consumableNames: Record<string, string> = {
      'gilded-frost': 'Gilded Frost', 'iron-flame': 'Iron Flame', 'glass-frost': 'Crystal Frost', flamehue: 'Flamehue',
      'flow-weave': 'Flow Weave', 'star-offering': 'Star Offering', 'iron-weave': 'Iron Weave', glassflame: 'Crystal Flame',
    };
    for (const [id, name] of Object.entries(jokerNames)) expect(JOKER_TEXT_EN[id as JokerId].name, id).toBe(name);
    for (const [id, name] of Object.entries(bossNames)) expect(BOSS_TEXT_EN[id as keyof typeof BOSS_TEXT_EN].name, id).toBe(name);
    for (const [id, name] of Object.entries(consumableNames)) expect(CONSUMABLE_TEXT_EN[id as ConsumableId].name, id).toBe(name);
  });

  it('英文内容无禁用词 [req:player-experience#v04-localization]：新 28 项英文名与说明不含整词 Glass（术语表：琉璃只能写 Crystal）', () => {
    const texts = [...JOKERS.map((x) => contentText('en', 'joker', x.id)), ...BOSSES.map((b) => contentText('en', 'boss', b.id)), ...CONSUMABLES.map((c) => contentText('en', 'consumable', c.id))];
    for (const t of texts) for (const s of [t.name, t.desc]) expect(/\bglass\b/i.test(s), s).toBe(false);
  });

  it('软连字符 [req:player-experience#v06-experience-fixes]：新英文名里 ≥8 字母的词都有断点，剥离后仍是全名', () => {
    for (const w of ['Afternote', 'Lampkeeper', 'Reflection', 'Celestial', 'Starcrown', 'Nightfall', 'Flamehue', 'Offering']) {
      expect(softHyphens(w), `${w} 需要软连字符断点`).toContain('\u00AD');
      expect(stripSoftHyphens(softHyphens(w)), w).toBe(w);
    }
  });
});

describe('新契符效果 [req:game-rules#joker-content-and-effects]', () => {
  it('ebb-tide-zero-discards-chips：落潮——本轮剩余弃牌为 0 时 +90 筹码；>0 时不生效', () => {
    const zero = score([...PAIR, card(3, 'spades', 3), card(2, 'hearts', 4)], { jokers: [j('ebb-tide')], discardsLeft: 0 });
    expect(zero.chips).toBe(20 + 90);
    expect(zero.mult).toBe(2);
    expect(zero.score).toBe(220);
    expect(score(PAIR, { jokers: [j('ebb-tide')], discardsLeft: 1 }).chips).toBe(20);
  });

  it('cinder-keep-used-discard-income：拾烬——本轮使用过弃牌时回合末 +$2（计入结算明细、不计利息基数）；未使用弃牌为 $0', () => {
    const ctx = { deck9s: 0, discardsLeft: 2, discardsUsed: 1 };
    expect(jokerEndOfRoundIncome(j('cinder-keep'), ctx)).toBe(2);
    expect(jokerEndOfRoundIncome(j('cinder-keep'), { ...ctx, discardsUsed: 0 })).toBe(0);
    expect(jokerEndOfRoundIncome(j('cinder-keep', 2), { ...ctx, discardsUsed: 1, discardsLeft: 0 }), '剩余 0 也算使用过').toBe(2);
    const base = nr('cinder-keep');
    const s = { ...base, phase: 'cashout' as const, money: 10, discardsUsed: 1, discardsLeft: 2, jokers: [j('cinder-keep')] };
    const c = computeCashout(s);
    expect(c.jokerIncome).toEqual([{ uid: 1, jokerId: 'cinder-keep', amount: 2 }]);
    expect(c.interest, '利息按 $10 基数 = $2').toBe(2);
    expect(c.total).toBe(c.blindReward + c.unusedHands + c.interest + 2);
  });

  it('star-etch-edition-chips：星纹——每张带星印的计分牌 +25 筹码；无星印的计分牌不触发', () => {
    // 星印自身也计分（霜印 +50 筹码），所以比「同牌无契符」的差值
    const two = [card(5, 'clubs', 1, { ed: 'frost-mark' }), card(5, 'diamonds', 2, { ed: 'frost-mark' })];
    expect(score(two, { jokers: [j('star-etch')] }).chips - score(two).chips).toBe(50);
    const one = [card(5, 'clubs', 1, { ed: 'frost-mark' }), card(5, 'diamonds', 2)];
    expect(score(one, { jokers: [j('star-etch')] }).chips - score(one).chips).toBe(25);
    expect(score(PAIR, { jokers: [j('star-etch')] }).chips).toBe(20);
  });

  it('shimmer-enchant-mult：流光——每张带附魔的计分牌 +2 倍率；不带附魔不触发', () => {
    // 用只加筹码的炽核 / 铁星以外的附魔会改倍率，这里用炽核（+30 筹码）保持倍率差值干净
    const both = [card(5, 'clubs', 1, { enh: 'ember-core' }), card(5, 'diamonds', 2, { enh: 'ember-core' })];
    expect(score(both, { jokers: [j('shimmer')] }).mult - score(both).mult).toBe(4);
    const one = [card(5, 'clubs', 1, { enh: 'ember-core' }), card(5, 'diamonds', 2)];
    expect(score(one, { jokers: [j('shimmer')] }).mult - score(one).mult).toBe(2);
    expect(score(PAIR, { jokers: [j('shimmer')] }).mult).toBe(2);
  });

  it('one-hue-same-suit：独色——打出的牌全部同一花色 +70 筹码；单张视为满足；万华视为任一花色；被禁用的牌仍计入；两种花色不生效', () => {
    // 两张牌是高牌：只有最大的那张计分
    const same = score([card(5, 'clubs', 1), card(9, 'clubs', 2)], { jokers: [j('one-hue')] });
    expect(same.chips).toBe(5 + 9 + 70);
    expect(score([card(5, 'clubs', 1)], { jokers: [j('one-hue')] }).chips, '单张').toBe(5 + 5 + 70);
    expect(score([card(5, 'clubs', 1), card(9, 'diamonds', 2, { enh: 'myriad' })], { jokers: [j('one-hue')] }).chips, '万华算梅花').toBe(5 + 9 + 70);
    // 黯金禁用方片：9♦ 被禁用不计分，但仍算「打出的牌」→ 5♣ 9♦ 不是同花色 → 不触发；高牌只看最大的 9♦（被禁用）→ 只剩基础 5
    const debuffed = score([card(5, 'clubs', 1), card(9, 'diamonds', 2)], { jokers: [j('one-hue')], bossId: 'dim-gold' });
    expect(debuffed.chips).toBe(5);
    // 被禁用的同花色牌也计入：黯金下 5♦ 被禁用，5♦ 9♦ 仍全是方片 → 触发
    const debuffedSame = score([card(5, 'diamonds', 1), card(9, 'diamonds', 2)], { jokers: [j('one-hue')], bossId: 'dim-gold' });
    expect(debuffedSame.chips).toBe(5 + 70);
    expect(score([card(5, 'clubs', 1), card(9, 'diamonds', 2)], { jokers: [j('one-hue')] }).chips, '两种花色').toBe(5 + 9);
  });

  it('zenith-ace-chips：元辰——高牌 A♠ 9♦ 7♣ 5♥ 3♣ 只计 A♠：5 + 11 + 35 = 51 ×1 = 51', () => {
    const r = score([card(14, 'spades', 1), card(9, 'diamonds', 2), card(7, 'clubs', 3), card(5, 'hearts', 4), card(3, 'clubs', 5)], { jokers: [j('zenith')] });
    expect(r.handType).toBe('high-card');
    expect(r.chips).toBe(51);
    expect(r.mult).toBe(1);
    expect(r.score).toBe(51);
    expect(score(PAIR, { jokers: [j('zenith')] }).chips, '无 A 不触发').toBe(20);
  });

  it('afternote-repeated-type-chips：余音——本回合此前已打出同名牌型 +60 筹码；否则不生效', () => {
    expect(score(PAIR, { jokers: [j('afternote')], handTypesThisRound: ['pair'] }).chips).toBe(80);
    expect(score(PAIR, { jokers: [j('afternote')], handTypesThisRound: ['high-card'] }).chips).toBe(20);
    expect(score(PAIR, { jokers: [j('afternote')] }).chips).toBe(20);
  });

  it('lampkeeper-hand-size：守灯——手牌上限 8 + 1 = 9；与行吟叠加为 11；jokerModifiers.handSizeBonus', () => {
    expect(handSizeFor([j('lampkeeper')], null)).toBe(9);
    expect(handSizeFor([j('lampkeeper', 1), j('minstrel', 2)], null)).toBe(11);
    expect(jokerModifiers([j('lampkeeper')])).toMatchObject({ handSizeBonus: 1, handsPerRoundBonus: 0 });
    const base = nr('lampkeeper');
    const sel = selectBlind({ ...base, jokers: [j('lampkeeper')] });
    expect(sel.ok && sel.state.hand.length === 9).toBe(true);
  });

  it('twin-reflection-two-pair：对影——牌型恰为两对 ×2；一对 / 葫芦不生效', () => {
    const twoPair = [card(5, 'clubs', 1), card(5, 'diamonds', 2), card(9, 'spades', 3), card(9, 'hearts', 4), card(2, 'clubs', 5)];
    const r = score(twoPair, { jokers: [j('twin-reflection')] });
    expect(r.handType).toBe('two-pair');
    expect(r.mult).toBe(4);
    expect(score(PAIR, { jokers: [j('twin-reflection')] }).mult).toBe(2);
    const fullHouse = score([card(8, 'spades', 1), card(8, 'hearts', 2), card(8, 'diamonds', 3), card(13, 'clubs', 4), card(13, 'diamonds', 5)], { jokers: [j('twin-reflection')] });
    expect(fullHouse.handType).toBe('full-house');
    expect(fullHouse.mult).toBe(4);
  });

  it('linked-pearls-straight：连珠——顺子或同花顺 ×2；一对 / 同花不生效', () => {
    const straight = score([card(2, 'clubs', 1), card(3, 'diamonds', 2), card(4, 'spades', 3), card(5, 'hearts', 4), card(6, 'clubs', 5)], { jokers: [j('linked-pearls')] });
    expect(straight.handType).toBe('straight');
    expect(straight.mult).toBe(8);
    const sf = score([card(2, 'hearts', 1), card(3, 'hearts', 2), card(4, 'hearts', 3), card(5, 'hearts', 4), card(6, 'hearts', 5)], { jokers: [j('linked-pearls')] });
    expect(sf.handType).toBe('straight-flush');
    expect(sf.mult).toBe(16);
    expect(score(PAIR, { jokers: [j('linked-pearls')] }).mult).toBe(2);
    const flush = score([card(2, 'clubs', 1), card(4, 'clubs', 2), card(6, 'clubs', 3), card(8, 'clubs', 4), card(10, 'clubs', 5)], { jokers: [j('linked-pearls')] });
    expect(flush.handType).toBe('flush');
    expect(flush.mult).toBe(4);
  });

  it('abiding-light-discards-mult：长存——每剩余 1 次弃牌 +2 倍率；剩余 0 不生效', () => {
    expect(score(PAIR, { jokers: [j('abiding-light')], discardsLeft: 2 }).mult).toBe(6);
    expect(score(PAIR, { jokers: [j('abiding-light')], discardsLeft: 0 }).mult).toBe(2);
  });

  it('nurture-held-enchant-chips：养星——留牌阶段每张带附魔的留牌 +15 筹码；不带附魔不触发', () => {
    const held = [card(9, 'clubs', 3, { enh: 'ember-core' }), card(2, 'hearts', 4, { enh: 'glass' }), card(3, 'spades', 5)];
    expect(score(PAIR, { jokers: [j('nurture')], held }).chips).toBe(20 + 30);
    expect(score(PAIR, { jokers: [j('nurture')], held: [card(9, 'clubs', 3), card(2, 'hearts', 4)] }).chips).toBe(20);
  });

  it('all-adorned-every-enchant：全饰——打出的牌全部带附魔 ×2；单张带附魔视为满足；被禁用的牌仍计入；任一不带附魔不生效', () => {
    expect(score([card(5, 'clubs', 1, { enh: 'iron-star' }), card(5, 'diamonds', 2, { enh: 'iron-star' })], { jokers: [j('all-adorned')] }).mult).toBe(4);
    expect(score([card(5, 'clubs', 1, { enh: 'iron-star' })], { jokers: [j('all-adorned')] }).mult, '单张带附魔').toBe(2);
    expect(score([card(5, 'clubs', 1, { enh: 'iron-star' }), card(5, 'diamonds', 2)], { jokers: [j('all-adorned')] }).mult).toBe(2);
    // 黯金禁用方片：5♦（带附魔）被禁用不计分，但仍计入「打出的牌」→ 两张都带附魔 → 触发；牌型仍是一对（基础倍率 2）×2 = 4
    const r = score([card(5, 'clubs', 1, { enh: 'iron-star' }), card(5, 'diamonds', 2, { enh: 'iron-star' })], { jokers: [j('all-adorned')], bossId: 'dim-gold' });
    expect(r.mult).toBe(4);
    // 黯金下 5♦ 不带附魔：被禁用但仍计入 → 不触发
    expect(score([card(5, 'clubs', 1, { enh: 'iron-star' }), card(5, 'diamonds', 2)], { jokers: [j('all-adorned')], bossId: 'dim-gold' }).mult).toBe(2);
  });

  it('celestial-pivot-bonuses：辰枢——手牌上限 8 + 1 = 9、每轮出牌 4 + 1 = 5；与行吟叠加 11 / 4（+1 −1）', () => {
    expect(handSizeFor([j('celestial-pivot')], null)).toBe(9);
    expect(handsPerRoundFor([j('celestial-pivot')], null)).toBe(5);
    expect(handSizeFor([j('celestial-pivot', 1), j('minstrel', 2)], null)).toBe(11);
    expect(handsPerRoundFor([j('celestial-pivot', 1), j('minstrel', 2)], null)).toBe(4);
    expect(jokerModifiers([j('celestial-pivot')])).toMatchObject({ handSizeBonus: 1, handsPerRoundBonus: 1 });
  });

  it('starcrown-edition-xmult：星冕——每张带星印的计分牌 ×1.5，多张各乘一次；无星印不触发', () => {
    // 用只加筹码的霜印，倍率只受星冕影响
    expect(score([card(5, 'clubs', 1, { ed: 'frost-mark' }), card(5, 'diamonds', 2)], { jokers: [j('starcrown')] }).mult).toBe(3);
    expect(score([card(5, 'clubs', 1, { ed: 'frost-mark' }), card(5, 'diamonds', 2, { ed: 'frost-mark' })], { jokers: [j('starcrown')] }).mult).toBe(4.5);
    expect(score(PAIR, { jokers: [j('starcrown')] }).mult).toBe(2);
  });

  it('nightfall-zero-discards-xmult：尽夜——本轮剩余弃牌为 0 时 ×2；>0 不生效', () => {
    expect(score(PAIR, { jokers: [j('nightfall')], discardsLeft: 0 }).mult).toBe(4);
    expect(score(PAIR, { jokers: [j('nightfall')], discardsLeft: 1 }).mult).toBe(2);
  });
});

describe('新星蚀效果与候选池 [req:game-rules#regular-boss-blind-effects] [req:game-rules#wildcard-suit-semantics]', () => {
  it('ink-eclipse-bans-black-suits：墨蚀——黑桃与梅花禁用（仍参与牌型、不计分）；万华亦禁用；红桃 / 方片正常', () => {
    expect(isCardDebuffed(card(1, 'spades', 1), 'ink-eclipse', [], false)).toBe(true);
    expect(isCardDebuffed(card(1, 'clubs', 1), 'ink-eclipse', [], false)).toBe(true);
    expect(isCardDebuffed(card(1, 'spades', 1, { enh: 'myriad' }), 'ink-eclipse', [], false)).toBe(true);
    expect(isCardDebuffed(card(1, 'hearts', 1), 'ink-eclipse', [], false)).toBe(false);
    expect(isCardDebuffed(card(1, 'diamonds', 1), 'ink-eclipse', [], false)).toBe(false);
    const r = score([...PAIR, card(3, 'spades', 3), card(2, 'hearts', 4)], { bossId: 'ink-eclipse' });
    expect(r.handType).toBe('pair');
    expect(r.chips, '5♣ 与 3♠ 被禁用：只剩基础 10 + 5♦').toBe(15);
    expect(r.score).toBe(30);
  });

  it('even-eclipse-bans-even-ranks：偶蚀——偶数点数 2/4/6/8/10 禁用（仍参与牌型、不计分）；A/3/5/7/9 与人头牌正常', () => {
    for (const rank of [2, 4, 6, 8, 10]) expect(isCardDebuffed(card(rank, 'clubs', 1), 'even-eclipse', [], false), String(rank)).toBe(true);
    for (const rank of [14, 3, 5, 7, 9, 11, 12, 13]) expect(isCardDebuffed(card(rank, 'clubs', 1), 'even-eclipse', [], false), String(rank)).toBe(false);
    const r = score([card(4, 'clubs', 1), card(4, 'diamonds', 2), card(3, 'spades', 3)], { bossId: 'even-eclipse' });
    expect(r.handType).toBe('pair');
    expect(r.chips).toBe(10);
    expect(score(PAIR, { bossId: 'even-eclipse' }).chips, '5 不受影响').toBe(20);
  });

  it('brief-day-two-hands：短昼——出牌次数固定 2（回环 / 续战券 / 行吟 / 辰枢均不计入）；目标分数 ×2', () => {
    expect(handsPerRoundFor([], 'brief-day')).toBe(2);
    expect(handsPerRoundFor([j('minstrel', 1), j('celestial-pivot', 2)], 'brief-day', ['extended-battle'], 'loop')).toBe(2);
    expect(handsPerRoundFor([j('celestial-pivot')], null), '无短昼时辰枢仍 +1').toBe(5);
    const base = nr('brief-day');
    const s = { ...base, bossId: 'brief-day' as const };
    expect(targetScore({ ...s, blindIndex: 0 })).toBe(300);
    expect(targetScore({ ...s, blindIndex: 1 })).toBe(450);
    expect(targetScore({ ...s, blindIndex: 2 })).toBe(600);
  });

  it('brief-day-time-extend-works：短昼下续时仍可用：剩余出牌 2 → 3', () => {
    const run = roundWithHand([card(5, 'clubs', 1)], 'brief-day', 2, 3);
    const withInstr = withCard(run, 'time-extend');
    const r = useConsumable(withInstr, withInstr.instruments[0]!.uid, []);
    expect(r.ok && r.state.handsLeft).toBe(3);
  });

  it('severed-flow-one-discard：断流——弃牌次数固定 1（回旋券 / 余裕牌组 / 长夜均不计入）', () => {
    expect(discardsPerRoundFor([], 'severed-flow')).toBe(1);
    expect(discardsPerRoundFor([], 'severed-flow', ['returning-spin'], 'margin', 'long-night')).toBe(1);
    expect(discardsPerRoundFor([], null, ['returning-spin'], 'margin', 'long-night'), '无断流时各修正照常叠加').toBe(4);
    expect(discardsPerRoundFor([], 'silent-echo', ['returning-spin']), '绝响仍为 0').toBe(0);
  });

  it('severed-flow-star-return-works：断流下回星仍可用：剩余弃牌 1 → 2；绝响下仍拒绝且不消耗', () => {
    const run = withCard(roundWithHand([card(5, 'clubs', 1)], 'severed-flow', 4, 1), 'star-return');
    const r = useConsumable(run, run.instruments[0]!.uid, []);
    expect(r.ok && r.state.discardsLeft).toBe(2);
    const echo = withCard(roundWithHand([card(5, 'clubs', 1)], 'silent-echo', 4, 0), 'star-return');
    const rejected = useConsumable(echo, echo.instruments[0]!.uid, []);
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) {
      // 拒绝时不消耗星仪、不改弃牌次数与 RNG
      expect(rejected.state.instruments).toHaveLength(1);
      expect(rejected.state.discardsLeft).toBe(0);
      expect(rejected.state.rngState).toBe(echo.rngState);
    }
  });

  it('候选池 [req:game-rules#boss-blind-selection] [req:game-rules#endless-mode]：底注 1 共 10（含红蚀、墨蚀）、底注 2 共 18（含偶蚀）、底注 3 起共 22（含短昼、断流）；底注 8 终局 5；底注 9 起只从 22 个常规选', () => {
    expect(bossCandidates(1)).toHaveLength(10);
    expect(bossCandidates(1)).toEqual(expect.arrayContaining(['red-eclipse', 'ink-eclipse']));
    expect(bossCandidates(1)).not.toEqual(expect.arrayContaining(['even-eclipse', 'brief-day', 'severed-flow']));
    expect(bossCandidates(2)).toHaveLength(18);
    expect(bossCandidates(2)).toEqual(expect.arrayContaining(['even-eclipse']));
    expect(bossCandidates(2)).not.toEqual(expect.arrayContaining(['brief-day', 'severed-flow']));
    for (const a of [3, 4, 5, 6, 7]) {
      expect(bossCandidates(a)).toHaveLength(22);
      expect(bossCandidates(a)).toEqual(expect.arrayContaining(['brief-day', 'severed-flow']));
    }
    expect(bossCandidates(8)).toHaveLength(5);
    for (const a of [9, 12]) {
      const c = bossCandidates(a);
      expect(c).toHaveLength(22);
      expect(c.every((id) => !bossDef(id).isFinal), '无尽不出现终局').toBe(true);
    }
  });
});

describe('新星仪效果 [req:game-rules#star-oracle-cards] [req:game-rules#star-mutation-cards]', () => {
  it('gilded-frost-composite：霜金——附魔岁金 + 星印霜印', () => {
    const run = withCard(roundWithHand([card(5, 'clubs', 1)]), 'gilded-frost');
    const r = useConsumable(run, run.instruments[0]!.uid, [1]);
    expect(r.ok && r.state.hand[0]).toMatchObject({ enh: 'gold-year', ed: 'frost-mark' });
  });

  it('iron-flame-composite：铁焰——附魔铁星 + 星印焰印；只能选 1 张，选 2 张被拒且不改状态', () => {
    const run = withCard(roundWithHand([card(5, 'clubs', 1), card(9, 'spades', 2)]), 'iron-flame');
    const r = useConsumable(run, run.instruments[0]!.uid, [2]);
    expect(r.ok && r.state.hand[1]).toMatchObject({ enh: 'iron-star', ed: 'flame-mark' });
    const two = useConsumable(run, run.instruments[0]!.uid, [1, 2]);
    expect(two.ok).toBe(false);
    expect(two.state.hand.map((c) => c.enh)).toEqual([undefined, undefined]);
    expect(two.state.instruments).toHaveLength(1);
  });

  it('glass-frost-composite：璃霜——附魔琉璃 + 星印霜印', () => {
    const run = withCard(roundWithHand([card(5, 'clubs', 1)]), 'glass-frost');
    const r = useConsumable(run, run.instruments[0]!.uid, [1]);
    expect(r.ok && r.state.hand[0]).toMatchObject({ enh: 'glass', ed: 'frost-mark' });
  });

  it('flamehue-composite：焰彩——附魔流彩 + 星印焰印', () => {
    const run = withCard(roundWithHand([card(5, 'clubs', 1)]), 'flamehue');
    const r = useConsumable(run, run.instruments[0]!.uid, [1]);
    expect(r.ok && r.state.hand[0]).toMatchObject({ enh: 'flow-tint', ed: 'flame-mark' });
  });

  it('flow-weave-two-targets：流衣——1–2 张附魔流彩；每个目标按点选顺序各随机一次星印（霜 / 焰 / 虹之一），同种子可复现，手牌与牌组一致', () => {
    const hand = [card(5, 'clubs', 1), card(9, 'spades', 2), card(3, 'hearts', 3)];
    const a = useConsumable(withCard(roundWithHand(hand), 'flow-weave'), 1, [1, 2]);
    const b = useConsumable(withCard(roundWithHand(hand), 'flow-weave'), 1, [1, 2]);
    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;
    for (const c of a.state.hand.slice(0, 2)) {
      expect(c.enh).toBe('flow-tint');
      expect(EDITIONS).toContain(c.ed);
    }
    expect(a.state.hand[0]!.ed).toBe(b.state.hand[0]!.ed);
    expect(a.state.hand[1]!.ed).toBe(b.state.hand[1]!.ed);
    // 每个目标恰好消耗 1 个随机数：赋值与最终 rngState 等于用同一种子新建 Rng 依次取数
    const want = new Rng(withCard(roundWithHand(hand), 'flow-weave').rngState);
    expect(a.state.hand.map((c) => c.ed).slice(0, 2)).toEqual([want.pick(EDITIONS), want.pick(EDITIONS)]);
    expect(a.state.rngState).toBe(want.state);
    // 同一张牌在牌组里的副本星印与手牌一致（下一轮洗牌后不会变）
    for (const uid of [1, 2]) expect(a.state.deck.find((c) => c.uid === uid)!.ed).toBe(a.state.hand.find((c) => c.uid === uid)!.ed);
    expect(a.state.hand[2]!.enh).toBeUndefined();
    expect(a.state.hand[2]!.ed).toBeUndefined();
    expect(a.state.instruments).toHaveLength(0);
    const one = useConsumable(withCard(roundWithHand(hand), 'flow-weave'), 1, [2]);
    expect(one.ok && one.state.hand[1]!.enh).toBe('flow-tint');
    expect(one.ok && one.state.hand[0]!.enh).toBeUndefined();
    // 只选 1 张时只消耗 1 个随机数，且拿到的是第 1 个随机
    const wantOne = new Rng(withCard(roundWithHand(hand), 'flow-weave').rngState);
    expect(one.ok && one.state.hand[1]!.ed).toBe(wantOne.pick(EDITIONS));
    expect(one.ok && one.state.rngState).toBe(wantOne.state);
  });

  it('star-offering-remove-and-pay：献星——从牌组移除并获得 $5；牌组仅剩 1 张时拒绝且不改状态', () => {
    const run = withCard(roundWithHand([card(5, 'clubs', 1), card(9, 'spades', 2)]), 'star-offering');
    const before = run.deck.length;
    const r = useConsumable(run, run.instruments[0]!.uid, [1]);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.state.money).toBe(run.money + 5);
      expect(r.state.deck.length).toBe(before - 1);
      expect(r.state.deck.some((c) => c.uid === 1)).toBe(false);
      expect(r.state.hand.some((c) => c.uid === 1)).toBe(false);
      expect(r.state.instruments).toHaveLength(0);
    }
    const solo = { ...withCard(roundWithHand([card(5, 'clubs', 1)]), 'star-offering'), deck: [card(5, 'clubs', 1)], drawPile: [], discardPile: [] };
    const rejected = useConsumable(solo, solo.instruments[0]!.uid, [1]);
    expect(rejected.ok).toBe(false);
    expect(rejected.state.deck).toHaveLength(1);
    expect(rejected.state.money).toBe(solo.money);
    expect(rejected.state.instruments).toHaveLength(1);
  });

  it('iron-weave-two-targets：铁衣——1–2 张附魔铁星；每个目标按点选顺序各随机一次星印，同种子可复现，手牌与牌组一致', () => {
    const hand = [card(5, 'clubs', 1), card(9, 'spades', 2)];
    const a = useConsumable(withCard(roundWithHand(hand), 'iron-weave'), 1, [1, 2]);
    const b = useConsumable(withCard(roundWithHand(hand), 'iron-weave'), 1, [1, 2]);
    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;
    for (const c of a.state.hand) {
      expect(c.enh).toBe('iron-star');
      expect(EDITIONS).toContain(c.ed);
    }
    expect(a.state.hand.map((c) => c.ed)).toEqual(b.state.hand.map((c) => c.ed));
    const want = new Rng(withCard(roundWithHand(hand), 'iron-weave').rngState);
    expect(a.state.hand.map((c) => c.ed)).toEqual([want.pick(EDITIONS), want.pick(EDITIONS)]);
    expect(a.state.rngState).toBe(want.state);
    // 改变点选顺序按新顺序消耗：先点 2 再点 1，uid 2 拿第 1 个随机、uid 1 拿第 2 个
    const swapped = useConsumable(withCard(roundWithHand(hand), 'iron-weave'), 1, [2, 1]);
    const [first, second] = a.state.hand.map((c) => c.ed) as [string, string];
    expect(swapped.ok && swapped.state.hand.map((c) => c.ed)).toEqual([second, first]);
    for (const uid of [1, 2]) expect(a.state.deck.find((c) => c.uid === uid)!.ed).toBe(a.state.hand.find((c) => c.uid === uid)!.ed);
    const one = useConsumable(withCard(roundWithHand(hand), 'iron-weave'), 1, [2]);
    expect(one.ok && [one.state.hand[0]!.enh, one.state.hand[1]!.enh]).toEqual([undefined, 'iron-star']);
  });

  it('glassflame-composite：璃焰——附魔琉璃 + 星印焰印', () => {
    const run = withCard(roundWithHand([card(5, 'clubs', 1)]), 'glassflame');
    const r = useConsumable(run, run.instruments[0]!.uid, [1]);
    expect(r.ok && r.state.hand[0]).toMatchObject({ enh: 'glass', ed: 'flame-mark' });
  });
});
