/** 「最多只能选 5 张牌」轻提示的显示时长 */
export const LIMIT_HINT_MS = 1500;

/**
 * 选牌上限提示（v0.8 V8-16，修订 v05-ux-polish-p2-polish）：选满 5 张本身不提示；
 * 只有在已选满时又尝试选牌（第 6 张）才显示不占文档流的轻提示，LIMIT_HINT_MS 后自动消失。
 * attemptAt 是「尝试选牌」的时刻（毫秒）：没有尝试过、或已到时被调用方的定时器清掉时为 null，
 * 所以「是否显示」只看这两项，不依赖读取时钟。
 */
export function limitHintVisible(selectedCount: number, max: number, attemptAt: number | null): boolean {
  return selectedCount >= max && attemptAt !== null;
}

/**
 * 操作区占位提示（v0.8 V8-25）：只在还没出过牌、且一张牌都没选时提示「点击手牌选择」；
 * 已选牌后隐藏（出过牌后由上一手明细替代）。
 */
export function showsSelectCardsPlaceholder(selectedCount: number, hasLastHand: boolean): boolean {
  return !hasLastHand && selectedCount === 0;
}
