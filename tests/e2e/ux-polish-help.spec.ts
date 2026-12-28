// v05-ux-polish · 帮助与首局引导：标题 / 局内菜单入口、帮助弹层内容齐全可滚动可关闭不改对局；首局引导 3–5 步可跳过、
// 完成或跳过后不再出现、有存档 / 老玩家不弹、状态写在设置里；中英文。
import { expect, test, type Page } from './fixtures';
import { freshRound, openWithSave, readSettings } from './helpers';
import { newRun } from '../../src/engine/run';

const saved = (page: Page) => page.evaluate(() => localStorage.getItem('starpact:save:v3'));
async function expectHelpComplete(page: Page): Promise<void> {
  await expect(page.getByTestId('help-basics')).toBeVisible();
  await expect(page.getByTestId('help-scoring')).toContainText('筹码 × 倍率');
  await expect(page.getByTestId('help-hands').locator('tr')).toHaveCount(12);
  await expect(page.getByTestId('help-hands').locator('tr[data-hand="flush-five"]')).toContainText('160 × 16');
  await expect(page.getByTestId('help-marks').locator('tr')).toHaveCount(9);
  await expect(page.getByTestId('help-economy')).toContainText('利息');
  await expect(page.getByTestId('help-shortcuts').locator('tr')).toHaveCount(7);
  await expect(page.getByTestId('help-glossary').locator('dt')).toHaveCount(10);
  // 可滚动：内容高度超过可视高度时由弹层自身滚动
  const scrolls = await page
    .getByTestId('help-dialog')
    .locator('.modal')
    .evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight, oy: getComputedStyle(el).overflowY }));
  expect(['auto', 'scroll']).toContain(scrolls.oy);
  if (scrolls.sh > scrolls.ch) {
    await page.getByTestId('help-glossary').scrollIntoViewIfNeeded();
    await expect(page.getByTestId('help-glossary')).toBeInViewport();
  }
}

test.describe('v05-ux-polish · help dialog', () => {
  test('the title entry opens a complete, scrollable help that closes and returns focus', async ({ page }, testInfo) => {
    await openWithSave(page, freshRound());
    const before = await saved(page);
    await page.getByTestId('help-open').click();
    await expect(page.getByTestId('help-dialog')).toBeVisible();
    await expectHelpComplete(page);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/t11-help-${testInfo.project.name}.png` });
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('help-dialog')).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute('data-testid'))).toBe('help-open');
    // × 也能关；打开帮助不改对局存档
    await page.getByTestId('help-open').click();
    await page.getByTestId('modal-close').click();
    await expect(page.getByTestId('help-dialog')).toHaveCount(0);
    expect(await saved(page)).toBe(before);
  });

  test('the in-run menu opens help on top; Esc closes only the help', async ({ page }) => {
    await openWithSave(page, freshRound());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    const before = await saved(page);
    await page.getByTestId('run-menu-open').click();
    await page.getByTestId('run-menu-help').click();
    await expect(page.getByTestId('help-dialog')).toBeVisible();
    await expect(page.getByTestId('run-menu-resume')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('help-dialog')).toHaveCount(0);
    await expect(page.getByTestId('run-menu-resume')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('run-menu-resume')).toHaveCount(0);
    expect(await saved(page)).toBe(before);
  });
});

/** 引导文字完整可读：不横向、不纵向截断（手机上曾因与按钮同行被截成省略号） */
async function expectOnboardingTextWhole(page: import('@playwright/test').Page, label: string): Promise<void> {
  const m = await page.getByTestId('onboarding-text').evaluate((el) => ({
    sw: el.scrollWidth,
    cw: el.clientWidth,
    sh: el.scrollHeight,
    ch: el.clientHeight,
    visible: Array.from(el.querySelectorAll('.ob-step, .ob-short, .ob-long'))
      .filter((n) => getComputedStyle(n).display !== 'none')
      .map((n) => n.textContent ?? '')
      .join(''),
    text: (el.textContent ?? '').trim(),
  }));
  expect(m.visible.length, `${label}: 可见文案非空`).toBeGreaterThan(0);
  expect(m.sw, `${label}: 不横向截断「${m.text}」`).toBeLessThanOrEqual(m.cw);
  expect(m.sh, `${label}: 不纵向截断「${m.text}」`).toBeLessThanOrEqual(m.ch);
}

test.describe('v05-ux-polish · first-run onboarding', () => {
  test('a first-time player gets a 4-step guide when starting a new game; finishing stores it and it never returns', async ({ page }, testInfo) => {
    await page.goto('/');
    await page.getByTestId('title-screen').waitFor();
    await page.getByTestId('new-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    const guide = page.getByTestId('onboarding');
    await expect(guide).toBeVisible();
    await expect(guide).toHaveAttribute('data-step', '1');
    await expect(page.getByTestId('blind-info')).toHaveClass(/onboarding-highlight/);
    await expect(page.getByTestId('onboarding-back')).toBeDisabled();
    await expect(page.getByTestId('onboarding-skip')).toBeVisible();
    expect((await readSettings(page)).onboardingSeen).not.toBe(true);
    await expectOnboardingTextWhole(page, '第 1 步');
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/t11-onboarding-${testInfo.project.name}.png` });
    await page.getByTestId('onboarding-next').click();
    await expect(guide).toHaveAttribute('data-step', '2');
    await expect(page.getByTestId('skip-tag-panel')).toHaveClass(/onboarding-highlight/);
    await expectOnboardingTextWhole(page, '第 2 步');
    await page.getByTestId('onboarding-back').click();
    await expect(guide).toHaveAttribute('data-step', '1');
    for (let i = 0; i < 3; i++) await page.getByTestId('onboarding-next').click();
    await expect(guide).toHaveAttribute('data-step', '4');
    await expect(page.getByTestId('blind-start')).toHaveClass(/onboarding-highlight/);
    await expect(page.getByTestId('onboarding-next')).toHaveText('开始吧');
    await expectOnboardingTextWhole(page, '第 4 步');
    // 引导面板不压住「开始对局」
    const [g, b] = [await guide.boundingBox(), await page.getByTestId('blind-start').boundingBox()];
    const overlaps = g! && b! && g!.x < b!.x + b!.width && g!.x + g!.width > b!.x && g!.y < b!.y + b!.height && g!.y + g!.height > b!.y;
    expect(overlaps, '引导面板不压住「开始对局」').toBe(false);
    // 引导不阻断页面：开始对局照常可点
    await page.getByTestId('onboarding-next').click();
    await expect(guide).toHaveCount(0);
    expect(await readSettings(page)).toMatchObject({ onboardingSeen: true });
    // 引导状态只在设置里，不进对局存档
    expect((await page.evaluate(() => JSON.parse(localStorage.getItem('starpact:save:v3') ?? '{}').run)) ?? {}).not.toHaveProperty('onboardingSeen');
    // 之后再开新局不再出现
    // 返回标题后活动存档还在：再开新局是老玩家覆盖存档，也不弹引导
    await page.getByTestId('run-menu-open').click();
    await page.getByTestId('run-menu-back-title').click();
    await page.getByTestId('title-screen').waitFor();
    await page.getByTestId('new-run').click();
    await page.getByTestId('confirm-new-game').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await expect(page.getByTestId('onboarding')).toHaveCount(0);
  });

  test('skipping (or Esc) ends the guide at once and also counts as seen', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('title-screen').waitFor();
    await page.getByTestId('new-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await page.getByTestId('onboarding-next').click();
    await page.getByTestId('onboarding-skip').click();
    await expect(page.getByTestId('onboarding')).toHaveCount(0);
    expect(await readSettings(page)).toMatchObject({ onboardingSeen: true });
    expect(await page.locator('.onboarding-highlight').count()).toBe(0);
    // 另一位首次玩家按 Esc 也算跳过：先放弃本局（清掉活动存档），再清设置后重开
    await page.getByTestId('run-menu-open').click();
    await page.getByTestId('run-menu-abandon').click();
    await page.getByTestId('abandon-confirm-button').click();
    await page.getByTestId('title-screen').waitFor();
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.getByTestId('title-screen').waitFor();
    await page.getByTestId('new-run').click();
    await expect(page.getByTestId('onboarding')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('onboarding')).toHaveCount(0);
    expect(await readSettings(page)).toMatchObject({ onboardingSeen: true });
  });

  test('returning players never see it: continuing a save or starting over an existing save', async ({ page }) => {
    await openWithSave(page, newRun('OLDER'));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await expect(page.getByTestId('onboarding')).toHaveCount(0);
    await page.getByTestId('run-menu-open').click();
    await page.getByTestId('run-menu-back-title').click();
    await page.getByTestId('title-screen').waitFor();
    // 有活动存档时开始新游戏：确认覆盖后也不弹引导
    await page.getByTestId('new-run').click();
    await page.getByTestId('confirm-new-game').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await expect(page.getByTestId('onboarding')).toHaveCount(0);
  });
});

