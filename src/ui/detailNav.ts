// 详情弹层的「相邻项」导航（v05-ux-polish-quick-peek）：打开某个契符 / 星仪详情后可直接切到上一个 / 下一个，
// 并显示当前位置；只有一项时不显示导航。
import type { RunState } from '../engine/types';

export interface DetailNav {
  index: number;
  count: number;
  onPrev: () => void;
  onNext: () => void;
}

function navOf(ids: readonly number[], current: number | null, go: (uid: number) => void): DetailNav | undefined {
  const i = ids.indexOf(current ?? -1);
  if (i < 0 || ids.length < 2) return undefined;
  return {
    index: i,
    count: ids.length,
    onPrev: () => {
      if (i > 0) go(ids[i - 1]!);
    },
    onNext: () => {
      if (i < ids.length - 1) go(ids[i + 1]!);
    },
  };
}

/** 已持有契符（翻面中的不可打开详情，排除）的详情导航 */
export const jokerDetailNav = (run: RunState, uid: number | null, go: (uid: number) => void): DetailNav | undefined =>
  navOf(
    run.jokers.filter((j) => !j.faceDown).map((j) => j.uid),
    uid,
    go,
  );

/** 已持有星仪的详情导航 */
export const instrumentDetailNav = (run: RunState, uid: number | null, go: (uid: number) => void): DetailNav | undefined =>
  navOf(
    run.instruments.map((i) => i.uid),
    uid,
    go,
  );
