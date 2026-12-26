import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from 'react';
import { useSyncExternalStore } from 'react';
import { createActions, type Actions } from '../state/actions';
import { createStore, type AppState, type Store } from '../state/store';
import { createStorage } from '../platform/storage';
import { createAudio, type AudioController } from '../audio';
import type { SfxName } from '../audio/synth';
import { createPlatformTransport, runtimePlatform, type RuntimePlatform } from '../platform/desktopBridge';
import { createDesktopUpdater, type DesktopUpdater, type DesktopUpdaterView } from '../platform/desktopUpdater';
import { createUpdateController, type UpdateController, type UpdateState } from '../platform/updateController';
import { createAndroidUpdater, type AndroidUpdater, type AndroidUpdateView } from '../platform/androidUpdater';

export type { Actions, AppState };

export interface AppContext {
  store: Store;
  actions: Actions;
  /** 音频控制器：代码内合成 BGM 与音效；首次用户手势后才开始出声 */
  audio: AudioController;
  /** 更新控制器：自动/手动检查 GitHub Releases、设置开关与检查结果 */
  updates: UpdateController;
  /** 桌面更新控制器：Electron 下载 / 安装状态（Web 与 Android 下为空实现） */
  desktopUpdater: DesktopUpdater;
  /** Android 更新控制器：原生下载、SHA-256 校验与系统安装器的状态（其它平台为空实现） */
  androidUpdater: AndroidUpdater;
}

const Ctx = createContext<AppContext | null>(null);

/** 整个应用共用一个 store、一组动作、一个音频控制器与一个更新控制器；启动时读取本地存档与设置 */
export function AppProvider({ children }: { children: ReactNode }) {
  const ref = useRef<AppContext | null>(null);
  if (!ref.current) {
    const store = createStore();
    const audio = createAudio();
    // 当前版本：Web 取构建期注入的 package.json 版本；Electron 经主进程 app.getVersion() 覆盖
    const updates = createUpdateController({ transport: createPlatformTransport(__APP_VERSION__) });
    const desktopUpdater = createDesktopUpdater();
    const androidUpdater = createAndroidUpdater();
    ref.current = { store, actions: createActions(store, createStorage(), { play: (name) => audio.sfx(name) }), audio, updates, desktopUpdater, androidUpdater };
  }
  const ctx = ref.current;
  const init = useCallback(() => ctx.actions.init(), [ctx]);
  useEffect(() => init(), [init]);
  // 界面就绪后：自动检查开启且距上次尝试满 24 小时才检查一次；失败静默
  const autoCheck = useCallback(() => void ctx.updates.autoCheck(), [ctx]);
  useEffect(() => autoCheck(), [autoCheck]);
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

/** 更新状态（随检查进度与结果重渲染）、更新控制器与当前运行平台 */
export function useUpdates(): { state: UpdateState; controller: UpdateController; platform: RuntimePlatform } {
  const { updates } = useApp();
  const state = useSyncExternalStore(updates.subscribe, updates.getState, updates.getState);
  return { state, controller: updates, platform: runtimePlatform() };
}

/** 桌面更新状态（能力与下载进度，随主进程推送重渲染） */
export function useDesktopUpdater(): { view: DesktopUpdaterView; controller: DesktopUpdater } {
  const { desktopUpdater } = useApp();
  const view = useSyncExternalStore(desktopUpdater.subscribe, desktopUpdater.getView, desktopUpdater.getView);
  return { view, controller: desktopUpdater };
}

/** Android 更新状态（下载进度、授权引导与安装器交接，随原生层推送重渲染） */
export function useAndroidUpdater(): { view: AndroidUpdateView; controller: AndroidUpdater } {
  const { androidUpdater } = useApp();
  const view = useSyncExternalStore(androidUpdater.subscribe, androidUpdater.getView, androidUpdater.getView);
  return { view, controller: androidUpdater };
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
