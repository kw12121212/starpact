// Electron 主进程：加载本地 dist/index.html，开启上下文隔离与沙箱，禁止远程内容与新窗口。
const { app, BrowserWindow, session } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const INDEX = path.join(__dirname, '..', 'dist', 'index.html');

// 冒烟测试用：隔离的 userData 目录（不影响正常启动）
if (process.env.STARPACT_USER_DATA) {
  app.setPath('userData', process.env.STARPACT_USER_DATA);
}

function isLocal(url) {
  return url.startsWith('file://');
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 390,
    minHeight: 600,
    show: false,
    backgroundColor: '#12123a',
    title: '星契牌局 Starpact',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  });

  // 禁止新窗口
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  // 禁止导航到非本地地址
  win.webContents.on('will-navigate', (event, url) => {
    if (!isLocal(url)) event.preventDefault();
  });
  win.webContents.on('will-redirect', (event, url) => {
    if (!isLocal(url)) event.preventDefault();
  });
  win.on('ready-to-show', () => win.show());
  win.loadFile(INDEX);
  return win;
}

app.whenReady().then(() => {
  // 只允许加载本地文件，拦截一切远程请求
  session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
    callback({ cancel: !isLocal(details.url) });
  });
  if (!fs.existsSync(INDEX)) {
    // 没有构建产物时明确报错，而不是白屏
    throw new Error(`缺少构建产物 ${path.relative(process.cwd(), INDEX)}，请先运行 npm run build`);
  }
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
