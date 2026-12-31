// 契符效果钩子表：每张契符在计分流水线的固定阶段被调用。
// 禁用（绯心）与翻面（曜果）的契符由流水线决定是否调用，这里只定义效果。
import type { Card, ContributionSource, HandTypeId, JokerId, OwnedJoker, Rank, Suit } from './types';
import { chipValue, isEvenRank, isFace, isOddRank, SUITS } from './cards';
import { hasSuit } from './cardMods';
import { hasPair, hasThree } from './handEvaluator';
import type { ScoreAccumulator } from './scoring';

/** 独立契符阶段与计分牌阶段可见的上下文 */
export interface EffectContext {
  /** 打出的牌（按顺序） */
  played: readonly Card[];
  /** 留在手里的牌（按顺序） */
  held: readonly Card[];
  discardsLeft: number;
  /** 本回合此前已打出的牌型 */
  handTypesThisRound: readonly HandTypeId[];
  /** 本手牌型 */
  handType: HandTypeId;
  /** 本手牌型的当前等级 */
  handLevel: number;
  /** 本手牌型点数计数 */
  counts: ReadonlyMap<Rank, number>;
}

export type CardScoreHook = (
  acc: ScoreAccumulator,
  card: Card,
  ctx: EffectContext,
  joker: OwnedJoker,
) => void;

export type IndependentHook = (
  acc: ScoreAccumulator,
  ctx: EffectContext,
  joker: OwnedJoker,
) => void;

export interface JokerHooks {
  /** 计分牌阶段：每次计分牌触发时调用 */
  onCardScored?: CardScoreHook;
  /** 留牌阶段：每张未禁用的留牌调用 */
  onHeldCard?: CardScoreHook;
  /** 独立阶段：按契符顺序调用一次 */
  independent?: IndependentHook;
}

/** 非计分类修正 */
export interface JokerModifiers {
  handSizeBonus: number;
  handsPerRoundBonus: number;
  firstRerollFree: boolean;
}

function perScored(
  pred: (c: Card) => boolean,
  apply: (acc: ScoreAccumulator, source: ContributionSource) => void,
): JokerHooks {
  return {
    onCardScored: (acc, card, _ctx, joker) => {
      if (pred(card)) apply(acc, jokerSource(joker));
    },
  };
}

function bySuit(suit: Suit): (c: Card) => boolean {
  // 万华牌视为任一花色
  return (c) => hasSuit(c, suit);
}

/** 贡献明细里这条贡献来自哪张契符（界面按语言渲染名称） */
export function jokerSource(joker: OwnedJoker): ContributionSource {
  return { kind: 'joker', jokerId: joker.id };
}

const PLUS3MULT = (acc: ScoreAccumulator, source: ContributionSource) => acc.addMult(source, 3);

