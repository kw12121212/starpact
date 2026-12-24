// 星蚀盲注在界面上的关键行为：青铃强制选牌、曜果翻面契符
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { bossRound, openWithSave } from './helpers';

const selectedCard = (page: Page) => page.locator('button[data-testid^="card-"][aria-pressed="true"]');

test.describe('boss blinds through the UI', () => {
  test('青铃：强制牌始终在选牌里，出牌与弃牌都带上它，点它不能取消', async ({ page }) => {
    await openWithSave(page, bossRound('blue-chime'));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await expect(selectedCard(page)).toHaveCount(1);
    const forcedId = (await selectedCard(page).getAttribute('data-testid')) as string;
    // 只带强制牌就能出牌
    await expect(page.getByTestId('play-hand')).toBeEnabled();
    await page.getByTestId('play-hand').click();
    await expect(page.getByTestId('hands-left')).toHaveText('3');
    await expect(page.getByTestId('last-score')).not.toHaveText('');
    await expect(page.getByTestId(forcedId)).toHaveCount(0);
    // 新的强制牌自动在选牌里；点它不能取消
    await expect(page.getByTestId('play-hand')).toBeEnabled();
    await expect(selectedCard(page)).toHaveCount(1);
    const secondId = (await selectedCard(page).getAttribute('data-testid')) as string;
    await page.getByTestId(secondId).click();
    await expect(selectedCard(page)).toHaveCount(1);
    await expect(page.getByTestId(secondId)).toHaveAttribute('aria-pressed', 'true');
    // 再点一张并弃牌：弃牌同样包含强制牌
    await page.locator('button[data-testid^="card-"][aria-pressed="false"]').first().click();
    await expect(selectedCard(page)).toHaveCount(2);
    await page.getByTestId('discard-cards').click();
    await expect(page.getByTestId('discards-left')).toHaveText('2');
    await expect(page.getByTestId(secondId)).toHaveCount(0);
    await expect(page.getByTestId('hands-left')).toHaveText('3');
  });

  test('曜果：契符翻面显示「$ ?」，不能查看详情', async ({ page }) => {
    await openWithSave(page, bossRound('sun-fruit', ['stardust', 'gravel']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    const cards = page.locator('button[data-testid^="joker-"]');
    await expect(cards).toHaveCount(2);
    for (const card of await cards.all()) {
      await expect(card).toContainText('翻面');
      await expect(card).toContainText('$ ?');
    }
    await expect(page.getByTestId('joker-price-1')).toHaveText('$ ?');
    await expect(page.getByTestId('joker-price-2')).toHaveText('$ ?');
    // 翻面契符不可点击（不打开详情、不调序、不出售）
    await expect(cards.first()).toBeDisabled();
    await expect(page.getByTestId('joker-detail')).toHaveCount(0);
  });
});
