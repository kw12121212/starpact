/** 引导面板的位置：贴顶（手机：顶栏下方；桌面不用）或在目标正下方（手机）；桌面固定在底部 */
export type PanelPos = 'top' | 'below';
export interface VerticalSpan {
  top: number;
  bottom: number;
}

/** 面板与目标 / 视口边缘之间留的间距 */
export const PANEL_GAP = 8;

/**
 * 手机上面板的纵向位置（v0.8 V8-08）：默认贴在顶栏下方（defaultTop）；目标会被这个位置的面板挡住时，
 * 面板改放到目标正下方（top = 目标底边 + 间距）；放不下（面板超出视口）就仍贴顶，由滚动把目标让开。
 * 手机不把面板放到底部——底部是「开始对局」，引导不得压住它（v05 既有口径）。
 */
export function onboardingPanelTop(target: VerticalSpan, panelHeight: number, viewportHeight: number, defaultTop: number): { pos: PanelPos; top: number } {
  const covered = target.top < defaultTop + panelHeight + PANEL_GAP && target.bottom > defaultTop - PANEL_GAP;
  if (covered) {
    const below = target.bottom + PANEL_GAP;
    if (below + panelHeight <= viewportHeight - 12) return { pos: 'below', top: below };
  }
  return { pos: 'top', top: defaultTop };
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
