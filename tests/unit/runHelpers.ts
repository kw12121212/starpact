import type { BossId, CommandResult, ConsumableId, JokerId, RunState } from '../../src/engine/types';
import { newRun, playCards, selectBlind } from '../../src/engine/run';
import { targetScore } from '../../src/engine/bosses';
import { cards, ids } from './helpers';

export function must<T>(r: CommandResult<T>): RunState {
  if (!r.ok) throw new Error(`命令失败：${r.reason}`);
  return r.state;
}

/** 取命令结果的状态与返回值（失败即抛） */
export function mustValue<T>(r: CommandResult<T>): { state: RunState; value: T } {
  if (!r.ok) throw new Error(`命令失败：${r.reason}`);
  return r;
}

/** 直接持有若干星仪（uid 从 1 起） */
export function withInstruments(s: RunState, ids: readonly ConsumableId[]): RunState {
  return {
    ...s,
    instruments: ids.map((id, i) => ({ uid: i + 1, id })),
    instrumentCounter: ids.length,
  };
}

export function startRound(seed = 'STAR42', over: Partial<RunState> = {}): RunState {
  return { ...must(selectBlind(newRun(seed))), ...over };
}

/** 直接进入指定 Boss 的盲注 */
export function startBossRound(bossId: BossId, seed = 'STAR42', over: Partial<RunState> = {}): RunState {
  const base = newRun(seed);
  return { ...must(selectBlind({ ...base, blindIndex: 2, bossId })), ...over };
}

/** 换成固定手牌（按牌面取标准实例），并把这些牌从抽牌堆/弃牌堆移走、原手牌放回抽牌堆，保持无重复实例 */
export function withHand(s: RunState, hand: string): RunState {
  const wanted = cards(hand);
  const wantedUids = new Set(wanted.map((c) => c.uid));
  return {
    ...s,
    hand: wanted,
    drawPile: [...s.hand.filter((c) => !wantedUids.has(c.uid)), ...s.drawPile.filter((c) => !wantedUids.has(c.uid))],
    discardPile: s.discardPile.filter((c) => !wantedUids.has(c.uid)),
  };
}

export function withJokers(s: RunState, ids: readonly JokerId[]): RunState {
  return {
    ...s,
    jokers: ids.map((id, i) => ({ uid: i + 1, id, disabled: false, faceDown: false })),
    uidCounter: ids.length,
  };
}

export const HAND = '5c 5d 3s 2h 9c Jd 2c 3h';

/** 距门槛只差 1 分 */
export function nearlyWon(s: RunState): RunState {
  return { ...s, roundScore: targetScore(s) - 1 };
}

/**
 * 用固定手牌打出含一对的 5 张牌击败当前盲注（满足读心 5 张、不依赖青铃强制牌）。
 * 返回进入 cashout 的状态。
 */
export function winBlind(s: RunState): RunState {
  const ready = withHand({ ...nearlyWon(s), forcedCardUid: null }, HAND);
  return must(playCards(ready, ids('5c 5d 3s 2h 9c')));
}

export function clone(s: RunState): RunState {
  return JSON.parse(JSON.stringify(s)) as RunState;
}
