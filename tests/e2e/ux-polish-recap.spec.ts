// v05-ux-polish · 结算 / 终局复盘：利息副注、逐行出现与快进、确认前星币不变、失败差额、最终契符 / 星蚀 / 最佳得分、
// 复制种子与同种子重开（确定性起手）。
import { expect, test } from './fixtures';
import { newRun, selectBlind } from '../../src/engine/run';
import { cardFace } from '../../src/engine/cards';
import { cashoutState, cardEl, nearlyDefeated, nearlyVictorious, openWithSave, openWithSettings, withJokers } from './helpers';

const savedMoney = (page: import('@playwright/test').Page) =>
  page.evaluate(() => (JSON.parse(localStorage.getItem('starpact:save:v3') ?? '{"run":{"money":-1}}').run as { money: number }).money);
const facesOf = (page: import('@playwright/test').Page) => page.getByTestId('hand').locator('.pcard').evaluateAll((els) => els.map((e) => e.getAttribute('data-face')));

test.describe('v05-ux-polish · cash-out recap', () => {
  test('income rows appear one by one, Space skips, and coins change only when confirmed', async ({ page }, testInfo) => {
    await openWithSave(page, { ...cashoutState(['stardust']), money: 12 });
    await page.getByTestId('continue-run').click();
    await page.getByTestId('cashout-screen').waitFor();
    // 逐行：刚进入时还没全部出现；v0.8（V8-24）起主按钮文案始终是「确认并进入商店」，此时点击只补完显示（data-action=reveal）
    expect(Number(await page.getByTestId('cashout-screen').getAttribute('data-rows-shown'))).toBeLessThan(4);
    await expect(page.getByTestId('cashout-confirm')).toHaveText('确认并进入商店');
    await expect(page.getByTestId('cashout-confirm')).toHaveAttribute('data-action', 'reveal');
    await expect(page.getByTestId('cashout-confirm')).toBeEnabled();
    await expect(page.getByTestId('cashout-interest-note')).toHaveText('每满 $5 +$1，上限 $5');
    expect(await savedMoney(page)).toBe(12);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/t10-cashout-${testInfo.project.name}.png` });
    // 空格快进：必须立即全部显出（200ms 远小于逐行自然走完的 4×260ms，焦点在 body 上也要生效）
    await page.keyboard.press('Space');
    await expect(page.getByTestId('cashout-screen')).toHaveAttribute('data-rows-shown', '4', { timeout: 200 });
    await expect(page.getByTestId('cashout-gold')).toBeVisible();
    await expect(page.getByTestId('cashout-interest')).toHaveText('+$2');
    await expect(page.getByTestId('cashout-confirm')).toBeEnabled();
    await expect(page.getByTestId('cashout-confirm')).toHaveText('确认并进入商店');
    await expect(page.getByTestId('cashout-confirm')).toHaveAttribute('data-action', 'claim');
    expect(await savedMoney(page)).toBe(12);
    const total = Number((await page.getByTestId('cashout-total').innerText()).replace(/\D/g, ''));
    await page.getByTestId('cashout-confirm').click();
    await page.getByTestId('shop-screen').waitFor();
    expect(await savedMoney(page)).toBe(12 + total);
  });

  test('the Skip button skips the row animation, then the same button confirms', async ({ page }) => {
    await openWithSave(page, { ...cashoutState(['stardust']), money: 12 });
    await page.getByTestId('continue-run').click();
    await page.getByTestId('cashout-screen').waitFor();
    expect(Number(await page.getByTestId('cashout-screen').getAttribute('data-rows-shown'))).toBeLessThan(4);
    // 逐行未完时点主按钮（v0.8：文案已是「确认并进入商店」，此时只补完显示）：立即全部显出，星币不变
    await page.getByTestId('cashout-confirm').click();
    await expect(page.getByTestId('cashout-screen')).toHaveAttribute('data-rows-shown', '4', { timeout: 200 });
    await expect(page.getByTestId('cashout-confirm')).toHaveText('确认并进入商店');
    await expect(page.getByTestId('cashout-confirm')).toHaveAttribute('data-action', 'claim');
    await expect(page.getByTestId('cashout-screen')).toBeVisible(); // 第一下不离开、不入账
    expect(await savedMoney(page)).toBe(12);
    const total = Number((await page.getByTestId('cashout-total').innerText()).replace(/\D/g, ''));
    // 焦点在按钮上按 Enter：按钮自己响应（入账），全局快进不抢、不双触发
    await page.keyboard.press('Enter');
    await page.getByTestId('shop-screen').waitFor();
    expect(await savedMoney(page)).toBe(12 + total);
  });

  test('the interest note shows the raised cap with the Charter', async ({ page }) => {
    await openWithSave(page, { ...cashoutState([]), money: 40, vouchers: ['lingering-interest'] });
    await page.getByTestId('continue-run').click();
    await page.getByTestId('cashout-screen').waitFor();
    await expect(page.getByTestId('cashout-interest-note')).toHaveText('每满 $5 +$1，上限 $7（余息券）');
    await expect(page.getByTestId('cashout-interest')).toHaveText('+$7');
  });

  test('reduced motion shows every row at once', async ({ page }) => {
    await openWithSave(page, cashoutState([]));
    await openWithSettings(page, { reducedMotion: 'on' });
    await page.getByTestId('continue-run').click();
    await page.getByTestId('cashout-screen').waitFor();
    await expect(page.getByTestId('cashout-gold')).toBeVisible();
    await expect(page.getByTestId('cashout-confirm')).toBeEnabled();
  });
});

test.describe('v05-ux-polish · run-end recap', () => {
  test('defeat shows the gap, the final Sigils, the best score and the eclipse; seed copy and same-seed restart work', async ({ page }, testInfo) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await openWithSave(page, withJokers(nearlyDefeated(), ['stardust']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await cardEl(page, '2-clubs').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('outcome-continue').click(); // v06：停留不再自动进入，显式点「继续」
    await page.getByTestId('run-end').waitFor();
    await expect(page.getByTestId('run-end')).toHaveAttribute('data-outcome', 'defeat');
    // 失败差额是分数不是星币：真实分数 / 目标 / 差额，不带 $
    const gap = (await page.getByTestId('run-end-gap').innerText()).trim();
    expect(gap, gap).not.toContain('$');
    const m = gap.match(/本局得分 (\d+) \/ 目标 (\d+)，差 (\d+)/);
    expect(m, gap).not.toBeNull();
    expect(Number(m![3])).toBe(Number(m![2]) - Number(m![1]));
    await expect(page.getByTestId('run-end-jokers')).toContainText('星屑');
    await expect(page.getByTestId('run-end-eclipse')).toContainText('本底注星蚀');
    await expect(page.getByTestId('run-end-best')).toHaveText(/^\d+$/);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/t10-defeat-${testInfo.project.name}.png` });
    // 一键复制种子
    await page.getByTestId('run-end-copy-seed').click();
    await expect(page.getByTestId('run-end-copy-state')).toHaveAttribute('data-state', 'ok');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('E2ESEED');
    // 同种子重开：同一随机种子的确定性起手
    const first = selectBlind(newRun('E2ESEED'));
    if (!first.ok) throw new Error('seed E2ESEED should start');
    // 界面手牌默认按点数排序：比较前两边都排序
    const expected = first.state.hand.map((c) => cardFace(c.rank, c.suit)).sort();
    await page.getByTestId('run-end-restart-seed').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await expect(page.getByTestId('ante')).toHaveText('1 / 8');
    await page.getByTestId('blind-start').click();
    await page.getByTestId('round-screen').waitFor();
    const faces = await facesOf(page);
    expect([...faces].sort()).toEqual(expected);
    expect(await savedMoney(page)).toBe(newRun('E2ESEED').money);
  });

  test('victory lists the final Sigils with names and icons', async ({ page }) => {
    await openWithSave(page, withJokers(nearlyVictorious(), ['stardust', 'gravel']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('outcome-continue').click(); // v06：停留不再自动进入，显式点「继续」
    await page.getByTestId('cashout-screen').waitFor();
    await page.keyboard.press('Space');
    await page.getByTestId('cashout-confirm').click();
    await page.getByTestId('run-end').waitFor();
    await expect(page.getByTestId('run-end')).toHaveAttribute('data-outcome', 'victory');
    await expect(page.getByTestId('run-end-gap')).toHaveCount(0);
    await expect(page.getByTestId('run-end-jokers')).toContainText('星屑');
    await expect(page.getByTestId('run-end-jokers')).toContainText('砾石');
    expect(await page.getByTestId('run-end-jokers').locator('img').count()).toBe(2);
    await expect(page.getByTestId('run-end-eclipse')).toContainText('本底注星蚀');
  });
});
