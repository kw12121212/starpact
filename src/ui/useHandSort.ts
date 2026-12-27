import { useCallback, useRef, useState } from 'react';
import { loadSettings, patchSettings, type HandSortMode } from '../platform/settings';

const OTHER: Record<HandSortMode, HandSortMode> = { rank: 'suit', suit: 'rank' };

/**
 * 手牌显示顺序偏好：读自 starpact:settings:v1，切换时增量写回。
 * 只是界面渲染顺序——不碰 run.hand、计分顺序、RNG 或对局存档。
 */
export function useHandSort(): { mode: HandSortMode; toggle: () => void } {
  const [mode, setMode] = useState<HandSortMode>(() => loadSettings().handSort);
  const current = useRef(mode);
  const toggle = useCallback(() => {
    const next = OTHER[current.current];
    current.current = next;
    patchSettings({ handSort: next });
    setMode(next);
  }, []);
  return { mode, toggle };
}
