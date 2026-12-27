import { useSyncExternalStore } from 'react';
import { getMotionPrefs, subscribeMotionPrefs } from '../platform/motionPrefs';
import type { ScoreSpeed } from '../platform/settings';

/** 计分演出速度（1× / 2× / 4×），随设置实时变化 */
export function useScoreSpeed(): ScoreSpeed {
  return useSyncExternalStore(subscribeMotionPrefs, () => getMotionPrefs().scoreSpeed);
}

const QUERY = '(prefers-reduced-motion: reduce)';
const systemListeners = new Set<() => void>();
let bound = false;

function systemReduced(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia(QUERY).matches;
}

function subscribeSystem(listener: () => void): () => void {
  systemListeners.add(listener);
  if (!bound && typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    bound = true;
    const mq = window.matchMedia(QUERY);
    mq.addEventListener('change', () => {
      for (const l of systemListeners) l();
    });
  }
  return () => {
    systemListeners.delete(listener);
  };
}

/** 是否减少动态：设置「开」、或「跟随系统」且系统要求减少动态 */
export function useReducedMotion(): boolean {
  const pref = useSyncExternalStore(subscribeMotionPrefs, () => getMotionPrefs().reducedMotion);
  const system = useSyncExternalStore(subscribeSystem, systemReduced, systemReduced);
  return pref === 'on' || (pref === 'system' && system);
}
