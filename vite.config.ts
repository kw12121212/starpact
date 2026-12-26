import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import pkg from './package.json';

// 相对路径 base：同一份 dist 既能由 Web 服务器提供，也能被 Electron loadFile 与 Capacitor 加载。
export default defineConfig({
  base: './',
  plugins: [react()],
  // 当前版本注入渲染层（Web 端「设置」里显示，并用于更新比较）；Electron 以主进程 app.getVersion() 为准
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  build: {
    // 最低支持 Android 9 自带的 WebView（Chrome 74）：可选链、空值合并等语法需降级
    target: ['chrome74', 'safari12', 'firefox78'],
    sourcemap: false,
  },
});
