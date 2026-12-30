// [req:platform-and-save#verification-cadence] 新测试口径（老板 2026-12-30）：普通变更只跑 typecheck + 单元测试/覆盖率门，
// 不要求新增或运行 E2E；完整 E2E 与 Electron 冒烟只在发布新版本前跑一次 npm ci && npm run verify。
// 项目约定（AGENTS.md / README）必须写明这一口径，且不再要求「每个变更都跑 E2E」。
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '../..');
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');

describe('测试口径约定（platform-and-save#verification-cadence）', () => {
  it('AGENTS.md 写明普通变更只跑 typecheck + 单元测试/覆盖率门，完整 E2E 只在发布前跑', () => {
    const doc = read('AGENTS.md');
    expect(doc).toContain('普通变更');
    expect(doc).toMatch(/typecheck/);
    expect(doc).toMatch(/test:coverage|覆盖率/);
    expect(doc).toMatch(/发布(新版本)?前/);
    expect(doc).toMatch(/npm ci && npm run verify/);
  });

  it('README 测试章节同步新口径：单元测试为日常门、E2E 与 Electron 冒烟为发布前门', () => {
    const doc = read('README.md');
    const testSection = doc.slice(doc.indexOf('## 测试'));
    expect(testSection).toContain('普通变更');
    expect(testSection).toMatch(/发布(新版本)?前/);
    expect(testSection).toMatch(/npm ci && npm run verify/);
    // 日常门命令保留说明（不删除既有命令清单）
    expect(testSection).toContain('npm run typecheck');
    expect(testSection).toContain('npm run test:coverage');
    expect(testSection).toContain('npm run test:e2e');
  });

  it('不再有任何地方要求「每个变更 / 每个功能」都跑 E2E', () => {
    for (const p of ['AGENTS.md', 'README.md']) {
      const doc = read(p);
      expect(doc).not.toMatch(/每个(变更|功能|实现)[^\n]{0,20}(必须|需要|要求)[^\n]{0,12}E2E/);
      expect(doc).not.toMatch(/每次(变更|实现)[^\n]{0,20}E2E/);
    }
  });

  it('strict 配置的回归命令为 typecheck + coverage（不含 E2E）', () => {
    const cfg = read('.strict-spec-driven/config.yaml');
    // rules.test / review_evidence 的 command 里不出现 test:e2e / verify
    const lines = cfg.split('\n').filter((l) => /command:/.test(l));
    expect(lines.length).toBeGreaterThan(0);
    for (const l of lines) {
      expect(l).not.toMatch(/test:e2e|run verify/);
    }
    expect(cfg).toMatch(/npm run typecheck && npm run test:coverage/);
  });
});
