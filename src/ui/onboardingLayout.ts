/** 引导面板的位置：顶栏下方（手机）/ 顶部（桌面），或底部 */
export type PanelPos = 'top' | 'bottom';
export interface VerticalSpan {
  top: number;
  bottom: number;
}

/**
 * 引导面板避让高亮目标（v0.8 V8-08）：目标在屏幕上半部 → 面板放到底部，否则放到顶部。
 * 固定定位的面板不占文档流，选与目标相反的一侧最不容易遮挡。
 */
export function onboardingPanelPos(targetCenterY: number, viewportHeight: number): PanelPos {
  return targetCenterY < viewportHeight / 2 ? 'bottom' : 'top';
}

/**
 * 把目标滚到不被面板遮挡、且完整可见所需的滚动量（正数向下滚）；已经满足时为 0。
 * 被面板挡住时滚到「面板之外的区域」居中；只是出了视口时滚到屏幕居中。
 */
export function onboardingScrollDelta(target: VerticalSpan, panel: VerticalSpan | null, viewportHeight: number): number {
  const height = target.bottom - target.top;
  if (panel && target.top < panel.bottom && target.bottom > panel.top) {
    const panelAtTop = panel.top <= viewportHeight / 2;
    const freeTop = panelAtTop ? panel.bottom : 0;
    const freeBottom = panelAtTop ? viewportHeight : panel.top;
    const desiredTop = freeTop + Math.max(0, (freeBottom - freeTop - height) / 2);
    return target.top - desiredTop;
  }
  if (target.top < 0 || target.bottom > viewportHeight) {
    return target.top - (viewportHeight - height) / 2;
  }
  return 0;
}
