// v05-ux-polish · P2 抛光：三盲进度预览、已选 x/5 与一键取消、选满轻提示零位移、触屏滑动选牌、空槽紧凑、
// 计分面板内嵌进度条、稀有度图形、分数轻弹、青铃演出不提前预览、结算预载不改状态。
import { expect, test, type Page } from './fixtures';
import { bossRound, cardEl, cashoutState, freshRound, openWithSave, shopState, withInstruments, withJokers } from './helpers';
import { newRun } from '../../src/engine/run';
import type { RunState } from '../../src/engine/types';

const boxOf = async (page: Page, id: string) => (await page.getByTestId(id).boundingBox())!;
const pressedCount = (page: Page) => page.getByTestId('hand').locator('.pcard[aria-pressed="true"]').count();
const withTags = (): RunState => ({
  ...newRun('P2TAGS'),
  skipTags: [
    { blindIndex: 0, id: 'glean', status: 'pending' },
    { blindIndex: 1, id: 'daybreak', status: 'pending' },
  ],
});

test.describe('v05-ux-polish · P2 polish', () => {
  test('blind select shows the three-blind progress with the current blind highlighted and its tag attached', async ({ page }) => {
    await openWithSave(page, withTags());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    const items = page.getByTestId('blind-progress').locator('li');
    await expect(items).toHaveCount(3);
    await expect(items.nth(0)).toHaveAttribute('data-current', 'true');
    await expect(items.nth(1)).toHaveAttribute('data-current', 'false');
    await expect(items.nth(0)).toContainText('小盲注');
    await expect(items.nth(1)).toContainText('大盲注');
    await expect(items.nth(2)).toContainText('星蚀');
    await expect(page.getByTestId('blind-progress-tag-0')).toHaveText('拾遗签');
    await expect(page.getByTestId('blind-progress-tag-0')).toHaveAttribute('data-status', 'pending');
  });

  test('selected count, clear-all and the non-flow full-selection hint', async ({ page }) => {
    await openWithSave(page, freshRound());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await expect(page.getByTestId('selected-count')).toHaveText('0/5');
    await expect(page.getByTestId('clear-selection')).toHaveCount(0);
    const faces = ['5-clubs', '5-diamonds', '3-spades', '2-hearts', '9-clubs'];
    for (const f of faces.slice(0, 4)) await cardEl(page, f).click();
    await expect(page.getByTestId('selected-count')).toHaveText('4/5');
    await expect(page.getByTestId('selection-hint')).toHaveCount(0);
    const playBefore = await boxOf(page, 'play-hand');
    await cardEl(page, faces[4]!).click();
    await expect(page.getByTestId('selected-count')).toHaveText('5/5');
    // v0.8（V8-16）：选满 5 张本身不提示；已选满再点第 6 张才给轻提示
    await expect(page.getByTestId('selection-hint')).toHaveCount(0);
    await cardEl(page, 'J-diamonds').click();
    await expect(page.getByTestId('selection-hint')).toBeVisible();
    await expect(page.getByTestId('selection-hint')).toContainText('5');
    await expect(page.getByTestId('selected-count')).toHaveText('5/5');
    // 轻提示不占文档流：出牌按钮几何不变
    expect(await boxOf(page, 'play-hand')).toEqual(playBefore);
    const vw = page.viewportSize()!.width;
    const hint = await boxOf(page, 'selection-hint');
    expect(hint.x).toBeGreaterThanOrEqual(0);
    expect(hint.x + hint.width).toBeLessThanOrEqual(vw);
    await expect(page.getByTestId('selection-hint')).toHaveCount(0, { timeout: 2500 }); // 约 1.5 秒自动消失
    await page.getByTestId('clear-selection').click();
    await expect(page.getByTestId('selected-count')).toHaveText('0/5');
    await expect(page.getByTestId('selection-hint')).toHaveCount(0);
    await expect(page.getByTestId('clear-selection')).toHaveCount(0);
  });

  test('on touch, swiping across cards selects them in order and never plays', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'touch-only');
    await openWithSave(page, freshRound());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    const cards = page.getByTestId('hand').locator('.pcard');
    const a = (await cards.nth(0).boundingBox())!;
    const c = (await cards.nth(2).boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const y = a.y + a.height / 2;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x + 10, y }] });
    for (let i = 1; i <= 12; i++) {
      const x = a.x + 10 + ((c.x + c.width / 2 - a.x - 10) * i) / 12;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page.getByTestId('selected-count')).toHaveText('3/5');
    expect(await pressedCount(page)).toBe(3);
    await expect(page.getByTestId('played-row')).toHaveCount(0);
    // 普通点按仍正常切换
    await cardEl(page, '5-clubs').tap();
    expect(await pressedCount(page)).toBeGreaterThanOrEqual(2);
  });

  test('on touch, a tap right after a swipe toggles that card — the swipe must not swallow the next click', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'touch-only');
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`console: ${m.text()}`);
    });
    await openWithSave(page, freshRound());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    const cards = page.getByTestId('hand').locator('.pcard');
    const a = (await cards.nth(0).boundingBox())!;
    const c = (await cards.nth(2).boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const y = a.y + a.height / 2;
    // Android WebView 的滑动：pointerdown → pointermove 越过相邻牌 → pointerup；手指移动过，松手不派发 click
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x + 10, y }] });
    for (let i = 1; i <= 12; i++) {
      const x = a.x + 10 + ((c.x + c.width / 2 - a.x - 10) * i) / 12;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
    }
    // 松手前停一下（零速度收尾）：Chromium 会把带惯性的滑动当作滚动手势，紧接着的 tap 被当成「停住惯性」而不合成 click，
    // 那是测试环境手势层的行为；Android WebView 上这次 tap 会正常合成 click——这里要验的正是那次 click 不被吞
    await page.waitForTimeout(300);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page.getByTestId('selected-count')).toHaveText('3/5');
    expect(await pressedCount(page)).toBe(3);
    const handsBefore = await page.getByTestId('hands-left').textContent();
    // 紧接着的真实点按：被点的那张必须翻转（选中 → 取消），不能被上一段滑动留下的「吞点击」标记吞掉
    const first = cards.nth(0);
    await expect(first).toHaveAttribute('aria-pressed', 'true');
    await first.tap();
    await expect(first).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByTestId('selected-count')).toHaveText('2/5');
    // 再点一张未选中的：选中（两个方向都正常切换）
    const fourth = cards.nth(3);
    await expect(fourth).toHaveAttribute('aria-pressed', 'false');
    await fourth.tap();
    await expect(fourth).toHaveAttribute('aria-pressed', 'true');
    expect(await pressedCount(page)).toBe(3);
    // 不误触出牌、无控制台错误
    await expect(page.getByTestId('played-row')).toHaveCount(0);
    expect(await page.getByTestId('hands-left').textContent()).toBe(handsBefore);
    expect(errors).toEqual([]);
  });

  test('empty Sigil / Instrument slots are compact but still present', async ({ page }) => {
    await openWithSave(page, freshRound());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    expect(await page.locator('.jslot:not(.instrument-slot)').count()).toBe(5);
    expect(await page.getByTestId('instrument-empty').count()).toBe(2);
    for (const sel of ['.jslot:not(.instrument-slot)', '.jslot.instrument-slot']) {
      const heights = await page.locator(sel).evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
      for (const h of heights) expect(h, sel).toBeLessThanOrEqual(48);
    }
  });

  test('a 5px progress bar sits inside the score panel and grows with the score; the score flashes', async ({ page }) => {
    await openWithSave(page, freshRound());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    const bar = await boxOf(page, 'score-progress');
    expect(bar.height).toBeGreaterThanOrEqual(4);
    expect(bar.height).toBeLessThanOrEqual(6);
    const panel = await boxOf(page, 'score-panel');
    expect(bar.y).toBeGreaterThanOrEqual(panel.y);
    expect(bar.y + bar.height).toBeLessThanOrEqual(panel.y + panel.height + 0.5);
    const fillBefore = await page.getByTestId('score-progress').locator('span').evaluate((el) => el.getBoundingClientRect().width);
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await expect(page.getByTestId('played-row')).toBeVisible();
    expect(await page.evaluate(() => document.getAnimations().some((a) => 'animationName' in a && (a as CSSAnimation).animationName === 'score-flash'))).toBe(true);
    await expect(page.getByTestId('played-row')).toHaveCount(0, { timeout: 20000 });
    const fillAfter = await page.getByTestId('score-progress').locator('span').evaluate((el) => el.getBoundingClientRect().width);
    expect(fillAfter).toBeGreaterThan(fillBefore);
  });

  test('joker cards carry a rarity glyph that never overlaps the name', async ({ page }) => {
    await openWithSave(page, shopState(20, ['stardust', 'gravel']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    for (const uid of [1, 2]) {
      await expect(page.getByTestId(`joker-rarity-${uid}`)).toHaveText(/[●◆★]/);
      // 图形在卡片右上角（名称条之外）；图形与名字的矩形不相交
      const geo = await page.evaluate((u) => {
        const g = document.querySelector(`[data-testid="joker-rarity-${u}"]`)!.getBoundingClientRect();
        const name = document.querySelector(`[data-testid="joker-${u}"] .jname`)!.getBoundingClientRect();
        const apart = g.left >= name.right - 0.5 || g.right <= name.left + 0.5 || g.top >= name.bottom - 0.5 || g.bottom <= name.top + 0.5;
        return { apart, glyph: { l: g.left, t: g.top, r: g.right, b: g.bottom }, name: { l: name.left, t: name.top, r: name.right, b: name.bottom } };
      }, uid);
      expect(geo.apart, `joker ${uid}: glyph ${JSON.stringify(geo.glyph)} must not intersect name ${JSON.stringify(geo.name)}`).toBe(true);
    }
  });

  test('under mind-read the presentation keeps the played hand type', async ({ page }) => {
    await openWithSave(page, bossRound('mind-read'));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    const pressed = await page.getByTestId('hand').locator('.pcard[aria-pressed="true"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!));
    const all = await page.getByTestId('hand').locator('.pcard').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!));
    for (const id of all) if (!pressed.includes(id)) await page.getByTestId(id).click();
    await expect(page.getByTestId('selected-count')).toHaveText('5/5');
    const before = await page.getByTestId('hand-type').innerText();
    await page.getByTestId('play-hand').click();
    // 读心确认条：确认打出
    const ok = page.getByTestId('mind-read-ok');
    if (await ok.count()) await ok.click();
    await expect(page.getByTestId('played-row')).toBeVisible();
    await expect(page.getByTestId('hand-type')).toHaveText(before);
    await expect(page.getByTestId('hand-type')).not.toHaveText('高牌');
  });

  test('under Blue Chime the preview holds the played hand type during the presentation and shows the new forced card only after it', async ({ page }) => {
    // 星屑契符让演出有几条贡献，够在演出中做断言
    await openWithSave(page, withJokers(bossRound('blue-chime'), ['stardust']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    const pressed = page.locator('button[data-testid^="card-"][aria-pressed="true"]');
    await expect(pressed).toHaveCount(1);
    // 强制牌之外再选一对（手里有 3 对，强制牌最多拆掉 1 对）：打出一手「一对」，不是高牌
    const pair = await page.evaluate(() => {
      const free = Array.from(document.querySelectorAll('button[data-testid^="card-"][aria-pressed="false"]'));
      const byRank = new Map<string, HTMLElement[]>();
      for (const el of free) {
        const rank = (el.getAttribute('data-face') ?? '').split('-')[0]!;
        byRank.set(rank, [...(byRank.get(rank) ?? []), el as HTMLElement]);
      }
      const two = [...byRank.values()].find((els) => els.length >= 2)!;
      return two.slice(0, 2).map((el) => el.getAttribute('data-testid')!);
    });
    for (const id of pair) await page.getByTestId(id).click();
    await expect(page.getByTestId('selected-count')).toHaveText('3/5');
    await expect(page.getByTestId('hand-type')).toHaveText('一对');
    await page.getByTestId('play-hand').click();
    await expect(page.getByTestId('played-row')).toBeVisible();
    // 演出中：引擎已结算并选好了下一张强制牌（selection 非空），牌型区不提前显示它的高牌预览
    await expect(page.getByTestId('round-screen')).toHaveAttribute('data-stage', 'animating');
    await expect(page.getByTestId('hand-type')).toHaveText('一对');
    await expect(page.getByTestId('hand-type')).not.toHaveText('高牌');
    // 演出结束：新强制牌在选牌里（1 张 pressed），常规预览恢复为它的高牌
    await expect(page.getByTestId('played-row')).toHaveCount(0, { timeout: 6000 });
    await expect(pressed).toHaveCount(1);
    await expect(page.getByTestId('hand-type')).toHaveText('高牌');
  });

  test('cash-out preloads the next shop images without touching the save', async ({ page }) => {
    await openWithSave(page, cashoutState(['stardust']));
    const before = await page.evaluate(() => localStorage.getItem('starpact:save:v3'));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('cashout-screen').waitFor();
    await expect.poll(() => page.evaluate(() => performance.getEntriesByType('resource').filter((e) => e.name.includes('/assets/gen/')).length)).toBeGreaterThan(0);
    expect(await page.evaluate(() => localStorage.getItem('starpact:save:v3'))).toBe(before);
  });
});

// 满配 390×844：选满 5 张（出现「取消选中」与选满提示）→ 出牌演出结束（上一手得分 / 分解 / 进度条），首屏仍不滚动
const FULL_JOKERS = ['stardust', 'gravel', 'twin-star', 'tri-glow', 'prism'] as const;
const fold = (page: Page) =>
  page.evaluate(() => {
    const ids = ['hand', 'play-hand', 'discard-cards', 'last-score', 'breakdown'];
    const bottom = (id: string) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      return el ? el.getBoundingClientRect().bottom : null;
    };
    return { scrollHeight: document.documentElement.scrollHeight, scrollWidth: document.documentElement.scrollWidth, innerWidth, innerHeight, bottoms: Object.fromEntries(ids.map((id) => [id, bottom(id)])) };
  });

