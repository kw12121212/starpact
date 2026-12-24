import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 相对路径 base：同一份 dist 既能由 Web 服务器提供，也能被 Electron loadFile 与 Capacitor 加载。
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    // 最低支持 Android 9 自带的 WebView（Chrome 74）：可选链、空值合并等语法需降级
    target: ['chrome74', 'safari12', 'firefox78'],
    sourcemap: false,
  },
});
