// 核心循环：新游戏 → 选盲 → 出牌/弃牌 → 达到门槛 → 结算 → 商店
import { expect, test } from './fixtures';
import { claimCashoutUi, freshRound, openWithSave, cardEl } from './helpers';
import { startNewRun } from './helpers';

test.describe('core loop', () => {
  test('new game, blind select, play and discard through the UI', async ({ page }) => {
    await page.goto('/');
    // v05-ux-polish：自定义种子默认收起，先展开
    await page.getByTestId('seed-toggle').click();
    await page.getByTestId('seed-input').fill('STAR42');
    await startNewRun(page);
    await page.getByTestId('blind-select-screen').waitFor();
    await expect(page.getByTestId('ante')).toHaveText('1 / 8');
    await expect(page.getByTestId('blind-name')).toHaveText('小盲注');
    await expect(page.getByTestId('target-score')).toHaveText('300');
    await expect(page.getByTestId('blind-reward')).toHaveText('$3');
    await expect(page.getByTestId('boss-name')).not.toHaveText('');
    await expect(page.getByTestId('preview-hand-size')).toHaveText('8');
    await expect(page.getByTestId('preview-hands')).toHaveText('4 次');
    await expect(page.getByTestId('preview-discards')).toHaveText('3 次');
    // v0.3：小盲注显示星签与跳过入口
    await expect(page.getByTestId('skip-blind')).toBeVisible();

    await page.getByTestId('blind-start').click();
    await page.getByTestId('round-screen').waitFor();
    await expect(page.getByTestId('seed')).toContainText('STAR42');
    const cards = page.locator('[data-testid^="card-"]');
    await expect(cards).toHaveCount(8);
    await expect(page.getByTestId('hands-left')).toHaveText('4');
    await expect(page.getByTestId('discards-left')).toHaveText('3');
    await expect(page.getByTestId('score-total')).toHaveText('0');

    // 出一张牌：分数更新、出牌次数 -1、贡献明细出现
    await cards.first().click();
    await expect(cards.first()).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('hand-type')).not.toHaveText('—');
    await page.getByTestId('play-hand').click();
    await expect(page.getByTestId('hands-left')).toHaveText('3');
    await expect(page.getByTestId('last-score')).not.toHaveText('');
    const score = Number((await page.getByTestId('score-total').innerText()).replace(/\D/g, ''));
    expect(score).toBeGreaterThan(0);
    await expect(page.getByTestId('breakdown').locator('.contrib').first()).toBeVisible();
    await expect(cards).toHaveCount(8);

    // 弃两张牌：弃牌次数 -1
    await cards.nth(0).click();
    await cards.nth(1).click();
    await page.getByTestId('discard-cards').click();
    await expect(page.getByTestId('discards-left')).toHaveText('2');

    // 未选牌时出牌不可用
    await expect(page.getByTestId('play-hand')).toBeDisabled();
  });

  test('reaching the target leads to cashout, then the shop and the next blind', async ({ page }) => {
    // 注入距门槛只差一点的状态，用一对 5 击败小盲注
    await openWithSave(page, cashoutStateReady());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('outcome-continue').click(); // v06：停留不再自动进入，显式点「继续」
    await page.getByTestId('cashout-screen').waitFor();
    await expect(page.getByTestId('cashout-blind')).toHaveText('+$3');
    await expect(page.getByTestId('cashout-hands')).toHaveText('+$3');
    await expect(page.getByTestId('cashout-total')).toHaveText('+$6');
    await claimCashoutUi(page);
    await page.getByTestId('shop-screen').waitFor();
    await expect(page.getByTestId('shop-offers').locator('.shop-card')).toHaveCount(2);
    await expect(page.getByTestId('money')).toContainText('$10');
    await page.getByTestId('leave-shop').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await expect(page.getByTestId('blind-name')).toHaveText('大盲注');
    await expect(page.getByTestId('target-score')).toHaveText('450');
  });
});

/** 距门槛差一点、手里有固定一对的状态 */
function cashoutStateReady() {
  const base = freshRound();
  return { ...base, roundScore: 299 };
}
