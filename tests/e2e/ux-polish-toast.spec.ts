// v05-ux-polish · Toast 浮层：不占文档流（出现 / 消失位移 0px）、避开顶栏与主操作、关闭按钮 ≥44、
// 普通提示约 3 秒自动消失且可手动关、导入错误只在一处呈现；中英文。
import { expect, test, type Page } from './fixtures';
import { newRun } from '../../src/engine/run';
import { confirmTwoStep } from './ux-polish-helpers';
import { freshRound, openWithSave } from './helpers';
import type { RunState } from '../../src/engine/types';

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
const box = async (page: Page, id: string): Promise<Box> => (await page.getByTestId(id).boundingBox())!;
const overlap = (a: Box, b: Box) => Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 1;
const withTags = (): RunState => ({
  ...newRun('TOAST'),
  skipTags: [
    { blindIndex: 0, id: 'glean', status: 'pending' },
    { blindIndex: 1, id: 'daybreak', status: 'pending' },
  ],
});

test.describe('v05-ux-polish · toast', () => {
  test('a success notice floats without moving anything, clears the top bar and the main action, and fades after about 3 s', async ({ page }, testInfo) => {
    await openWithSave(page, withTags());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    // 跳过后星签面板自身的内容会变，不算位移：比较其它元素
    const ids = ['blind-start', 'blind-info', 'top-bar'];
    const before = await Promise.all(ids.map((id) => box(page, id)));
    await confirmTwoStep(page, 'skip-blind', 'skip-cancel');
    const notice = page.getByTestId('notice');
    await expect(notice).toBeVisible();
    await expect(notice).toHaveAttribute('data-kind', 'info');
    await expect(notice).toHaveAttribute('role', 'status');
    // 零位移：提示出现前后页面元素几何完全一致
    const after = await Promise.all(ids.map((id) => box(page, id)));
    after.forEach((b, i) => expect(b, ids[i]).toEqual(before[i]));
    // 避开顶栏 / 静音开关 / 主操作；不出视口
    const n = await box(page, 'notice');
    const topBar = await box(page, 'top-bar');
    const mute = await box(page, 'mute-toggle');
    const start = await box(page, 'blind-start');
    expect(overlap(n, topBar)).toBe(false);
    expect(overlap(n, mute)).toBe(false);
    expect(overlap(n, start)).toBe(false);
    expect(n.y).toBeGreaterThanOrEqual(topBar.y + topBar.height);
    const vw = page.viewportSize()!.width;
    expect(n.x).toBeGreaterThanOrEqual(0);
    expect(n.x + n.width).toBeLessThanOrEqual(vw);
    const close = await box(page, 'notice-dismiss');
    expect(close.width).toBeGreaterThanOrEqual(44);
    expect(close.height).toBeGreaterThanOrEqual(44);
    const hit = await page.evaluate(({ x, y }) => (document.elementFromPoint(x, y) as HTMLElement | null)?.getAttribute('data-testid'), { x: close.x + close.width / 2, y: close.y + close.height / 2 });
    expect(hit).toBe('notice-dismiss');
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/t12-toast-${testInfo.project.name}.png` });
    // 约 3 秒自动消失
    await expect(notice).toHaveCount(0, { timeout: 5000 });
    // 手动关闭也行
    await openWithSave(page, withTags());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await confirmTwoStep(page, 'skip-blind', 'skip-cancel');
    await notice.waitFor();
    await page.getByTestId('notice-dismiss').click();
    await expect(notice).toHaveCount(0);
  });

  test('an invalid save code is reported in one place only (inside the dialog)', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('import-save').click();
    await page.getByTestId('import-code-text').fill('not-a-save-code');
    await page.getByTestId('do-import').click();
    await expect(page.getByTestId('save-code-dialog').locator('[role="alert"]')).toContainText('存档码无效');
    await expect(page.getByTestId('notice')).toHaveCount(0);
    await page.getByTestId('modal-close').click();
    await expect(page.getByTestId('save-code-dialog')).toHaveCount(0);
    await page.waitForTimeout(300);
    await expect(page.getByTestId('notice')).toHaveCount(0);
  });

  test('no notice means nothing in the flow: the game area starts right under the top bar', async ({ page }) => {
    await openWithSave(page, freshRound());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await expect(page.getByTestId('notice')).toHaveCount(0);
    expect(await page.locator('.notice-slot').count()).toBe(0);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe('v05-ux-polish · toast (English)', () => {
  test.use({ locale: 'en-US' });
  test('the success toast is English, polite and within the viewport', async ({ page }) => {
    await openWithSave(page, withTags());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await confirmTwoStep(page, 'skip-blind', 'skip-cancel');
    const notice = page.getByTestId('notice');
    await expect(notice).toBeVisible();
    await expect(notice).toHaveAttribute('aria-live', 'polite');
    expect(/[\u4e00-\u9fff]/.test(await notice.innerText())).toBe(false);
    const n = await box(page, 'notice');
    const vw = page.viewportSize()!.width;
    expect(n.x).toBeGreaterThanOrEqual(0);
    expect(n.x + n.width).toBeLessThanOrEqual(vw);
    await expect(page.getByTestId('notice-dismiss')).toHaveAttribute('aria-label', /dismiss/i);
  });
  test('there is never more than one notice: a second success replaces the first instead of stacking', async ({ page }) => {
    await openWithSave(page, withTags());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await confirmTwoStep(page, 'skip-blind', 'skip-cancel');
    const notice = page.getByTestId('notice');
    await expect(notice).toHaveCount(1);
    await expect(notice).toHaveAttribute('data-kind', 'info');
    const firstText = (await notice.innerText()).trim();
    const firstName = (await page.getByTestId('blind-name').innerText()).trim();
    // 跳过下一道盲注：盲注换了一道，新提示替换旧提示（文案换成第二张星签），同屏始终只有一条
    await confirmTwoStep(page, 'skip-blind', 'skip-cancel');
    await expect(page.getByTestId('blind-name')).not.toHaveText(firstName);
    await expect(notice).toHaveCount(1);
    await expect(notice).not.toHaveText(firstText);
    expect(await page.locator('[data-testid="notice"]').count()).toBe(1);
    // 错误 Toast 的持久 / 去重 / 成功后收起：界面层所有按钮都先校验再放行（出牌、弃牌、购买、导出、导入），
    // 玩家正常操作触发不了错误提示——该路径是防御层，由 tests/unit/noticePolicy.test.ts 用真实命令驱动动作层覆盖
  });
});
