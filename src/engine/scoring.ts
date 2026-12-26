// 计分流水线（MVP 固定顺序）：
// 1) 出牌校验在 run.ts；2) 牌型判定与计分牌；3) 基础筹码/倍率（晶蚀减半向上取整）；
// 4) 计分牌从左到右逐张结算并触发计分牌契符；5) 留牌阶段；6) 独立契符从左到右；
// 7) 得分 = floor(筹码 × 倍率)。
import type {
  BossId,
  Card,
  ContributionSource,
  HandLevels,
  HandTypeId,
  OwnedJoker,
  ScoreContribution,
} from './types';
import { evaluateHand, rankCounts } from './handEvaluator';
import { cardsByUids, chipValue } from './cards';
import { handBase } from '../content/hands';
import { JOKER_HOOKS, jokerScoreFlags, activeJokers, type EffectContext } from './jokers';
import { isCardDebuffed } from './bosses';
import { applyCardMods, applyHeldCardMods } from './cardMods';
import { sourceLabelZh } from './contrib';

export interface ScoreContext {
  jokers: readonly OwnedJoker[];
  played: readonly Card[];
  /** 未打出的手牌（按顺序） */
  held: readonly Card[];
  discardsLeft: number;
  handTypesThisRound: readonly HandTypeId[];
  /** 12 个牌型的当前等级 */
  handLevels: HandLevels;
  playedThisAnte: readonly number[];
  /** 当前 Boss 盲注的星蚀；小盲/大盲为 null */
  bossId: BossId | null;
  shadowFrondActive: boolean;
}

export interface ScoreResult {
  handType: HandTypeId;
  scoringCardUids: number[];
  chips: number;
  mult: number;
  score: number;
  contributions: ScoreContribution[];
}

export class ScoreAccumulator {
  chips = 0;
  mult = 0;
  readonly contributions: ScoreContribution[] = [];

  /** 记录一条贡献并更新累计值；label 为 zh 兼容字段，source 供界面按语言渲染 */
  record(kind: ScoreContribution['kind'], source: ContributionSource, value: number): void {
    if (kind === 'chips') this.chips += value;
    else if (kind === 'mult') this.mult += value;
    else this.mult = this.mult * value;
    this.contributions.push({
      kind,
      label: sourceLabelZh(source),
      source,
      value,
      multAfter: this.mult,
      chipsAfter: this.chips,
    });
  }

  addChips(source: ContributionSource, value: number): void {
    if (value !== 0) this.record('chips', source, value);
  }

  addMult(source: ContributionSource, value: number): void {
    if (value !== 0) this.record('mult', source, value);
  }

  xmult(source: ContributionSource, factor: number): void {
    if (factor !== 1) this.record('xmult', source, factor);
  }
}

function debuffed(card: Card, ctx: ScoreContext): boolean {
  return isCardDebuffed(card, ctx.bossId, ctx.playedThisAnte, ctx.shadowFrondActive);
}

/** 基础筹码与倍率（按牌型等级）；晶蚀使两者各自 Math.ceil 减半，倍率最低 1 */
export function baseValues(handType: HandTypeId, level: number, bossId: BossId | null): { chips: number; mult: number } {
  const base = handBase(handType, level);
  if (bossId === 'crystal-etch') {
    return { chips: Math.ceil(base.chips / 2), mult: Math.max(1, Math.ceil(base.mult / 2)) };
  }
  return base;
}

/** 结算一手牌（不含出牌校验，校验在 run.ts） */
export function scoreHand(ctx: ScoreContext): ScoreResult {
  const flags = jokerScoreFlags(ctx.jokers);
  const evalRes = evaluateHand(ctx.played, flags);
  const counts = rankCounts(ctx.played);

  // 溅射：所有打出的牌都计分
  const scoringCards = flags.spatter
    ? [...ctx.played]
    : cardsByUids(ctx.played, evalRes.scoringCardUids);

  const acc = new ScoreAccumulator();
  const effectCtx: EffectContext = {
    played: ctx.played,
    held: ctx.held,
    discardsLeft: ctx.discardsLeft,
    handTypesThisRound: ctx.handTypesThisRound,
    handType: evalRes.handType,
    handLevel: ctx.handLevels[evalRes.handType],
    counts,
  };

  // 3) 基础值
  const base = baseValues(evalRes.handType, ctx.handLevels[evalRes.handType], ctx.bossId);
  const handSource: ContributionSource = { kind: 'hand', handType: evalRes.handType };
  acc.addChips(handSource, base.chips);
  acc.addMult(handSource, base.mult);

  // 4) 计分牌阶段：从左到右，每张触发 1 + 重触发 次
  const enabledJokers = activeJokers(ctx.jokers);
  scoringCards.forEach((card, index) => {
    const triggers = 1 + (flags.retriggerFirst && index === 0 ? 2 : 0);
    for (let t = 0; t < triggers; t++) {
      if (debuffed(card, ctx)) {
        acc.record('chips', { kind: 'card', rank: card.rank, suit: card.suit, mod: null, debuffed: true }, 0);
        continue;
      }
      acc.addChips({ kind: 'card', rank: card.rank, suit: card.suit, mod: null, debuffed: false }, chipValue(card));
      // 点数筹码 → 牌面附魔/星印（筹码 → 加性倍率 → 乘性倍率）→ 该牌的契符
      applyCardMods(acc, card);
      for (const joker of enabledJokers) {
        JOKER_HOOKS[joker.id].onCardScored?.(acc, card, effectCtx, joker);
      }
    }
  });

  // 5) 留牌阶段：手中未打出的牌从左到右
  for (const card of ctx.held) {
    if (debuffed(card, ctx)) continue;
    // 先结算该留牌自身的铁星，再触发留牌契符
    applyHeldCardMods(acc, card);
    for (const joker of enabledJokers) {
      JOKER_HOOKS[joker.id].onHeldCard?.(acc, card, effectCtx, joker);
    }
  }

  // 6) 独立契符阶段：按当前顺序从左到右（翻面仍生效，禁用跳过）
  for (const joker of enabledJokers) {
    JOKER_HOOKS[joker.id].independent?.(acc, effectCtx, joker);
  }

  return {
    handType: evalRes.handType,
    scoringCardUids: scoringCards.map((c) => c.uid),
    chips: acc.chips,
    mult: acc.mult,
    score: Math.floor(acc.chips * acc.mult),
    contributions: acc.contributions,
  };
}
