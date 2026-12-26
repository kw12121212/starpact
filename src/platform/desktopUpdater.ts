// 渲染层的桌面更新控制器：只保存并订阅主进程推来的下载状态，发起下载/安装都经窄 IPC。
// 桌面端的版本核对、SHA-512 校验与安装都在主进程（electron-updater）完成；这里不做任何静默动作。
import {
  desktopBridge,
  type DownloadPhase,
  type DownloadState,
  type ElectronUpdatesBridge,
  type UpdateCapability,
} from './desktopBridge';
import { UPDATE_ERROR_CODES, type UpdateErrorCode } from './updateCheck';

const PHASES: readonly DownloadPhase[] = ['idle', 'checking', 'downloading', 'downloaded', 'installing', 'error'];

export const IDLE_DOWNLOAD: Readonly<DownloadState> = Object.freeze({ phase: 'idle', percent: null, code: null, version: null });

export interface DesktopUpdaterView {
  capability: UpdateCapability | null;
  download: DownloadState;
}

export interface DesktopUpdater {
  getView(): DesktopUpdaterView;
  subscribe(listener: () => void): () => void;
  /** 取当前运行方式的能力并开始订阅下载状态；幂等 */
  loadCapabilities(): Promise<UpdateCapability | null>;
  /** 用户点击「下载更新」 */
  download(expectedVersion: string): Promise<void>;
  /** 用户确认「重启并安装」 */
  install(): Promise<void>;
}

const isErrorCode = (value: unknown): value is UpdateErrorCode =>
  typeof value === 'string' && (UPDATE_ERROR_CODES as readonly string[]).includes(value);

/** 校验主进程推来的状态：阶段非法按 idle 处理 */
export function normalizeDownloadState(raw: unknown): DownloadState {
  if (typeof raw !== 'object' || raw === null) return { ...IDLE_DOWNLOAD };
  const p = raw as Record<string, unknown>;
  const phase: DownloadPhase = PHASES.includes(p.phase as DownloadPhase) ? (p.phase as DownloadPhase) : 'idle';
  const percent = typeof p.percent === 'number' && Number.isFinite(p.percent) ? p.percent : null;
  const code = isErrorCode(p.code) ? p.code : null;
  const version = typeof p.version === 'string' && p.version !== '' ? p.version : null;
  return { phase, percent, code, version };
}

export function normalizeCapability(raw: unknown): UpdateCapability | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const p = raw as Record<string, unknown>;
  if (typeof p.autoInstall !== 'boolean') return null;
  return { autoInstall: p.autoInstall, code: isErrorCode(p.code) ? p.code : null, platform: typeof p.platform === 'string' ? p.platform : '' };
}

export function createDesktopUpdater(bridge: ElectronUpdatesBridge | null = desktopBridge()?.updates ?? null): DesktopUpdater {
  let view: DesktopUpdaterView = { capability: null, download: { ...IDLE_DOWNLOAD } };
  const listeners = new Set<() => void>();
  let unsubscribed: (() => void) | null = null;
  let loading: Promise<UpdateCapability | null> | null = null;

  const set = (next: Partial<DesktopUpdaterView>): void => {
    view = { ...view, ...next };
    for (const l of listeners) l();
  };

  return {
    getView() {
      return view;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    loadCapabilities() {
      if (!bridge) return Promise.resolve(null);
      if (loading) return loading;
      loading = (async () => {
        if (unsubscribed === null) {
          unsubscribed = bridge.onDownloadState((raw) => set({ download: normalizeDownloadState(raw) }));
        }
        try {
          const capability = normalizeCapability(await bridge.getCapabilities());
          set({ capability });
          return capability;
        } catch {
          set({ capability: null });
          return null;
        }
      })();
      return loading;
    },
    async download(expectedVersion) {
      if (!bridge) return;
      try {
        await bridge.downloadUpdate(expectedVersion);
      } catch {
        set({ download: { phase: 'error', percent: null, code: 'DOWNLOAD_FAILED', version: expectedVersion } });
      }
    },
    async install() {
      if (!bridge) return;
      try {
        const result = await bridge.installUpdate();
        if (!result.ok && result.code) set({ download: { ...view.download, phase: 'error', code: result.code } });
      } catch {
        set({ download: { ...view.download, phase: 'error', code: 'INSTALL_FAILED' } });
      }
    },
  };
}
