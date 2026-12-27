// 选盲星签与跳过：小→大、大→Boss、Boss 无跳过、开始盲注作废星签、刷新恢复状态、桌面与手机可点按且无横向滚动。
import { expect, test } from './fixtures';
import type { RunState } from '../../src/engine/types';
import { newRun } from '../../src/engine/run';
import { openWithSave } from './helpers';
import { confirmTwoStep } from './ux-polish-helpers';

const withTags = (over: Partial<RunState>): RunState => ({
  ...newRun('TAGS'),
  skipTags: [
    { blindIndex: 0, id: 'glean', status: 'pending' },
    { blindIndex: 1, id: 'daybreak', status: 'pending' },
  ],
  ...over,
});

async function continueRun(page: import('@playwright/test').Page) {
  await page.getByTestId('continue-run').click();
  await page.getByTestId('blind-select-screen').waitFor();
}

test.describe('blind skip and tags', () => {
  test('small blind shows its tag (art, name, effect) and a skip button; the big blind tag is listed too', async ({ page }) => {
    await openWithSave(page, withTags({}));
    await continueRun(page);
    await expect(page.getByTestId('skip-tag-panel')).toBeVisible();
    await expect(page.getByTestId('skip-tag-0')).toHaveAttribute('data-status', 'pending');
    await expect(page.getByTestId('tag-art-0')).toHaveJSProperty('naturalWidth', 256);
    await expect(page.getByTestId('tag-name-0')).toHaveText('拾遗签');
    await expect(page.getByTestId('tag-desc-0')).toContainText('获得 $4');
    await expect(page.getByTestId('skip-blind')).toBeVisible();
    await expect(page.getByTestId('skip-blind')).toHaveCount(1);
    await expect(page.getByTestId('tag-name-1')).toHaveText('启明签');
    await expect(page.getByTestId('tag-status-1')).toHaveText('待领取');
  });

  test('skip small → big blind select with a success notice and +$4; skip big → boss blind select; boss has no skip button', async ({ page }) => {
    await openWithSave(page, withTags({ money: 4 }));
    await continueRun(page);
    await confirmTwoStep(page, 'skip-blind', 'skip-cancel');
    await expect(page.getByTestId('blind-name')).toHaveText('大盲注');
    await expect(page.getByTestId('notice')).toContainText('跳过成功');
    await expect(page.getByTestId('notice')).toContainText('拾遗签');
    await expect(page.getByTestId('notice')).toContainText('获得 $4');
    await expect(page.getByTestId('skip-tag-0')).toHaveAttribute('data-status', 'claimed');
    await expect(page.getByTestId('skip-tag-0')).toHaveAttribute('data-current', 'false');
    await expect(page.getByTestId('skip-tag-1')).toHaveAttribute('data-current', 'true');
    await expect(page.getByTestId('skip-blind')).toHaveCount(1);
    // 仍然没有进入对局/结算/商店
    await expect(page.getByTestId('round-screen')).toHaveCount(0);
    await expect(page.getByTestId('shop-screen')).toHaveCount(0);
    await confirmTwoStep(page, 'skip-blind', 'skip-cancel');
    await expect(page.getByTestId('blind-name')).toContainText('星蚀');
    await expect(page.getByTestId('skip-blind')).toHaveCount(0);
    await expect(page.getByTestId('skip-tag-1')).toHaveAttribute('data-status', 'claimed');
    await expect(page.getByTestId('tag-status-0')).toHaveText('已领取');
    await expect(page.getByTestId('tag-status-1')).toHaveText('已领取');
  });

  test('boss blind select never shows a skip entry; starting a blind forfeits its tag and that survives a reload', async ({ page }) => {
    await openWithSave(page, withTags({ blindIndex: 2 }));
    await continueRun(page);
    await expect(page.getByTestId('skip-blind')).toHaveCount(0);
    await expect(page.getByTestId('blind-name')).toContainText('星蚀');

    await openWithSave(page, withTags({}));
    await continueRun(page);
    await page.getByTestId('blind-start').click();
    await page.getByTestId('round-screen').waitFor();
    // 对局中刷新：继续后回到对局页，星签状态（小盲注已失效、大盲注待领取）随存档恢复
    await page.reload();
    await page.getByTestId('title-screen').waitFor();
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await expect(page.getByTestId('hands-left')).toHaveText('4');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('starpact:save:v3') ?? '{}').run);
    expect(saved.skipTags.map((t: { status: string }) => t.status)).toEqual(['forfeited', 'pending']);
  });

  test('tag art, skip button and panel are tappable (≥44px) with no horizontal scroll on mobile and desktop', async ({ page }) => {
    await openWithSave(page, withTags({}));
    await continueRun(page);
    const box = await page.getByTestId('skip-blind').boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    const panel = await page.getByTestId('skip-tag-panel').boundingBox();
    expect(panel!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  });
});