export const JOKER_HOOKS: Record<JokerId, JokerHooks> = {
  stardust: { independent: (acc, _ctx, j) => acc.addMult(jokerSource(j), 4) },
  gravel: { independent: (acc, _ctx, j) => acc.addChips(jokerSource(j), 50) },
  'twin-star': {
    independent: (acc, ctx, j) => {
      if (hasPair(ctx.counts)) acc.addMult(jokerSource(j), 8);
    },
  },
  'tri-glow': {
    independent: (acc, ctx, j) => {
      if (hasThree(ctx.counts)) acc.addMult(jokerSource(j), 12);
    },
  },
  prism: {
    independent: (acc, ctx, j) => {
      if (ctx.played.length <= 3) acc.addMult(jokerSource(j), 15);
    },
  },
  afterglow: {
    independent: (acc, ctx, j) => {
      if (ctx.discardsLeft === 0) acc.addMult(jokerSource(j), 15);
    },
  },
  'stockpile': {
    independent: (acc, ctx, j) => {
      if (ctx.discardsLeft > 0) acc.addChips(jokerSource(j), 30 * ctx.discardsLeft);
    },
  },
  // 溅射：由 jokerScoreFlags 处理（所有打出的牌都计分）
  spatter: {},
  'ember-heart': perScored(bySuit('hearts'), PLUS3MULT),
  'dusk-blade': perScored(bySuit('spades'), PLUS3MULT),
  gilt: perScored(bySuit('diamonds'), PLUS3MULT),
  'root-cudgel': perScored(bySuit('clubs'), PLUS3MULT),
  'even-cadence': perScored(isEvenRank, (acc, source) => acc.addMult(source, 4)),
  'odd-cadence': perScored(isOddRank, (acc, source) => acc.addChips(source, 31)),
  guise: perScored(isFace, (acc, source) => acc.addChips(source, 30)),
  grin: perScored(isFace, (acc, source) => acc.addMult(source, 5)),
  // 聚宝：回合末收入，见 economy.ts
  coffer: {},
  echo: {
    independent: (acc, ctx, j) => {
      if (ctx.handTypesThisRound.includes(ctx.handType)) acc.xmult(jokerSource(j), 3);
    },
  },
  'night-veil': {
    independent: (acc, ctx, j) => {
      // 留牌全为黑桃或梅花（万华可算作其中之一）且至少 1 张
      if (ctx.held.length >= 1 && ctx.held.every((c) => hasSuit(c, 'spades') || hasSuit(c, 'clubs'))) acc.xmult(jokerSource(j), 3);
    },
  },
  // 四芒、曲径：由 jokerScoreFlags 处理
  fourfold: {},
  byway: {},
  // 混沌：商店重摇价格，见 shop.ts
  mayhem: {},
  // 积存、九霄：回合末收入，见 economy.ts
  hoard: {},
  'nine-sky': {},
  'flower-vase': {
    independent: (acc, ctx, j) => {
      // 打出的牌含全部四种花色（万华可算作任一花色）
      if (SUITS.every((suit) => ctx.played.some((c) => hasSuit(c, suit)))) acc.xmult(jokerSource(j), 3);
    },
  },
  // 行吟：手牌上限与出牌次数修正，见 jokerModifiers
  minstrel: {},
  corona: {
    independent: (acc, ctx, j) => {
      if (hasPair(ctx.counts)) acc.xmult(jokerSource(j), 2);
    },
  },
  eclipse: {
    independent: (acc, ctx, j) => {
      if (hasThree(ctx.counts)) acc.xmult(jokerSource(j), 3);
    },
  },
  crown: {
    onHeldCard: (acc, card, _ctx, j) => {
      if (card.rank === 13) acc.xmult(jokerSource(j), 1.5);
    },
  },
  // 连章：由 jokerScoreFlags 处理（第一张计分牌额外触发 2 次）
  reprise: {},
  // —— v0.3 新增 ——
  // 润色：每张带附魔的计分牌 +20 筹码
  polish: perScored((c) => c.enh !== undefined && c.enh !== null, (acc, source) => acc.addChips(source, 20)),
  // 铭印：每张带星印的计分牌 +4 倍率
  inscription: perScored((c) => c.ed !== undefined && c.ed !== null, (acc, source) => acc.addMult(source, 4)),
  // 短章：打出的牌不超过 2 张时 +60 筹码
  'short-chapter': {
    independent: (acc, ctx, j) => {
      if (ctx.played.length <= 2) acc.addChips(jokerSource(j), 60);
    },
  },
  // 朝露：本回合首次有效计分出牌 +10 倍率（被读心拒绝的出牌不记入牌型记录，也不消耗首次机会）
  'dawn-dew': {
    independent: (acc, ctx, j) => {
      if (ctx.handTypesThisRound.length === 0) acc.addMult(jokerSource(j), 10);
    },
  },
  // 织星：本回合此前已打出至少 2 种不同牌型时 ×2
  'star-weave': {
    independent: (acc, ctx, j) => {
      if (new Set(ctx.handTypesThisRound).size >= 2) acc.xmult(jokerSource(j), 2);
    },
  },
  // 孤注：打出的牌恰好 1 张时 ×4
  'lone-stake': {
    independent: (acc, ctx, j) => {
      if (ctx.played.length === 1) acc.xmult(jokerSource(j), 4);
    },
  },
  // 星利：回合末收入，见 economy.ts
  'star-interest': {},
  // 共鸣：本次牌型当前等级 ≥3 时 ×3
  resonance: {
    independent: (acc, ctx, j) => {
      if (ctx.handLevel >= 3) acc.xmult(jokerSource(j), 3);
    },
  },
  // —— v0.7 新增 ——
  // 初光：本回合首次有效计分出牌 +30 筹码（被读心拒绝的出牌不计入牌型记录，也不消耗首次机会——同朝露）
  'first-light': {
    independent: (acc, ctx, j) => {
      if (ctx.handTypesThisRound.length === 0) acc.addChips(jokerSource(j), 30);
    },
  },
  // 七辰：每张计分的点数 7 牌 +40 筹码
  'seven-star': perScored((c) => c.rank === 7, (acc, source) => acc.addChips(source, 40)),
  // 藏星：留牌阶段每张带星印的留牌 +5 倍率
  'star-keeper': {
    onHeldCard: (acc, card, _ctx, j) => {
      if (card.ed !== undefined && card.ed !== null) acc.addMult(jokerSource(j), 5);
    },
  },
  // 双流：打出的牌同时含红桃与方片 ×2（万华视为任一花色，与花器同口径）
  'twin-flow': {
    independent: (acc, ctx, j) => {
      if (ctx.played.some((c) => hasSuit(c, 'hearts')) && ctx.played.some((c) => hasSuit(c, 'diamonds'))) acc.xmult(jokerSource(j), 2);
    },
  },
  // 异彩：本回合此前已打出至少 2 种不同牌型 +40 筹码
  'many-hues': {
    independent: (acc, ctx, j) => {
      if (new Set(ctx.handTypesThisRound).size >= 2) acc.addChips(jokerSource(j), 40);
    },
  },
  // 星穹：本手牌型当前等级 ≥3 +50 倍率
  'star-vault': {
    independent: (acc, ctx, j) => {
      if (ctx.handLevel >= 3) acc.addMult(jokerSource(j), 50);
    },
  },
  // —— v0.9 新增 ——
  // 落潮：本轮已无剩余弃牌时 +90 筹码
  'ebb-tide': {
    independent: (acc, ctx, j) => {
      if (ctx.discardsLeft === 0) acc.addChips(jokerSource(j), 90);
    },
  },
  // 拾烬：回合末收入，见 economy.ts
  'cinder-keep': {},
  // 星纹：每张带星印的计分牌 +25 筹码
  'star-etch': perScored((c) => c.ed !== undefined && c.ed !== null, (acc, source) => acc.addChips(source, 25)),
  // 流光：每张带附魔的计分牌 +2 倍率
  shimmer: perScored((c) => c.enh !== undefined && c.enh !== null, (acc, source) => acc.addMult(source, 2)),
  // 独色：打出的牌（含被禁用的牌）全部同一花色 +70 筹码；单张视为满足；万华视为任一花色
  'one-hue': {
    independent: (acc, ctx, j) => {
      const played = ctx.played;
      if (played.length >= 1 && SUITS.some((suit) => played.every((c) => hasSuit(c, suit)))) acc.addChips(jokerSource(j), 70);
    },
  },
  // 元辰：每张计分的 A 牌 +35 筹码
  zenith: perScored((c) => c.rank === 14, (acc, source) => acc.addChips(source, 35)),
  // 余音：本回合此前已打出同名牌型 +60 筹码
  afternote: {
    independent: (acc, ctx, j) => {
      if (ctx.handTypesThisRound.includes(ctx.handType)) acc.addChips(jokerSource(j), 60);
    },
  },
  // 守灯：手牌上限 +1，见 jokerModifiers
  lampkeeper: {},
  // 对影：打出的牌型恰为两对 ×2
  'twin-reflection': {
    independent: (acc, ctx, j) => {
      if (ctx.handType === 'two-pair') acc.xmult(jokerSource(j), 2);
    },
  },
  // 连珠：打出的牌型为顺子或同花顺 ×2
  'linked-pearls': {
    independent: (acc, ctx, j) => {
      if (ctx.handType === 'straight' || ctx.handType === 'straight-flush') acc.xmult(jokerSource(j), 2);
    },
  },
  // 长存：每剩余 1 次弃牌 +2 倍率
  'abiding-light': {
    independent: (acc, ctx, j) => {
      if (ctx.discardsLeft > 0) acc.addMult(jokerSource(j), 2 * ctx.discardsLeft);
    },
  },
  // 养星：留牌阶段每张带附魔的留牌 +15 筹码
  nurture: {
    onHeldCard: (acc, card, _ctx, j) => {
      if (card.enh !== undefined && card.enh !== null) acc.addChips(jokerSource(j), 15);
    },
  },
  // 全饰：打出的牌（含被禁用的牌）全部带附魔 ×2；单张带附魔视为满足
  'all-adorned': {
    independent: (acc, ctx, j) => {
      const played = ctx.played;
      if (played.length >= 1 && played.every((c) => c.enh !== undefined && c.enh !== null)) acc.xmult(jokerSource(j), 2);
    },
  },
  // 辰枢：手牌上限 +1、每轮出牌次数 +1，见 jokerModifiers
  'celestial-pivot': {},
  // 星冕：每张带星印的计分牌 ×1.5
  starcrown: perScored((c) => c.ed !== undefined && c.ed !== null, (acc, source) => acc.xmult(source, 1.5)),
  // 尽夜：本轮已无剩余弃牌时 ×2
  nightfall: {
    independent: (acc, ctx, j) => {
      if (ctx.discardsLeft === 0) acc.xmult(jokerSource(j), 2);
    },
  },
};

