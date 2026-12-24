// 本局统计（只读选择器）
import type { RunState } from './types';

export interface RunSummary {
  seed: string;
  ante: number;
  blindsBeaten: number;
  bestHandScore: number;
}

export function runSummary(state: RunState): RunSummary {
  return {
    seed: state.seed,
    ante: state.ante,
    blindsBeaten: state.stats.blindsBeaten,
    bestHandScore: state.stats.bestHandScore,
  };
}
