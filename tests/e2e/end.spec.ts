// 终局：注入「差一手」的状态，在界面上打完最后一步构造胜利与失败；返回标题后不显示继续
import { expect, test } from './fixtures';
import { claimCashoutUi, nearlyDefeated, nearlyVictorious, openWithSave, cardEl } from './helpers';

test.describe('run end', () => {
  test('running out of hands ends in defeat and clears the active save', async ({ page }) => {
    await openWithSave(page, nearlyDefeated());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await expect(page.getByTestId('hands-left')).toHaveText('1');
    await cardEl(page, '2-clubs').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('outcome-continue').click(); // v06：停留不再自动进入，显式点「继续」
    const end = page.getByTestId('run-end');
    await end.waitFor();
    await expect(end).toHaveAttribute('data-outcome', 'defeat');
    await expect(end).toContainText('契约破裂');
    await expect(page.getByTestId('run-stats')).toContainText('E2ESEED');
    expect(await page.evaluate(() => localStorage.getItem('starpact:save:v3'))).toBeNull();
    await page.getByTestId('back-title').click();
    await page.getByTestId('title-screen').waitFor();
    await expect(page.getByTestId('continue-run')).toHaveCount(0);
    // 刷新后也不会再出现「继续」
    await page.reload();
    await page.getByTestId('title-screen').waitFor();
    await expect(page.getByTestId('continue-run')).toHaveCount(0);
  });

  test('beating the ante 8 boss leads to victory without a shop', async ({ page }) => {
    await openWithSave(page, nearlyVictorious());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await expect(page.getByTestId('ante')).toHaveText('8 / 8');
    await expect(page.getByTestId('target-score')).toHaveText('300000');
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('outcome-continue').click(); // v06：停留不再自动进入，显式点「继续」
    await page.getByTestId('cashout-screen').waitFor();
    await expect(page.getByTestId('cashout-blind')).toHaveText('+$8');
    await claimCashoutUi(page);
    const end = page.getByTestId('run-end');
    await end.waitFor();
    await expect(end).toHaveAttribute('data-outcome', 'victory');
    await expect(end).toContainText('星契兑现');
    await expect(page.getByTestId('shop-screen')).toHaveCount(0);
    await expect(page.getByTestId('run-stats')).toContainText('8');
    // 没有活动存档：再来一局直接进选盲
    await page.getByTestId('play-again').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await expect(page.getByTestId('ante')).toHaveText('1 / 8');
  });
});