async function maxLoadAfterPlay(page: Page): Promise<void> {
  // 底注 8：目标分远高于满配一手能打出的分数，演出结束后仍停留在对局页（否则会切到结算页）
  const maxLoad = { ...withInstruments(withJokers(freshRound(), [...FULL_JOKERS]), ['lone-star', 'twin-birth']), ante: 8 } as RunState;
  await openWithSave(page, maxLoad);
  await page.getByTestId('continue-run').click();
  await page.getByTestId('round-screen').waitFor();
  const cards = page.getByTestId('hand').locator('.pcard');
  for (let i = 0; i < 5; i++) await cards.nth(i).click();
  await expect(page.getByTestId('selected-count')).toHaveText('5/5');
  await expect(page.getByTestId('clear-selection')).toBeVisible();
  await expect(page.getByTestId('selection-hint')).toHaveCount(0); // v0.8（V8-16）：选满不提示
  let s = await fold(page);
  expect(s.scrollHeight, '选满 5 张：首屏不纵向滚动').toBeLessThanOrEqual(s.innerHeight);
  expect(s.scrollWidth, '选满 5 张：无横向滚动').toBeLessThanOrEqual(s.innerWidth);
  await page.getByTestId('play-hand').click();
  await expect(page.getByTestId('last-score')).not.toHaveText('', { timeout: 8000 });
  await expect(page.getByTestId('played-row')).toHaveCount(0, { timeout: 8000 });
  await expect(page.getByTestId('breakdown')).toBeVisible();
  await expect(page.getByTestId('score-progress')).toBeVisible();
  s = await fold(page);
  expect(s.scrollHeight, '出牌后：首屏不纵向滚动').toBeLessThanOrEqual(s.innerHeight);
  expect(s.scrollWidth, '出牌后：无横向滚动').toBeLessThanOrEqual(s.innerWidth);
  for (const id of ['hand', 'play-hand', 'discard-cards', 'last-score', 'breakdown']) {
    expect(s.bottoms[id], `${id} 底部应在首屏内`).not.toBeNull();
    expect(s.bottoms[id]!, `${id} 底部应在首屏内`).toBeLessThanOrEqual(s.innerHeight);
  }
}

test.describe('v05-ux-polish · max load on 390×844 after selecting five and playing', () => {
  test.skip(({ isMobile }) => !isMobile, '一屏口径只针对手机 390×844');
  test('zh-CN: five selected, then after the play — still the first screen', async ({ page }, testInfo) => {
    await maxLoadAfterPlay(page);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/p2-maxload-after-play-${testInfo.project.name}.png` });
  });
});

test.describe('v05-ux-polish · max load on 390×844 (English)', () => {
  test.use({ locale: 'en-US' });
  test.skip(({ isMobile }) => !isMobile, '一屏口径只针对手机 390×844');
  test('en: five selected, then after the play — still the first screen', async ({ page }, testInfo) => {
    await maxLoadAfterPlay(page);
    await expect(page.getByTestId('selection-hint')).toHaveCount(0);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/p2-maxload-after-play-${testInfo.project.name}.png` });
  });
});
