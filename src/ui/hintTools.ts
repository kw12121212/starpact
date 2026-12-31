// 提示助手（v06）：纯只读派生——只读 run，不改选中 / RNG / 存档 / 计分 / 结果。
// 枚举当前手牌的全部 1–5 张子集（8 张 218 个、11 张 1023 个、13 张 2379 个），用引擎现有的 evaluateHand + jokerScoreFlags + baseValues
// 算基础「筹码 × 倍率」，按基础分列出全部牌型、给出推荐与建议高亮的牌；遵守读心 / 青铃星蚀约束。
// v0.9（守灯 / 辰枢把手牌上限抬到 13）：子集上限由 11 提到 13，12 / 13 张不再返回空。
import type { Card, HandTypeId, RunState } from '../engine/types';
import { evaluateHand } from '../engine/handEvaluator';
import { jokerScoreFlags } from '../engine/jokers';
import { baseValues } from '../engine/scoring';
import { activeBossId, isCardDebuffed } from '../engine/bosses';
import { HANDS } from '../content/hands';

export const MAX_PLAY = 5;
/** 提示助手能枚举的手牌上限（13 = 基础 8 + 行吟 2 + 盈手券 1 + 守灯 1 + 辰枢 1；超过时安全返回空） */
export const HINT_MAX_CARDS = 13;

/** 牌型固定顺序（内容表顺序），同分时的确定序 */
export const HAND_TYPE_ORDER: readonly HandTypeId[] = HANDS.map((h) => h.id);

export interface HintCandidate {
  handType: HandTypeId;
  /** 基础筹码 × 倍率（baseValues：含当前牌型等级与本底注星蚀的基础修正） */
  chips: number;
  mult: number;
  /** 基础分 = chips × mult */
  score: number;
  /** 组成该牌型的一组牌（手牌顺序） */
  uids: number[];
}

export interface HintResult {
  /** 当前手牌能组成的全部不同牌型（每种取基础分最高的一组），按基础分降序、同分按牌型顺序 */
  candidates: HintCandidate[];
  /** 推荐牌型 = 基础分最高者 */
  recommendation: HintCandidate | null;
  /** 建议高亮的牌 uid（推荐牌型的那一组）；青铃时必含强制牌 */
  highlight: number[];
  /** 当前已选 1–5 张的牌型与基础值（只读参考，不影响推荐） */
  selected: HintCandidate | null;
  /** 存在会改变实际得分的修正（契符 / 星蚀 / 附魔 / 星印 / 禁用牌）：面板标注「按基础值」 */
  baseOnly: boolean;
  /** 读心生效且手牌不足 5 张：不推荐，并提示不足 5 张得 0 分 */
  mindReadShort: boolean;
}

/** 是否存在会改变实际得分的修正 */
export function hintHasAdjustments(run: RunState): boolean {
  const boss = activeBossId(run);
  if (run.jokers.length > 0 || boss !== null) return true;
  return run.hand.some((c) => !!c.enh || !!c.ed || isCardDebuffed(c, boss, run.playedThisAnte, run.shadowFrondActive));
}

const uidKey = (uids: readonly number[]): string => [...uids].sort((a, b) => a - b).join(',');

/** 候选比较：基础分高者优先；同分取牌更少者（少打闲牌），再同取 uid 序列字典序更小者（确定性） */
function better(next: HintCandidate, current: HintCandidate | undefined): boolean {
  if (!current) return true;
  if (next.score !== current.score) return next.score > current.score;
  if (next.uids.length !== current.uids.length) return next.uids.length < current.uids.length;
  return uidKey(next.uids) < uidKey(current.uids);
}

function candidate(run: RunState, cards: readonly Card[], boss: ReturnType<typeof activeBossId>): HintCandidate {
  const flags = jokerScoreFlags(run.jokers);
  const { handType } = evaluateHand(cards, flags);
  const { chips, mult } = baseValues(handType, run.handLevels[handType], boss);
  return { handType, chips, mult, score: chips * mult, uids: cards.map((c) => c.uid) };
}

export function computeHint(run: RunState, selectedUids: readonly number[]): HintResult {
  const boss = activeBossId(run);
  const hand = run.hand;
  const n = hand.length;
  const forced = run.forcedCardUid;
  const forcedIdx = forced === null ? -1 : hand.findIndex((c) => c.uid === forced);
  const mindRead = boss === 'mind-read';
  // 读心生效且手牌 ≥5 张：只采用 5 张子集；手牌 <5 张：不推荐
  const onlyFive = mindRead && n >= 5;
  const mindReadShort = mindRead && n < 5;

  const best = new Map<HandTypeId, HintCandidate>();
  if (!mindReadShort && n >= 1 && n <= HINT_MAX_CARDS) {
    for (let mask = 1; mask < 1 << n; mask++) {
      let size = 0;
      for (let m = mask; m; m &= m - 1) size += 1; // popcount
      if (size > MAX_PLAY) continue;
      if (onlyFive && size !== 5) continue;
      if (forcedIdx >= 0 && !(mask & (1 << forcedIdx))) continue;
      const cards: Card[] = [];
      for (let i = 0; i < n; i++) if (mask & (1 << i)) cards.push(hand[i]!);
      const c = candidate(run, cards, boss);
      const cur = best.get(c.handType);
      if (better(c, cur)) best.set(c.handType, c);
    }
  }
  const candidates = [...best.values()].sort((a, b) => b.score - a.score || HAND_TYPE_ORDER.indexOf(a.handType) - HAND_TYPE_ORDER.indexOf(b.handType));
  const recommendation = candidates[0] ?? null;

  const inHand = new Set(hand.map((c) => c.uid));
  const sel = selectedUids.filter((uid) => inHand.has(uid));
  const selected = sel.length >= 1 && sel.length <= MAX_PLAY && new Set(sel).size === sel.length
    ? candidate(run, sel.map((uid) => hand.find((c) => c.uid === uid)!), boss)
    : null;

  return {
    candidates,
    recommendation,
    highlight: recommendation ? [...recommendation.uids] : [],
    selected,
    baseOnly: hintHasAdjustments(run),
    mindReadShort,
  };
}