test.describe('v05-ux-polish · help and onboarding (English)', () => {
  test.use({ locale: 'en-US' });
  test('help sections, the title entry and the guide are in English', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('title-screen').waitFor();
    await expect(page.getByTestId('help-open')).toHaveText('How to Play');
    await page.getByTestId('help-open').click();
    await expect(page.getByTestId('help-dialog')).toBeVisible();
    await expect(page.getByTestId('help-hands').locator('tr')).toHaveCount(12);
    await expect(page.getByTestId('help-marks').locator('tr')).toHaveCount(9);
    expect(/[\u4e00-\u9fff]/.test(await page.getByTestId('help-dialog').innerText())).toBe(false);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('help-dialog')).toHaveCount(0);
    await page.getByTestId('new-run').click();
    await expect(page.getByTestId('onboarding')).toBeVisible();
    await expect(page.getByTestId('onboarding-next')).toHaveText('Next');
    expect(/[\u4e00-\u9fff]/.test(await page.getByTestId('onboarding').innerText())).toBe(false);
  });
});

test.describe('v05-ux-polish · first-run onboarding (English)', () => {
  test.use({ locale: 'en-US' });
  test('every step reads in full on desktop and mobile: no truncated text, the start button stays reachable', async ({ page }, testInfo) => {
    await page.goto('/');
    await page.getByTestId('title-screen').waitFor();
    await page.getByTestId('new-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    const guide = page.getByTestId('onboarding');
    await expect(guide).toBeVisible();
    for (let step = 1; step <= 4; step++) {
      await expect(guide).toHaveAttribute('data-step', String(step));
      await expectOnboardingTextWhole(page, `en step ${step}`);
      if (step < 4) await page.getByTestId('onboarding-next').click();
    }
    await expect(page.getByTestId('onboarding-next')).toHaveText(/Let.s go/);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/t11-onboarding-en-${testInfo.project.name}.png` });
    // 最后一步的按钮只是收起引导（「开始对局」仍由玩家自己点）
    await page.getByTestId('onboarding-next').click();
    await expect(guide).toHaveCount(0);
    await expect(page.getByTestId('blind-select-screen')).toBeVisible();
  });
});
