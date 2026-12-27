// 全站动效的公共参数（v05-ux-polish）。
// 基准时长写在根节点的 CSS 变量上（App 按计分速度 1×/2×/4× 换算，减少动态时缩短），
// 关键帧只用 transform / opacity（必要时加颜色 / 阴影），不引起重排；需要延后收尾的组件（如弹层退场）读这里的时长。

/** 读取根节点上某个时长变量（如 --motion-ms-s）的毫秒数；读不到返回 0（立即完成） */
export function cssMotionMs(varName: string): number {
  if (typeof window === 'undefined' || typeof getComputedStyle !== 'function') return 0;
  const root = document.querySelector('.app');
  const raw = root ? getComputedStyle(root).getPropertyValue(varName).trim() : '';
  const ms = Number.parseFloat(raw);
  return raw.endsWith('ms') && Number.isFinite(ms) ? ms : 0;
}

/** 基准时长：1× 220ms（120–300ms 档），2× / 4× 按速度档等效缩短，下限 80ms */
export function motionMsFor(speed: number): number {
  return Math.max(80, Math.round(220 / speed));
}

/** 短时长（按压、退场等）：基准的一半，下限 60ms */
export function motionShortMsFor(speed: number): number {
  return Math.max(60, Math.round(120 / speed));
}
