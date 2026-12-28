// fix-v05-ux-verify · 任务 5：老板要求①手牌自动排序。
// 底座已满足：默认 rank、按钮 / S 键切换、偏好存 settings:v1、只改显示序（ux-core 已测默认与切花色）。
// 这里补齐：S 键切回、弃牌补牌后仍按当前方式自动排序、存档 run.hand 保持原序（证明只改显示序）、
// 中英双视口控件 ≥44px、可访问名称明示「自动排序」语义。
import { expect, test, type Page } from '@playwright/test';
import { freshRound, openWithSave } from './helpers';

const SUIT_ORDER = ['spades', 'hearts', 'clubs', 'diamonds'];
const rankOf = (f: string) => Number(f.split('-')[0]!.replace('J', '11').replace('Q', '12').replace('K', '13').replace('A', '14'));
const suitOf = (f: string) => SUIT_ORDER.indexOf(f.split('-')[1]!);

const displayFaces = (page: Page) => page.locator('[data-testid="hand"] .pcard').evaluateAll((els) => els.map((e) => e.getAttribute('data-face') ?? ''));
const savedHandFaces = (page: Page) =>
  page.evaluate(() => {
    const face = (r: number) => (r === 11 ? 'J' : r === 12 ? 'Q' : r === 13 ? 'K' : r === 14 ? 'A' : String(r));
    return (JSON.parse(localStorage.getItem('starpact:save:v3') ?? '{}').run?.hand ?? []).map((c: { rank: number; suit: string }) => `${face(c.rank)}-${c.suit}`);
  });
const savedRun = (page: Page) => page.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('starpact:save:v3') ?? '{}').run));

const isSortedBy = (faces: string[], mode: 'rank' | 'suit') =>
  mode === 'rank'
    ? faces.every((f, i) => i === 0 || rankOf(faces[i - 1]!) > rankOf(f) || (rankOf(faces[i - 1]!) === rankOf(f) && suitOf(faces[i - 1]!) <= suitOf(f)))
    : faces.every((f, i) => i === 0 || suitOf(faces[i - 1]!) < suitOf(f) || (suitOf(faces[i - 1]!) === suitOf(f) && rankOf(faces[i - 1]!) >= rankOf(f)));

async function enterRound(page: Page): Promise<void> {
  await openWithSave(page, freshRound());
  await page.getByTestId('continue-run').click();
  await page.getByTestId('round-screen').waitFor();
}

test('default: the hand is auto-sorted by rank on load; the saved run.hand keeps its own order (display only)', async ({ page }) => {
  await enterRound(page);
  await expect(page.getByTestId('hand-sort')).toHaveAttribute('data-mode', 'rank');
  const shown = await displayFaces(page);
  expect(shown.length).toBe(8);
  expect(isSortedBy(shown, 'rank'), '显示序按点数从大到小').toBe(true);
  const saved = await savedHandFaces(page);
  expect([...saved].sort()).toEqual([...shown].sort());
  expect(saved.join(','), '存档里的 run.hand 顺序与显示序不同（排序只作用于显示）').not.toBe(shown.join(','));
});

test('switch to suit and back with the button and the S key; a discard keeps auto-sorting by the current mode; toggles never touch the save', async ({ page }) => {
  await enterRound(page);
  const save0 = await savedRun(page);
  const byRank = await displayFaces(page);

  await page.getByTestId('hand-sort').click();
  await expect(page.getByTestId('hand-sort')).toHaveAttribute('data-mode', 'suit');
  const bySuit = await displayFaces(page);
  expect(isSortedBy(bySuit, 'suit'), '按花色：黑桃→红桃→梅花→方片，花色内点数从大到小').toBe(true);
  expect(bySuit.join(',')).not.toBe(byRank.join(','));

  await page.keyboard.press('s');
  await expect(page.getByTestId('hand-sort')).toHaveAttribute('data-mode', 'rank');
  expect((await displayFaces(page)).join(',')).toBe(byRank.join(','));
  await page.keyboard.press('s');
  await expect(page.getByTestId('hand-sort')).toHaveAttribute('data-mode', 'suit');
  expect(await savedRun(page), '切换排序方式不改存档（含随机数状态）').toBe(save0);

  // 弃两张 → 补牌后仍按当前方式（花色）自动排好，手牌回到 8 张
  const cards = page.getByTestId('hand').locator('.pcard');
  await cards.nth(0).click();
  await cards.nth(1).click();
  await page.getByTestId('discard-cards').click();
  await expect(page.getByTestId('hand').locator('.pcard')).toHaveCount(8);
  await expect(page.getByTestId('hand-sort')).toHaveAttribute('data-mode', 'suit');
  const afterDiscard = await displayFaces(page);
  expect(isSortedBy(afterDiscard, 'suit'), '弃牌补牌后仍按花色自动排序').toBe(true);
  expect(afterDiscard.join(',')).not.toBe(bySuit.join(','));

  // 再切回点数：补进来的牌也按点数就位
  await page.keyboard.press('s');
  await expect(page.getByTestId('hand-sort')).toHaveAttribute('data-mode', 'rank');
  expect(isSortedBy(await displayFaces(page), 'rank')).toBe(true);
  expect((await savedHandFaces(page)).join(',')).not.toBe((await displayFaces(page)).join(','));
});

test.describe('sort control: ≥44×44 on both viewports, accessible name states the auto-sort semantics', () => {
  test('中文', async ({ page }) => {
    await enterRound(page);
    const button = page.getByTestId('hand-sort');
    await expect(button).toHaveText('按点数');
    const box = (await button.boundingBox())!;
    expect(Math.min(box.width, box.height), '排序控件 ≥44×44').toBeGreaterThanOrEqual(44);
    await expect(button).toHaveAccessibleName(/自动排序.*按点数/);
    await button.click();
    await expect(button).toHaveText('按花色');
    await expect(button).toHaveAccessibleName(/自动排序.*按花色/);
  });

  test.describe('English', () => {
    test.use({ locale: 'en-US' });
    test('accessible name says the hand is auto-sorted', async ({ page }) => {
      await enterRound(page);
      const button = page.getByTestId('hand-sort');
      await expect(button).toHaveText('By Rank');
      const box = (await button.boundingBox())!;
      expect(Math.min(box.width, box.height), 'sort control ≥44×44').toBeGreaterThanOrEqual(44);
      await expect(button).toHaveAccessibleName(/auto-sorted.*By Rank/i);
      await button.click();
      await expect(button).toHaveAccessibleName(/auto-sorted.*By Suit/i);
    });
  });
});
