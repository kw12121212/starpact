// 测试替身：在页面里模拟 Capacitor 的 Android 原生桥（window.androidBridge / window.Capacitor）与 UpdatePlugin。
// 只实现更新流程用到的方法；调用记录与行为开关挂在 window.__androidNative 上，供用例断言与驱动。
// 经 addInitScript 注入页面，函数体必须自包含（不能引用模块作用域里的任何东西）。

export interface FakeNativeError {
  code: string;
  message: string;
}

export interface FakeAndroidNative {
  /** 原生方法调用记录（按顺序） */
  calls: Array<{ method: string; options: unknown }>;
  behavior: {
    /** SHA256SUMS.txt 正文 */
    sumsText: string;
    /** 取清单阶段原生层 reject 的错误；null 表示成功 */
    fetchError: FakeNativeError | null;
    /** 下载阶段原生层 reject 的错误；null 表示成功 */
    downloadError: FakeNativeError | null;
    /** 是否还缺「安装未知应用」授权：是则第一次 installApk 返回 permission-required 并清掉 */
    needsPermission: boolean;
  };
}

export const APK_NAME_99 = 'Starpact-99.0.0-android.apk';
/** 替身清单里安装包的哈希（64 位十六进制） */
export const APK_SHA256_99 = `${'ab'.repeat(31)}cd`;

export function installFakeAndroidNative(options: { version: string; apkName: string; apkSha256: string }): void {
  const win = window as unknown as Record<string, unknown>;
  const APK_SIZE = 3_550_520;
  const calls: Array<{ method: string; options: unknown }> = [];
  const behavior = {
    sumsText: `${options.apkSha256}  ${options.apkName}\n`,
    fetchError: null as FakeNativeError | null,
    downloadError: null as FakeNativeError | null,
    needsPermission: true,
  };
  const listeners = new Set<(data: unknown) => void>();
  let seq = 0;

  // 模拟一次 1 秒左右的下载：开始后先后报 0%、45%，再于 1 秒时完成
  const steps: Array<[number, number]> = [
    [0, 0],
    [45, Math.round(APK_SIZE * 0.45)],
  ];
  const methods: Record<string, (opts: Record<string, unknown>) => unknown> = {
    getAppInfo: () => {
      calls.push({ method: 'getAppInfo', options: undefined });
      return { versionName: options.version, versionCode: 3 };
    },
    fetchText: (opts) => {
      calls.push({ method: 'fetchText', options: opts });
      if (behavior.fetchError) return Promise.reject(behavior.fetchError);
      return Promise.resolve({ status: 200, text: behavior.sumsText, sha256: `${'f'.repeat(64)}` });
    },
    downloadApk: (opts) => {
      calls.push({ method: 'downloadApk', options: opts });
      if (behavior.downloadError) return Promise.reject(behavior.downloadError);
      for (const [percent, bytes] of steps) {
        window.setTimeout(() => listeners.forEach((cb) => cb({ percent, bytes, total: APK_SIZE })), percent === 0 ? 0 : 500);
      }
      return new Promise((resolve) =>
        window.setTimeout(() => resolve({ fileName: opts.fileName, size: APK_SIZE, sha256: opts.sha256 }), 1_000),
      );
    },
    installApk: () => {
      calls.push({ method: 'installApk', options: undefined });
      if (behavior.needsPermission) {
        behavior.needsPermission = false;
        return Promise.resolve({ status: 'permission-required' });
      }
      return Promise.resolve({ status: 'started' });
    },
    openReleasePage: (opts) => {
      calls.push({ method: 'openReleasePage', options: opts });
      return Promise.resolve({ opened: true });
    },
  };

  win.androidBridge = {};
  win.Capacitor = {
    PluginHeaders: [
      {
        name: 'UpdatePlugin',
        methods: [
          ...Object.keys(methods).map((name) => ({ name, rtype: 'promise' })),
          { name: 'addListener', rtype: 'callback' },
          { name: 'removeListener', rtype: 'promise' },
        ],
      },
    ],
    nativePromise: (pluginId: string, method: string, opts: unknown) => {
      const fn = methods[method];
      return fn ? fn((opts ?? {}) as Record<string, unknown>) : Promise.reject({ message: `${pluginId}.${method} is not implemented`, code: 'UNIMPLEMENTED' });
    },
    nativeCallback: (_pluginId: string, method: string, opts: { eventName?: string }, callback: (data: unknown) => void) => {
      calls.push({ method, options: opts });
      if (method === 'addListener' && typeof callback === 'function') listeners.add(callback);
      return `cb-${++seq}`;
    },
  };
  win.__androidNative = { calls, behavior };
}