export interface ScoreFlags {
  /** 溅射：所有打出的牌都参与计分 */
  spatter: boolean;
  /** 四芒：顺子与同花可由 4 张组成 */
  fourfold: boolean;
  /** 曲径：顺子允许跳过 1 个点数 */
  byway: boolean;
  /** 连章：第一张计分牌额外触发 2 次 */
  retriggerFirst: boolean;
}

export function activeJokers(jokers: readonly OwnedJoker[]): OwnedJoker[] {
  return jokers.filter((j) => !j.disabled);
}

export function hasJoker(jokers: readonly OwnedJoker[], id: JokerId): boolean {
  return activeJokers(jokers).some((j) => j.id === id);
}

/** 计分前的契符旗标（只看未禁用的契符） */
export function jokerScoreFlags(jokers: readonly OwnedJoker[]): ScoreFlags {
  const active = activeJokers(jokers);
  const has = (id: JokerId) => active.some((j) => j.id === id);
  return {
    spatter: has('spatter'),
    fourfold: has('fourfold'),
    byway: has('byway'),
    retriggerFirst: has('reprise'),
  };
}

/** 手牌上限与出牌次数等修正（只看未禁用的契符） */
export function jokerModifiers(jokers: readonly OwnedJoker[]): JokerModifiers {
  let handSizeBonus = 0;
  let handsPerRoundBonus = 0;
  let firstRerollFree = false;
  for (const j of activeJokers(jokers)) {
    if (j.id === 'minstrel') {
      handSizeBonus += 2;
      handsPerRoundBonus -= 1;
    } else if (j.id === 'lampkeeper') {
      handSizeBonus += 1;
    } else if (j.id === 'celestial-pivot') {
      handSizeBonus += 1;
      handsPerRoundBonus += 1;
    } else if (j.id === 'mayhem') {
      firstRerollFree = true;
    }
  }
  return { handSizeBonus, handsPerRoundBonus, firstRerollFree };
}

/** 每张计分牌的筹码（供流水线与测试复用） */
export function cardChips(card: Card): number {
  return chipValue(card);
}
