// fix-v05-ux-verify · 任务 4：P1-3 桌面用鼠标选牌后按 Enter 应出牌，而不是再次切换最后一张牌。
// 根因：鼠标点击后焦点停在牌按钮上，全局 Enter 出牌按规则让位给按钮，浏览器把 Enter 交给该按钮再次切换。
// 修法：手牌的指针点击（e.detail > 0）完成后失焦；键盘 Tab 聚焦到牌上按 Enter 仍是按钮语义（切换）。
import { expect, test, type Page } from '@playwright/test';
import { freshRound, openWithSave, withInstruments } from './helpers';

async function enterRound(page: Page, instruments: Parameters<typeof withInstruments>[1] = []): Promise<void> {
  await openWithSave(page, instruments.length ? withInstruments(freshRound(), instruments) : freshRound());
  await page.getByTestId('continue-run').click();
  await page.getByTestId('round-screen').waitFor();
}

const activeIsCard = (page: Page) => page.evaluate(() => !!document.activeElement?.closest('[data-testid="hand"] .pcard'));
const handFaces = (page: Page) => page.locator('[data-testid="hand"] .pcard').evaluateAll((els) => els.map((e) => e.getAttribute('data-face')));

test('mouse: after clicking two cards, Enter plays the hand instead of un-selecting the last card', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'mouse-only (hasTouch project has no hover/mouse)');
  await enterRound(page);
  const cards = page.locator('[data-testid="hand"] .pcard');
  const faces = await handFaces(page);
  await cards.nth(0).click();
  await cards.nth(1).click();
  await expect(page.getByTestId('selected-count')).toHaveText('2/5');
  expect(await activeIsCard(page), '鼠标点选后焦点不停在牌按钮上').toBe(false);

  await page.keyboard.press('Enter');
  await expect(page.getByTestId('played-row'), '按 Enter 出牌（进入计分演出）').toBeVisible();
  await expect(page.getByTestId('selected-count'), '出牌后选区清空').toHaveText('0/5');
  const played = await page.getByTestId('played-row').locator('.pcard').evaluateAll((els) => els.map((e) => e.getAttribute('data-face')));
  expect(played.sort()).toEqual([faces[0], faces[1]].sort());
});

test('keyboard: Tab focus on a card keeps button semantics — Enter toggles that card and never plays', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'keyboard-only');
  await enterRound(page);
  // 从「排序」按钮 Shift+Tab 回到最后一张手牌（真实 Tab 序）
  await page.getByTestId('hand-sort').focus();
  await page.keyboard.press('Shift+Tab');
  const focused = await page.evaluate(() => document.activeElement?.closest('.pcard')?.getAttribute('data-testid'));
  expect(focused, '焦点落在一张手牌上').toMatch(/^card-\d+$/);
  const uid = focused!.replace('card-', '');

  await page.keyboard.press('Enter');
  await expect(page.getByTestId(`card-${uid}`), 'Enter 切换该牌为选中').toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => document.activeElement?.getAttribute('data-testid')), '焦点仍在该牌上').toBe(focused);
  await page.keyboard.press('Enter');
  await expect(page.getByTestId(`card-${uid}`), '再按 Enter 取消选中（按钮语义）').toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('played-row'), '焦点在牌上时 Enter 不出牌').toHaveCount(0);
  await expect(page.getByTestId('selected-count')).toHaveText('0/5');
});

test('touch: tapping a card still selects it', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'touch-only');
  await enterRound(page);
  const cards = page.locator('[data-testid="hand"] .pcard');
  await cards.nth(2).tap();
  await expect(cards.nth(2)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('selected-count')).toHaveText('1/5');
  await cards.nth(2).tap();
  await expect(cards.nth(2)).toHaveAttribute('aria-pressed', 'false');
});

test('instrument target picker: a mouse click on a target card keeps focus inside the dialog (no blur)', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'mouse-only');
  await enterRound(page, ['forge-star']);
  await page.getByTestId('instrument-1').click();
  await page.getByTestId('instrument-use').click();
  await page.getByTestId('target-picker').waitFor();
  const target = page.getByTestId('target-picker').locator('.pcard').first();
  await target.click();
  await expect(target).toHaveAttribute('aria-pressed', 'true');
  const active = await page.evaluate(() => ({
    testid: document.activeElement?.getAttribute('data-testid'),
    inDialog: !!document.activeElement?.closest('[role="dialog"], .overlay'),
  }));
  expect(active.inDialog, '焦点仍在弹层内（没有丢到 body）').toBe(true);
  expect(active.testid, '焦点停在被点的那张目标牌上').toBe(await target.getAttribute('data-testid'));
});
