// 预加载脚本：沙箱模式下只暴露最小的平台标识与窄更新接口，不暴露 Node 能力，也不让渲染层自己联网检查。
const { contextBridge, ipcRenderer } = require('electron');

const invoke = (channel, ...args) => ipcRenderer.invoke(channel, ...args);

contextBridge.exposeInMainWorld(
  'starpact',
  Object.freeze({
    platform: 'electron',
    locale: Object.freeze({
      /** 主进程 app.getLocale()：系统语言，用于首次启动决定界面语言 */
      getSystemLocale: () => invoke('system-locale'),
    }),
    updates: Object.freeze({
      /** 主进程 app.getVersion() */
      getAppVersion: () => invoke('updates:app-version'),
      /** 在主进程检查 GitHub Releases latest；返回 { ok, status, body } 或 { ok: false, code } */
      checkLatestRelease: () => invoke('updates:check-latest'),
      /** 用系统默认浏览器打开本仓库发布页（主进程校验地址）；返回是否成功 */
      openReleasePage: (url) => invoke('updates:open-release-page', url),
      /** 当前运行方式能否应用内下载并安装（Windows / 可写 AppImage 可以；macOS 与解包目录运行不行） */
      getCapabilities: () => invoke('updates:capabilities'),
      /** 用户点击「下载更新」后：读更新源、核对版本、下载并校验；返回 { ok, code } */
      downloadUpdate: (expectedVersion) => invoke('updates:download', String(expectedVersion)),
      /** 用户确认「重启并安装」后调用；只在下载完成时生效 */
      installUpdate: () => invoke('updates:install'),
      /** 订阅下载状态 { phase, percent, code, version }；返回取消订阅函数 */
      onDownloadState: (callback) => {
        const listener = (_event, state) => callback(state);
        ipcRenderer.on('updates:download-state', listener);
        return () => ipcRenderer.removeListener('updates:download-state', listener);
      },
    }),
  }),
);
