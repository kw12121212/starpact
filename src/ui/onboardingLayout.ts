/** 引导面板的位置：贴顶（手机：顶栏下方；桌面不用）或在目标正下方（手机）；桌面固定在底部 */
export type PanelPos = 'top' | 'below';
export interface VerticalSpan {
  top: number;
  bottom: number;
}

/** 面板与目标 / 视口边缘之间留的间距 */
export const PANEL_GAP = 8;

/** 视口里被吸顶 / 吸底元素占掉、目标与面板都不该落进去的高度 */
export interface ViewportInsets {
  top: number;
  bottom: number;
}
export const NO_INSETS: ViewportInsets = { top: 0, bottom: 0 };

/**
 * 多个高亮目标（v0.9 R-02：第 3 步同时高亮契符与星仪两个区域）合成一个纵向跨度：并集。
 * 面板要避开并集、滚动要让并集整体进视口——两个区域都要满足，不能只算第一个。
 */
export function unionSpan(targets: readonly VerticalSpan[]): VerticalSpan | null {
  if (targets.length === 0) return null;
  let top = Infinity;
  let bottom = -Infinity;
  for (const t of targets) {
    if (t.top < top) top = t.top;
    if (t.bottom > bottom) bottom = t.bottom;
  }
  return { top, bottom };
}

/** 滚动停稳的等待上限（旧内核无 scrollend 时的定长兜底；平滑滚动一般 300–500ms） */
export const SCROLL_SETTLE_MS = 450;

/**
 * 顶栏底边 → 面板的顶部起点（fix-v08-reverify N-01）：页面下滚后顶栏可能已经滚出屏幕，底边是负数；
 * 面板是 fixed 定位，直接拿它当 top 会整块跑到视口上方（铁匠实测 −103 ~ −246，文字和按钮都看不到）。
 * 这里保证起点不为负；贴顶时最上方留 PANEL_GAP。
 */
export function onboardingTopEdge(topBarBottom: number): number {
  return Math.max(0, Math.round(topBarBottom));
}

/**
 * 手机上面板的纵向位置（v0.8 V8-08）：默认贴在顶栏下方（defaultTop）；目标会被这个位置的面板挡住时，
 * 面板改放到目标正下方（top = 目标底边 + 间距）；放不下（面板超出视口，或落进吸底操作栏占掉的底部区域）就仍贴顶，由滚动把目标让开。
 * 手机不把面板放到底部——底部是「开始对局」，引导不得压住它（v05 既有口径）。
 */
export function onboardingPanelTop(
  target: VerticalSpan,
  panelHeight: number,
  viewportHeight: number,
  defaultTop: number,
  insets: ViewportInsets = NO_INSETS,
): { pos: PanelPos; top: number } {
  // 顶部有吸顶元素（或顶栏还在）时面板不放到它上面
  const top = Math.max(insets.top, defaultTop);
  const viewBottom = viewportHeight - insets.bottom;
  const covered = target.top < top + panelHeight + PANEL_GAP && target.bottom > top - PANEL_GAP;
  if (covered) {
    const below = target.bottom + PANEL_GAP;
    if (below + panelHeight <= viewBottom - 12) return { pos: 'below', top: below };
  }
  return { pos: 'top', top };
}

/**
 * 把目标滚到不被面板遮挡、且完整可见所需的滚动量（正数向下滚）；已经满足时为 0。
 * 被面板挡住时滚到「面板之外的区域」居中；只是出了视口（或落进吸顶 / 吸底元素下面）时滚到可用区域居中。
 */
export function onboardingScrollDelta(target: VerticalSpan, panel: VerticalSpan | null, viewportHeight: number, insets: ViewportInsets = NO_INSETS): number {
  const height = target.bottom - target.top;
  const viewTop = insets.top;
  const viewBottom = viewportHeight - insets.bottom;
  if (panel && target.top < panel.bottom && target.bottom > panel.top) {
    const panelAtTop = panel.top <= viewportHeight / 2;
    const freeTop = panelAtTop ? panel.bottom : viewTop;
    const freeBottom = panelAtTop ? viewBottom : panel.top;
    const desiredTop = freeTop + Math.max(0, (freeBottom - freeTop - height) / 2);
    return target.top - desiredTop;
  }
  if (target.top < viewTop || target.bottom > viewBottom) {
    return target.top - (viewTop + Math.max(0, (viewBottom - viewTop - height) / 2));
  }
  return 0;
}
