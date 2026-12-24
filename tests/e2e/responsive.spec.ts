// 响应式：两个视口无横向溢出、可点控件 ≥44×44、手机触屏完成选牌出牌
import { expect, test, type Page } from '@playwright/test';
import { cashoutState, freshRound, nearlyDefeated, openWithSave, shopState } from './helpers';

async function expectNoHorizontalOverflow(page: Page, label: string) {
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  expect(m.sw, `${label}: 不应有横向页面滚动`).toBeLessThanOrEqual(m.cw);
}

async function expectTapTargets(page: Page, label: string) {
  const small = await page.evaluate(() => {
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll('button, a, input, textarea'))) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.width < 44 || r.height < 44) out.push(`${el.getAttribute('data-testid') || el.tagName}:${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    return out;
  });
  expect(small, `${label}: 可点控件应 ≥44×44`).toEqual([]);
}

async function expectReadableText(page: Page, label: string) {
  const issues = await page.evaluate(() => {
    const out: string[] = [];
    const seen = new Set<Element>();
    for (const el of Array.from(document.querySelectorAll('body *'))) {
      const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent || '').trim());
      if (!own || seen.has(el)) continue;
      seen.add(el);
      const cs = getComputedStyle(el);
      if (parseFloat(cs.fontSize) < 12) out.push(`font<12: ${el.textContent?.trim().slice(0, 10)}`);
      // 文字被截断（单行元素 scrollWidth 超出且不可滚动）
      if (el.scrollWidth > el.clientWidth + 1 && cs.overflowX !== 'auto' && cs.overflowX !== 'scroll' && cs.whiteSpace === 'nowrap') {
        out.push(`clipped: ${el.textContent?.trim().slice(0, 10)}`);
      }
    }
    return out;
  });
  expect(issues, `${label}: 文字不应过小或被截断`).toEqual([]);
}

test.describe('responsive', () => {
  test('title, blind select, round, shop, cashout and end fit the viewport', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('title-screen').waitFor();
    await expectNoHorizontalOverflow(page, 'title');
    await expectTapTargets(page, 'title');
    await expectReadableText(page, 'title');

    await page.getByTestId('new-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await expectNoHorizontalOverflow(page, 'blind-select');
    await expectTapTargets(page, 'blind-select');
    await expectReadableText(page, 'blind-select');

    await page.getByTestId('blind-start').click();
    await page.getByTestId('round-screen').waitFor();
    for (let i = 0; i < 4; i++) await page.locator('[data-testid^="card-"]').nth(i).click();
    await expectNoHorizontalOverflow(page, 'round');
    await expectTapTargets(page, 'round');
    await expectReadableText(page, 'round');
    // 手牌 8 张全部可见可点（横向滑动容器内）
    await expect(page.locator('[data-testid^="card-"]')).toHaveCount(8);

    await openWithSave(page, shopState(30, ['stardust', 'gravel', 'corona']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await expectNoHorizontalOverflow(page, 'shop');
    await expectTapTargets(page, 'shop');
    await expectReadableText(page, 'shop');
    await page.getByTestId('joker-1').click();
    await page.getByTestId('joker-detail').waitFor();
    await expectTapTargets(page, 'joker-detail');
    await expectNoHorizontalOverflow(page, 'joker-detail');
    await page.getByTestId('modal-close').click();

    await openWithSave(page, cashoutState(['coffer', 'nine-sky', 'hoard']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('cashout-screen').waitFor();
    await expectNoHorizontalOverflow(page, 'cashout');
    await expectTapTargets(page, 'cashout');

    await openWithSave(page, nearlyDefeated());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('card-2-clubs').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('run-end').waitFor();
    await expectNoHorizontalOverflow(page, 'run-end');
    await expectTapTargets(page, 'run-end');
  });

  test('complete selection and play by touch', async ({ page, isMobile }) => {
    test.skip(!isMobile, '触屏用例只在手机项目运行');
    await openWithSave(page, freshRound());
    await page.getByTestId('continue-run').tap();
    await page.getByTestId('round-screen').waitFor();
    await page.getByTestId('card-5-clubs').tap();
    await page.getByTestId('card-5-diamonds').tap();
    await expect(page.getByTestId('card-5-clubs')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('hand-type')).toHaveText('一对');
    await page.getByTestId('play-hand').tap();
    await expect(page.getByTestId('score-total')).toHaveText('40');
    await expect(page.getByTestId('hands-left')).toHaveText('3');
    // 弃牌也可触屏完成
    await page.getByTestId('card-2-clubs').tap();
    await page.getByTestId('discard-cards').tap();
    await expect(page.getByTestId('discards-left')).toHaveText('2');
  });
});
