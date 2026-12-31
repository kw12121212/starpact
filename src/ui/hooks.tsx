import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useSyncExternalStore } from 'react';
import { createActions, type Actions } from '../state/actions';
import { createStore, type AppState, type Store } from '../state/store';
import { createStorage } from '../platform/storage';
import { createAlmanacStorage } from '../platform/almanac';
import { createAlmanacController, type AlmanacController } from '../state/almanacController';
import type { Almanac, SeenKind } from '../engine/almanac';
import { createAudio, type AudioController } from '../audio';
import type { SfxName } from '../audio/synth';
import type { AudioMix } from '../audio/engine';
import { createPlatformTransport, runtimePlatform, type RuntimePlatform } from '../platform/desktopBridge';
import { createDesktopUpdater, type DesktopUpdater, type DesktopUpdaterView } from '../platform/desktopUpdater';
import { createUpdateController, type UpdateController, type UpdateState } from '../platform/updateController';
import { createAndroidUpdater, type AndroidUpdater, type AndroidUpdateView } from '../platform/androidUpdater';
import { createI18n, detectSystemLanguage, type I18n } from '../i18n';
import type { Locale, TextParams, UiKey } from '../i18n';
import { cardLabel, contentLabel, contentText, type ContentKind, type LabelMap } from '../i18n/content';
import type { Rank, Suit } from '../engine/types';
import { renderMessage } from '../i18n/message';
import type { Message } from '../i18n/messageCore';

export type { Actions, AppState };
export type { Locale };
export type { Message };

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
  /** 界面语言：当前语言、切换与持久化、文案取词 */
  i18n: I18n;
  /** 图鉴 / 统计控制器（v0.9）：本机已见与统计的共享快照、已见记录入口与重置 */
  almanac: AlmanacController;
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
    // 界面语言：Web / Android 用 navigator.language；Electron 随后由主进程 app.getLocale() 覆盖（见下方 effect）
    const i18n = createI18n({ systemLanguage: detectSystemLanguage() });
    const almanac = createAlmanacController(createAlmanacStorage());
    ref.current = {
      store,
      actions: createActions(store, createStorage(), { play: (name) => audio.sfx(name) }, almanac.port),
      audio,
      updates,
      desktopUpdater,
      androidUpdater,
      i18n,
      almanac,
    };
  }
  const ctx = ref.current;
  const init = useCallback(() => ctx.actions.init(), [ctx]);
  useEffect(() => init(), [init]);
  // 界面就绪后：自动检查开启且距上次尝试满 24 小时才检查一次；失败静默
  const autoCheck = useCallback(() => void ctx.updates.autoCheck(), [ctx]);
  useEffect(() => autoCheck(), [autoCheck]);
  useElectronSystemLocale(ctx.i18n);
  useApplyLocaleToDocument(ctx.i18n);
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

/** 界面语言控制器与当前语言（语言切换时重渲染） */
export function useI18n(): { i18n: I18n; locale: Locale } {
  const { i18n } = useApp();
  const locale = useSyncExternalStore(i18n.subscribe, i18n.getLocale, i18n.getLocale);
  return { i18n, locale };
}

/** 图鉴 / 统计（v0.9）：当前快照随控制器变更而更新；语言切换时也会重渲染（文案取词需要） */
export function useAlmanac(): { almanac: AlmanacController; data: Almanac } {
  const { almanac } = useApp();
  const data = useSyncExternalStore(almanac.subscribe, almanac.get, almanac.get);
  return { almanac, data };
}

/**
 * 已见记录（v0.9）：在「以内容条目形式展示」的组件里调用——渲染即记录该 id（同 id 去重、无变化不写盘）。
 * 只在真正的条目展示组件上用（卡面 / 行 / 详情 / 选盲 / 新局选项 / 帮助一览）；帮助示例正文里的行文提及不算。
 * 在 effect 里写（不在渲染期碰存储）；recordSeen 幂等且无变化不通知，不会引起渲染循环。
 */
