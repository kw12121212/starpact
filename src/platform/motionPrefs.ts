// 计分演出速度与减少动态效果：设置的一部分（增量写入 starpact:settings:v1），
// 同时是一份可订阅的内存快照，界面在设置对话框里改动后立即生效。
import { loadSettings, patchSettings, type ReducedMotion, type ScoreSpeed } from './settings';

export interface MotionPrefs {
  scoreSpeed: ScoreSpeed;
  reducedMotion: ReducedMotion;
}

let cache: MotionPrefs = (() => {
  const s = loadSettings();
  return { scoreSpeed: s.scoreSpeed, reducedMotion: s.reducedMotion };
})();

const listeners = new Set<() => void>();

export function getMotionPrefs(): MotionPrefs {
  return cache;
}

/** 改一项或两项：先写设置（增量合并），再通知订阅者 */
export function setMotionPrefs(patch: Partial<MotionPrefs>): void {
  cache = { ...cache, ...patch };
  patchSettings({ scoreSpeed: cache.scoreSpeed, reducedMotion: cache.reducedMotion });
  for (const l of listeners) l();
}

export function subscribeMotionPrefs(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
