// v05-ux-polish · 标题页层级：唯一金色主按钮、继续显示进度、自定义种子默认收起、Logo 星环柔边；双视口几何与英文。
import { expect, test, type Page } from './fixtures';
import { newRun } from '../../src/engine/run';
import { shopState } from './helpers';
import { expectNoHorizontalOverflow, expectTapTargets, muteToggleCovering, openWithSave } from './helpers';

const classes = (page: Page, id: string) => page.getByTestId(id).getAttribute('class');

test.describe('v05-ux-polish · title hierarchy', () => {
  test('no save: New Game is the only gold button; the custom seed is collapsed until asked for', async ({ page }, testInfo) => {
    await page.goto('/');
    await page.getByTestId('title-screen').waitFor();
    await expect(page.getByTestId('continue-run')).toHaveCount(0);
    expect(await classes(page, 'new-run')).toContain('btn-primary');
    expect(await page.locator('.title-menu .btn-primary').count()).toBe(1);
    // 种子输入默认不渲染；「自定义种子」可展开 / 收起
    await expect(page.getByTestId('seed-panel')).toHaveCount(0);
    await expect(page.getByTestId('seed-input')).toHaveCount(0);
    const toggle = page.getByTestId('seed-toggle');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toHaveText(/自定义种子/);
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByTestId('seed-input')).toBeVisible();
    await toggle.click();
    await expect(page.getByTestId('seed-input')).toHaveCount(0);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/t6-title-nosave-${testInfo.project.name}.png` });
    await expectNoHorizontalOverflow(page, 'title (no save)');
    await expectTapTargets(page, 'title (no save)');
    expect(await muteToggleCovering(page)).toEqual([]);
  });

  test('with a save: Continue is the only gold button and shows ante, stage and coins', async ({ page }, testInfo) => {
    await openWithSave(page, { ...newRun('TITLE1'), money: 12 });
    await page.getByTestId('title-screen').waitFor();
    expect(await classes(page, 'continue-run')).toContain('btn-primary');
    expect(await classes(page, 'new-run')).not.toContain('btn-primary');
    expect(await page.locator('.title-menu .btn-primary').count()).toBe(1);
    await expect(page.getByTestId('continue-progress')).toHaveText('底注 1 · 小盲注 · $ 12 · 基础 · 标准'); // v0.7：追加牌组 / 难度
    // 选盲以外的阶段用阶段名
    await openWithSave(page, shopState(7, []));
    await page.getByTestId('title-screen').waitFor();
    await expect(page.getByTestId('continue-progress')).toHaveText('底注 1 · 星契商店 · $ 7 · 基础 · 标准');
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/t6-title-save-${testInfo.project.name}.png` });
    await expectNoHorizontalOverflow(page, 'title (save)');
    await expectTapTargets(page, 'title (save)');
    expect(await muteToggleCovering(page)).toEqual([]);
    // 展开种子区后仍然无横向溢出、控件 ≥44
    await page.getByTestId('seed-toggle').click();
    await expectNoHorizontalOverflow(page, 'title (seed open)');
    await expectTapTargets(page, 'title (seed open)');
  });

  test('the logo sits in a brass star ring with soft edges (CSS only, no new bitmap)', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('title-screen').waitFor();
    const ring = await page.evaluate(() => {
      const wrap = document.querySelector('.logo-ring')!;
      const before = getComputedStyle(wrap, '::before');
      const img = document.querySelector('.title-logo') as HTMLImageElement;
      return {
        radius: before.borderRadius,
        border: before.borderTopColor,
        shadow: before.boxShadow,
        mask: getComputedStyle(img).maskImage || getComputedStyle(img).webkitMaskImage,
        natural: img.naturalWidth,
      };
    });
    expect(ring.radius).toBe('50%');
    expect(ring.border).toMatch(/212, 168, 75/);
    expect(ring.shadow).toContain('rgba(240, 207, 122');
    expect(ring.mask).toMatch(/radial-gradient/);
    expect(ring.natural).toBe(512);
  });
});

test.describe('v05-ux-polish · title hierarchy (English)', () => {
  test.use({ locale: 'en-US' });
  test('the seed toggle and the Continue progress are in English', async ({ page }) => {
    await openWithSave(page, { ...newRun('TITLE3'), money: 9 });
    await page.getByTestId('title-screen').waitFor();
    await expect(page.getByTestId('seed-toggle')).toHaveText(/Custom seed/);
    await expect(page.getByTestId('continue-progress')).toHaveText('Ante 1 · Small Blind · $9 · Base · Standard');
    expect(/[\u4e00-\u9fff]/.test(await page.locator('.title-menu').innerText())).toBe(false);
    await page.getByTestId('seed-toggle').click();
    await expect(page.getByTestId('seed-input')).toBeVisible();
    await expectNoHorizontalOverflow(page, 'title (English, seed open)');
    await expectTapTargets(page, 'title (English, seed open)');
  });
});
