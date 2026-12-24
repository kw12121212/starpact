import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 相对路径 base：同一份 dist 既能由 Web 服务器提供，也能被 Electron loadFile 与 Capacitor 加载。
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2022',
    sourcemap: false,
  },
});
