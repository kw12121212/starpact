/** 切屏判定用的最小状态形状（只读） */
export interface ScreenScrollState {
  screen: 'title' | 'game';
  run: { phase: string } | null;
}

/**
 * 「切屏时滚回顶部」用的键（v0.8 V8-11）：标题页一个键；局内按阶段各一个键——
 * 离开商店进入选盲页、选盲进入对局、结算进入商店等切屏时键变化，页面滚回顶部（当前盲注 / 目标可见）；
 * 同一阶段内（出牌、计分演出、开匣内的状态更新）键不变，不打断玩家当前的滚动位置。
 */
export function screenScrollKey(state: ScreenScrollState): string {
  if (state.screen !== 'game' || state.run === null) return 'title';
  return `game:${state.run.phase}`;
}
