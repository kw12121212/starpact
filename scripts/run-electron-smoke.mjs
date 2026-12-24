#!/usr/bin/env node
// Electron 冒烟：构建解包应用 → 启动 → 标题可见 → 开新局 → 选盲 → 出牌 → 退出 → 重启 → 「继续」恢复同一存档。
// Linux 无 DISPLAY 时自动用 xvfb-run 承载；任一步失败输出原因并以非零退出码结束。
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchApp, makeUserDataDir, unpackedExecutable } from '../tests/electron/launcher.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// 无显示环境：用 xvfb-run 重新拉起自己（只包一次）
if (process.platform === 'linux' && !process.env.DISPLAY && !process.env.STARPACT_XVFB) {
  const r = spawnSync('xvfb-run', ['-a', process.execPath, fileURLToPath(import.meta.url)], {
    stdio: 'inherit',
    cwd: ROOT,
    env: { ...process.env, STARPACT_XVFB: '1' },
  });
  process.exit(r.status ?? 1);
}

const fail = (msg) => {
  console.error(`[electron-smoke] FAIL: ${msg}`);
  process.exit(1);
};

async function run(cmd, args) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', cwd: ROOT, shell: !!process.platform.match(/win32/) });
  if (r.status !== 0) fail(`${cmd} ${args.join(' ')} 退出码 ${r.status}`);
}

try {
  console.log('[electron-smoke] 构建解包应用（npm run build && electron-builder --linux dir）');
  await run('npm', ['run', 'build']);
  await run('npx', ['electron-builder', '--linux', 'dir', '--config', 'electron-builder.yml']);
  if (!fs.existsSync(unpackedExecutable(ROOT))) fail('release/linux-unpacked 下没有可执行文件');

  const userDataDir = makeUserDataDir();
  const SEED = 'SMOKE42';

  // 第一次启动：开新局并出一张牌
  let { app, page, external } = await launchApp(ROOT, userDataDir);
  await page.getByTestId('title-screen').waitFor({ timeout: 30_000 });
  if (!(await page.getByTestId('logo-art').isVisible())) fail('标题页主视觉不可见');
  console.log('[electron-smoke] 标题页可见');
  await page.getByTestId('seed-input').fill(SEED);
  await page.getByTestId('new-run').click();
  await page.getByTestId('blind-select-screen').waitFor();
  await page.getByTestId('blind-start').click();
  await page.getByTestId('round-screen').waitFor();
  await page.locator('[data-testid^="card-"]').first().click();
  await page.getByTestId('play-hand').click();
  await page.getByTestId('last-score').waitFor({ state: 'visible' });
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="last-score"]');
    return el && el.textContent && el.textContent.trim().length > 0;
  });
  const before = {
    score: await page.getByTestId('score-total').innerText(),
    hands: await page.getByTestId('hands-left').innerText(),
    seed: await page.getByTestId('seed').innerText(),
    hand: await page.locator('[data-testid^="card-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid'))),
  };
  console.log(`[electron-smoke] 出牌后：分数 ${before.score}，出牌 ${before.hands}，${before.seed}`);
  if (external.length > 0) fail(`出现非本地请求：${external.join(', ')}`);
  await app.close();

  // 第二次启动：同一 userData，「继续」恢复同一存档
  ({ app, page, external } = await launchApp(ROOT, userDataDir));
  await page.getByTestId('title-screen').waitFor({ timeout: 30_000 });
  if (!(await page.getByTestId('continue-run').isVisible())) fail('重启后没有出现「继续」');
  await page.getByTestId('continue-run').click();
  await page.getByTestId('round-screen').waitFor();
  const after = {
    score: await page.getByTestId('score-total').innerText(),
    hands: await page.getByTestId('hands-left').innerText(),
    seed: await page.getByTestId('seed').innerText(),
    hand: await page.locator('[data-testid^="card-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid'))),
  };
  if (JSON.stringify(before) !== JSON.stringify(after)) {
    fail(`重启前后状态不一致：${JSON.stringify({ before, after })}`);
  }
  if (external.length > 0) fail(`重启后出现非本地请求：${external.join(', ')}`);
  console.log(`[electron-smoke] 重启后继续：分数 ${after.score}，出牌 ${after.hands}，手牌 ${after.hand.length} 张，与退出前一致`);
  await app.close();
  fs.rmSync(userDataDir, { recursive: true, force: true });
  console.log('[electron-smoke] PASS');
  process.exit(0);
} catch (err) {
  fail(err instanceof Error ? err.message : String(err));
}
