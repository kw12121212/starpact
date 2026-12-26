// Android 应用内更新控制器：用户点击「下载并安装」后，
//   原生取 Release 的 SHA256SUMS.txt → 清单里有该 APK 的哈希 → 原生下载并校验 SHA-256 → 交给系统安装器。
// 缺「安装未知应用」授权时原生层先打开系统授权页，回来后由用户点「继续安装」。
// 构造与订阅阶段不做任何下载或安装；每一步都由用户点击触发。
import {
  DOWNLOAD_PROGRESS_EVENT,
  androidUpdates,
  normalizeProgress,
  toUpdateErrorCode,
  type AndroidUpdatesPlugin,
} from './androidBridge';
import {
  SHA256SUMS_ASSET_NAME,
  androidApkAssetName,
  findReleaseAsset,
  parseSha256Sums,
  type ReleaseInfo,
  type UpdateErrorCode,
} from './updateCheck';

/** SHA256SUMS.txt 的上限（原生层同样封顶） */
export const SHA256SUMS_MAX_BYTES = 64 * 1024;

export type AndroidPhase = 'idle' | 'preparing' | 'downloading' | 'downloaded' | 'needs-permission' | 'installing' | 'error';

export interface AndroidUpdateView {
  phase: AndroidPhase;
  percent: number | null;
  code: UpdateErrorCode | null;
  /** Release 没有提供可校验的安装包（缺 APK、缺 SHA256SUMS.txt 或缺对应哈希行）：只能打开发布页 */
  missing: boolean;
}

export interface AndroidUpdater {
  getView(): AndroidUpdateView;
  subscribe(listener: () => void): () => void;
  /** 用户点击「下载并安装」：取清单 → 下载并校验 → 交给系统安装器 */
  downloadAndInstall(latest: ReleaseInfo): Promise<void>;
  /** 用户点击「继续安装」：把已校验的安装包交给系统安装器（仍缺授权时原生层会再次打开授权页） */
  install(): Promise<void>;
}

export const IDLE_ANDROID: Readonly<AndroidUpdateView> = Object.freeze({ phase: 'idle', percent: null, code: null, missing: false });

const BUSY: readonly AndroidPhase[] = ['preparing', 'downloading', 'installing'];

export function createAndroidUpdater(plugin: AndroidUpdatesPlugin | null = androidUpdates()): AndroidUpdater {
  let view: AndroidUpdateView = { ...IDLE_ANDROID };
  const listeners = new Set<() => void>();

  const set = (next: Partial<AndroidUpdateView>): void => {
    view = { ...view, ...next };
    for (const l of listeners) l();
  };
  const fail = (code: UpdateErrorCode, missing = false): void => {
    set({ phase: 'error', code, missing, percent: null });
  };

  if (plugin) {
    // 只订阅进度事件；订阅失败只是看不到百分比，不影响下载与校验
    try {
      void plugin.addListener(DOWNLOAD_PROGRESS_EVENT, (raw: unknown) => {
        const p = normalizeProgress(raw);
        if (p && view.phase === 'downloading') set({ percent: p.percent });
      }).catch(() => undefined);
    } catch {
      // 忽略：见上
    }
  }

  /** 把已校验的安装包交给系统安装器（调用前包已下载完成） */
  async function handOver(): Promise<void> {
    if (!plugin) {
      fail('UNSUPPORTED');
      return;
    }
    try {
      const result = await plugin.installApk();
      if (result.status === 'permission-required') set({ phase: 'needs-permission' });
      else set({ phase: 'installing', percent: 100, code: null });
    } catch (err) {
      fail(toUpdateErrorCode(err, 'INSTALL_FAILED'));
    }
  }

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
    async downloadAndInstall(latest) {
      if (!plugin) {
        fail('UNSUPPORTED');
        return;
      }
      if (BUSY.includes(view.phase)) return;
      const apk = findReleaseAsset(latest, androidApkAssetName(latest.version));
      const sums = findReleaseAsset(latest, SHA256SUMS_ASSET_NAME);
      if (!apk || !sums) {
        fail('INVALID_RESPONSE', true);
        return;
      }
      set({ phase: 'preparing', percent: null, code: null, missing: false });
      let expected: string | null;
      try {
        const text = await plugin.fetchText({ url: sums.url, maxBytes: SHA256SUMS_MAX_BYTES });
        expected = parseSha256Sums(text.text, apk.name);
      } catch (err) {
        fail(toUpdateErrorCode(err, 'DOWNLOAD_FAILED'));
        return;
      }
      if (!expected) {
        fail('INVALID_RESPONSE', true);
        return;
      }
      set({ phase: 'downloading', percent: 0 });
      try {
        await plugin.downloadApk({ url: apk.url, sha256: expected, fileName: apk.name });
      } catch (err) {
        fail(toUpdateErrorCode(err, 'DOWNLOAD_FAILED'));
        return;
      }
      // 原生层已校验 SHA-256；接下来由用户在系统安装器里确认是否安装
      await handOver();
    },
    async install() {
      if (BUSY.includes(view.phase)) return;
      await handOver();
    },
  };
}
