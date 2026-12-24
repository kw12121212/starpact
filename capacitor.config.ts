import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.github.kw12121212.starpact',
  appName: 'Starpact',
  webDir: 'dist',
  // 启动图由 Android 工程的 splash 资源提供（见 docs/ART_ASSETS.md）
  android: {
    allowMixedContent: false,
  },
};

export default config;
