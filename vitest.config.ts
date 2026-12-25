import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: ['src/engine/**', 'src/content/**', 'src/state/**', 'src/audio/**'],
      reporter: ['text', 'json-summary'],
      thresholds: {
        // 行覆盖率门：范围 src/engine、src/content、src/state，不足 80% 时 vitest 退出非零。
        lines: 80,
      },
    },
  },
});