export function useSeen(kind: SeenKind, ids: readonly string[]): void {
  const { almanac } = useApp();
  const key = ids.join('\u0000');
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 以序列化 id 列表为依赖，避免每次渲染新建数组导致重复调用
  useEffect(() => {
    almanac.recordSeen(kind, ids.filter(Boolean));
  }, [almanac, kind, key]);
}

/** 取词函数：t(key, params)；随当前语言变化而更新，组件因此立即重绘 */
export function useT(): (key: UiKey, params?: TextParams) => string {
  const { i18n, locale } = useI18n();
  return useMemo(() => i18n.t, [i18n, locale]);
}

/** 内容文案（名称 / 描述 / 枚举名称 / 牌名）按当前语言取词；语言切换时返回新的函数对象，组件随之重绘 */
export interface ContentApi {
  text(kind: ContentKind, id: string): { name: string; desc: string };
  name(kind: ContentKind, id: string): string;
  desc(kind: ContentKind, id: string): string;
  label(map: LabelMap, id: string): string;
  card(card: { rank: Rank; suit: Suit }): string;
}

export function useContent(): ContentApi {
  const { locale } = useI18n();
  return useMemo<ContentApi>(
    () => ({
      text: (kind, id) => contentText(locale, kind, id),
      name: (kind, id) => contentText(locale, kind, id).name,
      desc: (kind, id) => contentText(locale, kind, id).desc,
      label: (map, id) => contentLabel(locale, map, id),
      card: (card) => cardLabel(locale, card),
    }),
    [locale],
  );
}

/** 结构化消息 → 当前语言的句子（提示、错误、读档信息、贡献明细）；语言切换时返回新的函数，组件随之重绘 */
export function useMessage(): (message: Message | null) => string {
  const { locale } = useI18n();
  return useMemo(() => (message: Message | null) => (message ? renderMessage(locale, message) : ''), [locale]);
}

/** Electron：系统语言以主进程 app.getLocale() 为准（经 preload 窄接口异步取回）；用户已选过语言时不改变 */
function useElectronSystemLocale(i18n: I18n): void {
  useEffect(() => {
    const bridge = typeof window !== 'undefined' ? window.starpact : undefined;
    if (!bridge?.locale) return;
    let alive = true;
    bridge.locale
      .getSystemLocale()
      .then((lang) => {
        if (alive && typeof lang === 'string' && lang) i18n.setSystemLanguage(lang);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [i18n]);
}

/** HTML lang 与页面标题随语言更新 */
function useApplyLocaleToDocument(i18n: I18n): void {
  const { locale } = useI18nShallow(i18n);
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = locale;
    document.title = locale === 'zh-CN' ? `${i18n.t('gameTitle')} ${i18n.t('gameTitleEn')}` : i18n.t('gameTitleEn');
  }, [i18n, locale]);
}

function useI18nShallow(i18n: I18n): { locale: Locale } {
  const locale = useSyncExternalStore(i18n.subscribe, i18n.getLocale, i18n.getLocale);
  return useMemo(() => ({ locale }), [locale]);
}

/** 静音状态（随设置持久化变化而重渲染）与音效触发器 */
export function useAudio(): { muted: boolean; sfx: (name: SfxName) => void; toggleMute: () => boolean } {
  const { audio } = useApp();
  const muted = useSyncExternalStore(audio.subscribe, audio.getSnapshot, audio.getSnapshot);
  return { muted, sfx: audio.sfx, toggleMute: audio.toggleMute };
}

/** 音乐 / 音效设置（随设置持久化变化而重渲染）与增量写入器 */
export function useAudioMix(): { mix: AudioMix; setMix: (patch: Partial<AudioMix>) => void } {
  const { audio } = useApp();
  const mix = useSyncExternalStore(
    audio.subscribe,
    () => audio.mixSnapshot,
    () => audio.mixSnapshot,
  );
  return { mix, setMix: audio.setMix };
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
  // 页面不可见（Android Home / 切后台、浏览器标签页隐藏）→ 立即静音；回前台按当前设置恢复（原来静音就继续静音）
  useEffect(() => {
    const sync = () => audio.setBackgrounded(document.hidden);
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, [audio]);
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
