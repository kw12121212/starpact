// 星蚀（Boss 盲注）效果与选取；手牌上限 / 每轮出牌与弃牌次数的修正（契符 + 星券 + 星蚀）。
import type { BossId, Card, DeckId, OwnedJoker, RunState, StakeId, VoucherId } from './types';
import { hasSuit } from './cardMods';
import { isFace } from './cards';
import { BOSSES, bossDef } from '../content/bosses';
import { anteBase, blindDef, FINAL_ANTE, FINAL_BOSS_REWARD } from '../content/antes';
import { DISCARDS_PER_ROUND, HAND_SIZE, HANDS_PER_ROUND } from '../content/constants';
import { Rng } from './rng';
import { jokerModifiers } from './jokers';
import { stakeModifiers, deckModifiers } from '../content/decks';

/** 花色禁用类星蚀（红蚀禁用两种红色花色） */
const SUIT_DEBUFF_LIST: Partial<Record<BossId, readonly Card['suit'][]>> = {
  'flame-sever': ['hearts'],
  'dim-gold': ['diamonds'],
  'withered-vine': ['clubs'],
  'black-thorn': ['spades'],
  'red-eclipse': ['hearts', 'diamonds'],
};

export function isCardDebuffed(
  card: Card,
  bossId: BossId | null,
  playedThisAnte: readonly number[],
  shadowFrondActive: boolean,
): boolean {
  if (shadowFrondActive) return true;
  if (bossId === null) return false;
  // 万华视为四种花色：被任一花色星蚀禁用（红蚀同时禁红桃与方片）
  for (const suit of SUIT_DEBUFF_LIST[bossId] ?? []) {
    if (hasSuit(card, suit)) return true;
  }
  if (bossId === 'old-scar' && playedThisAnte.includes(card.uid)) return true;
  // 暗灯：所有 J/Q/K 禁用（仍参与牌型判定，不计分）
  if (bossId === 'dark-lamp' && isFace(card)) return true;
  return false;
}

/** 当前正在进行的 Boss（仅 Boss 盲注时有值；小盲/大盲为 null） */
export function activeBossId(state: Pick<RunState, 'blindIndex' | 'bossId'>): BossId | null {
  return state.blindIndex === 2 ? state.bossId : null;
}

/** 当前盲注目标分数 */
export function targetScore(state: Pick<RunState, 'ante' | 'blindIndex' | 'bossId'>): number {
  const base = anteBase(state.ante);
  const blind = blindDef(state.blindIndex);
  if (state.blindIndex === 2) {
    return base * bossDef(state.bossId).reqMult;
  }
  return base * blind.mult;
}

/** 当前盲注奖励（逆风难度：小盲 / 大盲各 −$1；星蚀与终局不变） */
export function blindReward(state: Pick<RunState, 'blindIndex' | 'bossId' | 'stakeId'>): number {
  if (state.blindIndex === 2) {
    return bossDef(state.bossId).isFinal ? FINAL_BOSS_REWARD : bossDef(state.bossId).reward;
  }
  return blindDef(state.blindIndex).reward + stakeModifiers(state.stakeId ?? 'standard').blindRewardBonus;
}

/** 手牌上限：基础 + 契符修正 + 星券修正（盈手券 +1）+ Boss 修正（星枷 −1、重枷 −2），最低 1 */
export function handSizeFor(jokers: readonly OwnedJoker[], bossId: BossId | null, vouchers: readonly VoucherId[] = []): number {
  const mods = jokerModifiers(jokers);
  const shackle = bossId === 'shackle' ? -1 : bossId === 'heavy-shackle' ? -2 : 0;
  const fullHand = vouchers.includes('full-hand') ? 1 : 0;
  return Math.max(1, HAND_SIZE + mods.handSizeBonus + shackle + fullHand);
}

/** 每轮出牌次数：银针固定 1；否则 max(1, 4 + 契符修正 + 续战券 +1 + 回环牌组 +1 − 难度修正) */
export function handsPerRoundFor(
  jokers: readonly OwnedJoker[],
  bossId: BossId | null,
  vouchers: readonly VoucherId[] = [],
  deckId: DeckId = 'base',
  stakeId: StakeId = 'standard',
): number {
  const mods = jokerModifiers(jokers);
  if (bossId === 'silver-pin') return 1;
  const extended = vouchers.includes('extended-battle') ? 1 : 0;
  return Math.max(
    1,
    HANDS_PER_ROUND + mods.handsPerRoundBonus + extended + deckModifiers(deckId).handsPerRoundBonus + stakeModifiers(stakeId).handsPerRoundBonus,
  );
}

/** 每轮弃牌次数：绝响固定 0；否则 max(1, 3 + 回旋券 +1 + 余裕牌组 +1 − 长夜难度 −1) */
export function discardsPerRoundFor(
  _jokers: readonly OwnedJoker[],
  bossId: BossId | null,
  vouchers: readonly VoucherId[] = [],
  deckId: DeckId = 'base',
  stakeId: StakeId = 'standard',
): number {
  if (bossId === 'silent-echo') return 0;
  const returning = vouchers.includes('returning-spin') ? 1 : 0;
  return Math.max(1, DISCARDS_PER_ROUND + returning + deckModifiers(deckId).discardsPerRoundBonus + stakeModifiers(stakeId).discardsPerRoundBonus);
}

/** 某底注可选的 Boss 候选：1–7 常规按 minAnte；8 终局；9 起（无尽）只从 18 个常规里选 */
export function bossCandidates(ante: number): BossId[] {
  if (ante === FINAL_ANTE) {
    return BOSSES.filter((b) => b.isFinal).map((b) => b.id);
  }
  return BOSSES.filter((b) => !b.isFinal && b.minAnte <= ante).map((b) => b.id);
}

/**
 * 选出本底注 Boss：在「最早出现底注 ≤ 当前底注」的候选中，
 * 只取本局出场次数最少的那批，再等概率随机选 1 个；被选中即出场次数 + 1。
 */
export function pickBoss(
  ante: number,
  appearances: Partial<Record<BossId, number>>,
  rng: Rng,
): BossId {
  const candidates = bossCandidates(ante);
  const minAppear = Math.min(...candidates.map((id) => appearances[id] ?? 0));
  const pool = candidates.filter((id) => (appearances[id] ?? 0) === minAppear);
  return rng.pick(pool);
}

export { anteBase, FINAL_ANTE, MAX_SAFE_ANTE_CAP } from '../content/antes';
