// 出牌演出的瞬态快照：只存在于内存（store），刷新 / 杀进程即消失。
// 引擎结算与自动存档仍在出牌那一刻发生；演出只是把「刚打出的牌」和旧总分留在界面上逐牌演示。
import type { Card, RunState } from '../engine/types';

export interface HandPresentation {
  /** 打出的牌（出牌前从手里取的快照，按点击顺序） */
  played: Card[];
  /** 出牌前的总分 */
  prevScore: number;
  /** 出牌前的剩余出牌次数 */
  prevHandsLeft: number;
  /** 结算后引擎已切到的阶段；有值时演出结束后先停留再进入结算 / 终局 */
  outcome: 'cashout' | 'defeat' | null;
}

/** 出牌前后的对局 → 演出快照；没有可展示的牌（例如被拒绝）时返回 null */
export function deriveHandPresentation(before: RunState, after: RunState, playedUids: readonly number[]): HandPresentation | null {
  const played = playedUids.map((uid) => before.hand.find((c) => c.uid === uid)).filter((c): c is Card => c !== undefined);
  if (played.length === 0) return null;
  const outcome = after.phase === 'cashout' ? 'cashout' : after.phase === 'defeat' ? 'defeat' : null;
  return { played, prevScore: before.roundScore, prevHandsLeft: before.handsLeft, outcome };
}

/**
 * 演出期间是否继续显示对局页：快照还在、且引擎已停在 round / 结算 / 终局三个阶段之一。
 * 挂在阶段路由之上：即使 run.phase 已切到 cashout / defeat，也先把这一手演完。
 */
export function presentationHoldsRound(presentation: HandPresentation | null, run: Pick<RunState, 'phase'> | null): boolean {
  if (!presentation || !run) return false;
  return run.phase === 'round' || run.phase === 'cashout' || run.phase === 'defeat';
}
