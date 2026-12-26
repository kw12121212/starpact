// 预加载脚本：沙箱模式下只暴露最小的平台标识与窄更新接口，不暴露 Node 能力，也不让渲染层自己联网检查。
const { contextBridge, ipcRenderer } = require('electron');

const invoke = (channel, ...args) => ipcRenderer.invoke(channel, ...args);

contextBridge.exposeInMainWorld(
  'starpact',
  Object.freeze({
    platform: 'electron',
    updates: Object.freeze({
      /** 主进程 app.getVersion() */
      getAppVersion: () => invoke('updates:app-version'),
      /** 在主进程检查 GitHub Releases latest；返回 { ok, status, body } 或 { ok: false, code } */
      checkLatestRelease: () => invoke('updates:check-latest'),
      /** 用系统默认浏览器打开本仓库发布页（主进程校验地址）；返回是否成功 */
      openReleasePage: (url) => invoke('updates:open-release-page', url),
    }),
  }),
);
