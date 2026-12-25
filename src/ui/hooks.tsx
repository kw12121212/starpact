import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from 'react';
import { useSyncExternalStore } from 'react';
import { createActions, type Actions } from '../state/actions';
import { createStore, type AppState, type Store } from '../state/store';
import { createStorage } from '../platform/storage';
import { createAudio, type AudioController } from '../audio';
import type { SfxName } from '../audio/synth';

export type { Actions, AppState };

export interface AppContext {
  store: Store;
  actions: Actions;
  /** 音频控制器：代码内合成 BGM 与音效；首次用户手势后才开始出声 */
  audio: AudioController;
}

const Ctx = createContext<AppContext | null>(null);

/** 整个应用共用一个 store、一组动作与一个音频控制器；启动时读取本地存档与静音设置 */
export function AppProvider({ children }: { children: ReactNode }) {
  const ref = useRef<AppContext | null>(null);
  if (!ref.current) {
    const store = createStore();
    const audio = createAudio();
    ref.current = { store, actions: createActions(store, createStorage(), { play: (name) => audio.sfx(name) }), audio };
  }
  const ctx = ref.current;
  const init = useCallback(() => ctx.actions.init(), [ctx]);
  useEffect(() => init(), [init]);
  useAutosaveOnHide(ctx.actions);
  useUnlockAudioOnFirstGesture(ctx.audio);
  return <Ctx.Provider value={ctx}>{children}</Ctx.Provider>;
}

export function useApp(): AppContext & { state: AppState } {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApp 必须在 AppProvider 内使用');
  const state = useSyncExternalStore(ctx.store.subscribe, ctx.store.getState, ctx.store.getState);
  return { ...ctx, state };
}

/** 静音状态（随设置持久化变化而重渲染）与音效触发器 */
export function useAudio(): { muted: boolean; sfx: (name: SfxName) => void; toggleMute: () => boolean } {
  const { audio } = useApp();
  const muted = useSyncExternalStore(audio.subscribe, audio.getSnapshot, audio.getSnapshot);
  return { muted, sfx: audio.sfx, toggleMute: audio.toggleMute };
}

/** 浏览器要求用户手势后才能出声：第一次按下/按键时创建并恢复 AudioContext，开始 BGM */
function useUnlockAudioOnFirstGesture(audio: AudioController): void {
  const unlock = useCallback(() => audio.unlock(), [audio]);
  useEffect(() => {
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [unlock]);
}

/** 页面隐藏/关闭前尽量保存 */
function useAutosaveOnHide(actions: Actions): void {
  const save = useCallback(() => actions.saveNow(), [actions]);
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') save();
    };
    window.addEventListener('pagehide', save);
    window.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', save);
      window.removeEventListener('visibilitychange', onVisibility);
    };
  }, [save]);
}
