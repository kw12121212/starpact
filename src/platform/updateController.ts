// 更新状态控制器：把传输、设置持久化与限频接起来，供界面用 useSyncExternalStore 订阅。
// 自动检查：界面就绪后、开关开启且距上次尝试满 24 小时才检查，失败静默；手动检查绕过间隔、带短防抖、失败可见。
import {
  checkForUpdate,
  compareVersions,
  isAutoCheckDue,
  MANUAL_CHECK_DEBOUNCE_MS,
  type ReleaseInfo,
  type UpdateErrorCode,
  type UpdateTransport,
} from './updateCheck';
import { loadSettings, patchSettings, type GameSettings, type SettingsBackend } from './settings';
import { loadKnownUpdate, saveKnownUpdate } from './updateCache';

export type UpdatePhase = 'idle' | 'checking' | 'up-to-date' | 'available' | 'error';

export interface UpdateState {
  phase: UpdatePhase;
  currentVersion: string | null;
  latest: ReleaseInfo | null;
  /** 是否自动检查更新（与设置同步） */
  autoCheck: boolean;
  errorCode: UpdateErrorCode | null;
  /** true：来自手动检查，界面显示失败原因；false：自动检查静默 */
  errorVisible: boolean;
  /** 最近一次检查尝试的时间（毫秒时间戳），与设置的 lastUpdateCheckAt 同步 */
  lastCheckedAt: number | null;
}

export interface UpdateControllerDeps {
  transport: UpdateTransport;
  /** 省略取 localStorage；传 null 表示没有持久化 */
  backend?: SettingsBackend | null;
  settings?: GameSettings;
  now?: () => number;
}

export interface UpdateController {
  getState(): UpdateState;
  subscribe(listener: () => void): () => void;
  /** 界面就绪后调用：开关开启且到了间隔才检查一次 */
  autoCheck(): Promise<void>;
  /** 手动检查：不受 24 小时间隔限制；进行中或防抖窗口内直接返回 */
  checkManually(): Promise<void>;
  setAutoCheck(enabled: boolean): void;
}

function defaultBackend(): SettingsBackend | null {
  return (globalThis as { localStorage?: SettingsBackend }).localStorage ?? null;
}

const INITIAL: Readonly<UpdateState> = Object.freeze({
  phase: 'idle',
  currentVersion: null,
  latest: null,
  autoCheck: true,
  errorCode: null,
  errorVisible: false,
  lastCheckedAt: null,
});

export function createUpdateController(deps: UpdateControllerDeps): UpdateController {
  const backend = deps.backend === undefined ? defaultBackend() : deps.backend;
  const now = deps.now ?? (() => Date.now());
  let settings = deps.settings ?? loadSettings(backend);
  // 上次检查已知有新版本：启动即显示入口，不必等下一次（24 小时一次的）检查
  let known = loadKnownUpdate(backend);
  let state: UpdateState = {
    ...INITIAL,
    autoCheck: settings.autoUpdateCheck,
    lastCheckedAt: settings.lastUpdateCheckAt,
  };
  let lastManualAt: number | null = null;
  const listeners = new Set<() => void>();

  const set = (next: Partial<UpdateState>): void => {
    state = { ...state, ...next };
    for (const l of listeners) l();
  };

  const isNewer = (version: string, current: string | null): boolean => current === null || (compareVersions(version, current) ?? 0) > 0;

  const versionReady = deps.transport
    .getVersion()
    .then((version) => {
      // 读不到当前版本（空串）时不凭缓存判定，避免误报
      const showKnown = known !== null && state.phase === 'idle' && version !== '' && isNewer(known.version, version);
      set(showKnown ? { currentVersion: version, phase: 'available', latest: known } : { currentVersion: version });
    })
    .catch(() => {
      // 读不到版本：保持 null，界面显示占位；不阻断游戏
    });

  async function run(source: 'auto' | 'manual'): Promise<void> {
    if (state.phase === 'checking') return;
    // 先记录「尝试时间」：失败也计入，避免反复重试
    const attemptedAt = now();
    settings = patchSettings({ lastUpdateCheckAt: attemptedAt }, backend, settings);
    set({ phase: 'checking', errorCode: null, errorVisible: false, lastCheckedAt: attemptedAt });
    await versionReady;
    const result = await checkForUpdate(deps.transport, state.currentVersion ?? '');
    if (result.status === 'error') {
      set({ phase: 'error', errorCode: result.code, errorVisible: source === 'manual' });
      return;
    }
    set({ phase: result.status, latest: result.latest, errorCode: null });
    // 记住（或清除）已知更新：已是最新说明之前发现的版本已装上或不再提供
    known = result.status === 'available' ? result.latest : null;
    saveKnownUpdate(backend, known);
  }

  return {
    getState() {
      return state;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    async autoCheck() {
      if (!state.autoCheck) return;
      if (!isAutoCheckDue(settings.lastUpdateCheckAt, now())) return;
      await run('auto');
    },
    async checkManually() {
      if (state.phase === 'checking') return;
      const t = now();
      if (lastManualAt !== null && t - lastManualAt < MANUAL_CHECK_DEBOUNCE_MS) return;
      lastManualAt = t;
      await run('manual');
    },
    setAutoCheck(enabled) {
      if (state.autoCheck === enabled) return;
      settings = patchSettings({ autoUpdateCheck: enabled }, backend, settings);
      set({ autoCheck: enabled });
    },
  };
}
