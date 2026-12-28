// fix-v05-ux-verify · 任务 3：M3 网页版局内菜单子面板多轮进出后，浏览器后退不再离开对局。
// 根因：RunMenu 的 popstate 处理在「子面板退回主菜单」时没有补回受保护历史记录，每进出一次消耗一条，
// 两次后再按后退就退出对局。修复后的不变量：每次 popstate 之后至少仍有一条受保护的局内历史记录。
import { expect, test, type Page } from '@playwright/test';
import { freshRound, openWithSave } from './helpers';

const PANELS = [
  { open: 'run-menu-settings', visible: 'settings-close' },
  { open: 'run-menu-export', visible: 'save-code-text' },
  { open: 'run-menu-abandon', visible: 'abandon-cancel' },
] as const;

/** 存档里的对局（阶段 / 星币 / 手牌 / 随机数状态都在其中） */
async function runSnapshot(page: Page): Promise<string> {
  return page.evaluate(() => {
    const raw = localStorage.getItem('starpact:save:v3');
    return raw ? JSON.stringify(JSON.parse(raw).run) : 'null';
  });
}

/** 当前手牌的可读身份（顺序与内容） */
async function handKey(page: Page): Promise<string> {
  return page.evaluate(() => Array.from(document.querySelectorAll('[data-testid="hand"] .pcard')).map((e) => e.getAttribute('aria-label') ?? e.textContent ?? '').join('|'));
}

async function enterRound(page: Page): Promise<void> {
  await openWithSave(page, freshRound());
  await page.getByTestId('continue-run').click();
  await page.getByTestId('round-screen').waitFor();
}

/** 在主菜单里依次进出子面板（打开 → Esc 关闭回主菜单） */
async function cycleSubPanels(page: Page, order: readonly number[]): Promise<void> {
  for (const i of order) {
    const panel = PANELS[i % PANELS.length]!;
    await page.getByTestId(panel.open).click();
    await page.getByTestId(panel.visible).waitFor();
    await page.keyboard.press('Escape');
    await page.getByTestId('run-menu').waitFor();
  }
}

async function expectStillInRun(page: Page, url: string, before: string, handBefore: string): Promise<void> {
  await expect(page.getByTestId('title-screen'), '后退不回到标题页').toHaveCount(0);
  await page.getByTestId('run-menu').waitFor();
  await expect(page.getByTestId('round-screen'), '仍停留在当前对局页面').toBeVisible();
  expect(page.url(), '地址不变（没有离开应用）').toBe(url);
  expect(await runSnapshot(page), '存档中的对局（阶段 / 星币 / 随机数）不变').toBe(before);
  expect(await handKey(page), '手牌不变').toBe(handBefore);
}

test('menu opened by the button: after five sub-panel round trips, browser Back keeps the run', async ({ page }) => {
  await enterRound(page);
  const url = page.url();
  const before = await runSnapshot(page);
  const handBefore = await handKey(page);
  await page.getByTestId('run-menu-open').click();
  await page.getByTestId('run-menu').waitFor();
  // 设置 → 导出 → 放弃 → 设置 → 导出：任意组合进出 5 次
  await cycleSubPanels(page, [0, 1, 2, 0, 1]);
  await page.getByTestId('run-menu-resume').click();
  await expect(page.getByTestId('run-menu')).toHaveCount(0);
  await expect(page.getByTestId('round-screen')).toBeVisible();
  await page.goBack();
  await expectStillInRun(page, url, before, handBefore);
});

test('menu opened by browser Back: after five sub-panel round trips, Back still keeps the run', async ({ page }) => {
  await enterRound(page);
  const url = page.url();
  const before = await runSnapshot(page);
  const handBefore = await handKey(page);
  await page.goBack();
  await page.getByTestId('run-menu').waitFor();
  // 放弃 → 导出 → 设置 → 放弃 → 导出，再用 Esc 逐层关到对局
  await cycleSubPanels(page, [2, 1, 0, 2, 1]);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('run-menu')).toHaveCount(0);
  await expect(page.getByTestId('round-screen')).toBeVisible();
  await page.goBack();
  await expectStillInRun(page, url, before, handBefore);
});

test('single Back round trips keep toggling only the menu (regression)', async ({ page }) => {
  await enterRound(page);
  const before = await runSnapshot(page);
  for (let i = 0; i < 3; i++) {
    await page.goBack();
    await page.getByTestId('run-menu').waitFor();
    await expect(page.getByTestId('title-screen')).toHaveCount(0);
    await page.goBack();
    await expect(page.getByTestId('run-menu')).toHaveCount(0);
    await expect(page.getByTestId('round-screen')).toBeVisible();
  }
  expect(await runSnapshot(page)).toBe(before);
});
