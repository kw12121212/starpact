// v06-player-feedback · 任务 1：过关 / 失败最后一手停留改为等玩家操作（MODIFIED v05-scoring-and-outcome-presentation）。
// 旧行为：结果横幅 700ms 后自动进入结算 / 终局。新行为：无限停留，只有点「继续」或在无弹层、焦点不在按钮 / 输入控件上时
// 按 Enter / 空格才进入；有弹层打开时 Enter / 空格不推进（含焦点被移到 body 的情况）；停留期间重复出牌无效。
import { expect, test, type Page } from '@playwright/test';
import { freshRound, nearlyDefeated, openWithSave } from './helpers';

const card = (page: Page, face: string) => page.locator(`[data-testid="hand"] [data-face="${face}"]`);
const cashout = (page: Page) => page.getByTestId('cashout-screen');
const runEnd = (page: Page) => page.getByTestId('run-end');
const banner = (page: Page) => page.getByTestId('outcome-banner');

/** 差 1 分过关：打出一对即「达标」停留 */
async function enterNearClear(page: Page): Promise<void> {
  await openWithSave(page, { ...freshRound(), roundScore: 299 });
  await page.getByTestId('continue-run').click();
  await page.getByTestId('round-screen').waitFor();
  await card(page, '5-clubs').click();
  await card(page, '5-diamonds').click();
  await page.getByTestId('play-hand').click();
  await expect(banner(page)).toHaveAttribute('data-outcome', 'cashout');
}

/** 只剩 1 次出牌：出一手即「出牌次数用尽」停留 */
async function enterDefeat(page: Page): Promise<void> {
  await openWithSave(page, nearlyDefeated());
  await page.getByTestId('continue-run').click();
  await page.getByTestId('round-screen').waitFor();
  await card(page, '2-clubs').click();
  await page.getByTestId('play-hand').click();
  await expect(banner(page)).toHaveAttribute('data-outcome', 'defeat');
}

/** 把焦点从弹层内的控件移开，模拟「弹层打开但焦点不在按钮上」的按键场景 */
const blurFocus = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

for (const [name, key] of [['Enter', 'Enter'], ['Space', ' ']] as const) {
  test(`clear: the banner stays ≥2.5s and only ${name} (focus on body) enters cash out`, async ({ page }) => {
    await enterNearClear(page);
    await page.waitForTimeout(2500);
    await expect(cashout(page), '不自动进入结算').toHaveCount(0);
    await expect(banner(page)).toBeVisible();
    // 停留期间重复出牌无效：操作栏只剩「继续」（出牌 / 弃牌不渲染）、点牌不起演出
    await expect(page.getByTestId('play-hand')).toHaveCount(0);
    await expect(page.getByTestId('discard-cards')).toHaveCount(0);
    await expect(page.getByTestId('outcome-continue')).toBeVisible();
    await expect(page.getByTestId('played-row')).toBeVisible(); // 停留期完整展示刚打出的牌
    await expect(cashout(page)).toHaveCount(0);
    await page.keyboard.press(key);
    await expect(cashout(page)).toHaveCount(1, { timeout: 1500 });
    await expect(banner(page)).toHaveCount(0);
  });
}

test('clear: the Continue button enters cash out', async ({ page }) => {
  await enterNearClear(page);
  await page.getByTestId('outcome-continue').click();
  await expect(cashout(page)).toHaveCount(1, { timeout: 1500 });
});

test('defeat: the shortfall banner stays ≥2.5s; Space enters the run end only afterwards', async ({ page }) => {
  await enterDefeat(page);
  await page.waitForTimeout(2500);
  await expect(runEnd(page), '不自动进入终局').toHaveCount(0);
  await expect(banner(page)).toBeVisible();
  await page.keyboard.press(' ');
  await expect(runEnd(page)).toHaveCount(1, { timeout: 1500 });
});

test('a modal blocks Enter / Space: help or the run menu open over the banner and nothing advances until they close', async ({ page }) => {
  await enterNearClear(page);
  // 帮助弹层（H 键）：焦点被移到 body 后按 Enter / 空格也不推进
  await page.keyboard.press('h');
  await expect(page.getByTestId('help-dialog')).toBeVisible();
  await blurFocus(page);
  await page.keyboard.press('Enter');
  await page.keyboard.press(' ');
  await page.waitForTimeout(400);
  await expect(page.getByTestId('help-dialog')).toBeVisible();
  await expect(cashout(page), '弹层打开时 Enter / 空格不推进停留').toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('help-dialog')).toHaveCount(0);
  await expect(cashout(page), '关闭弹层本身不推进').toHaveCount(0);
  // 局内菜单同理
  await page.getByTestId('run-menu-open').click();
  await expect(page.getByTestId('run-menu')).toBeVisible();
  await blurFocus(page);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await expect(cashout(page)).toHaveCount(0);
  await expect(page.getByTestId('run-menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('run-menu')).toHaveCount(0);
  await expect(cashout(page)).toHaveCount(0);
  // 关闭后焦点回到触发控件（菜单按钮）：此时 Enter 是按钮语义（重开菜单），不是推进
  await expect(page.getByTestId('run-menu-open')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('run-menu')).toBeVisible();
  await expect(cashout(page)).toHaveCount(0);
  await page.getByTestId('run-menu-resume').click();
  await expect(page.getByTestId('run-menu')).toHaveCount(0);
  await expect(cashout(page)).toHaveCount(0);
  // 焦点移到 body 后：Enter 才推进
  await blurFocus(page);
  await page.keyboard.press('Enter');
  await expect(cashout(page)).toHaveCount(1, { timeout: 1500 });
});
