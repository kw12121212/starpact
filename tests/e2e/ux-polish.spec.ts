// v05-ux-polish 的 E2E：从防误触两段确认与导入覆盖二次确认开始（后续任务往这个文件追加）。
import { expect, test, type Page } from './fixtures';
import type { RunState } from '../../src/engine/types';
import { newRun } from '../../src/engine/run';
import { consumableDef, consumableSellPrice } from '../../src/content/consumables';
import { openWithSave, saveCodeOf, shopState, withInstruments } from './helpers';
import { confirmTwoStep } from './ux-polish-helpers';

const moneyOf = (page: Page) => page.getByTestId('money').innerText();
const savedRun = (page: Page): Promise<{ money: number; blindIndex: number; ante: number; phase: string }> =>
  page.evaluate(() => {
    const run = JSON.parse(localStorage.getItem('starpact:save:v3') ?? '{}').run;
    return { money: run.money, blindIndex: run.blindIndex, ante: run.ante, phase: run.phase };
  });

const withTags = (over: Partial<RunState>): RunState => ({
  ...newRun('POLTAG'),
  skipTags: [
    { blindIndex: 0, id: 'glean', status: 'pending' },
    { blindIndex: 1, id: 'daybreak', status: 'pending' },
  ],
  ...over,
});

test.describe('v05-ux-polish · two-step confirmations', () => {
  test('skipping a blind needs a second tap; the 2.5 s timeout resets with no side effect', async ({ page }, testInfo) => {
    await openWithSave(page, withTags({ money: 4 }));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    const before = await savedRun(page);
    expect(before).toMatchObject({ money: 4, blindIndex: 0, phase: 'blind-select' });

    await page.getByTestId('skip-blind').click();
    // 待确认态：按钮改为确认文案、出现取消；仍在小盲注，星签未动
    await expect(page.getByTestId('skip-cancel')).toBeVisible();
    await expect(page.getByTestId('skip-blind')).toHaveText('确认跳过');
    await expect(page.getByTestId('blind-name')).toHaveText('小盲注');
    await expect(page.getByTestId('skip-tag-0')).toHaveAttribute('data-status', 'pending');
    expect(await savedRun(page)).toEqual(before);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/t2-skip-pending-${testInfo.project.name}.png` });

    // 2.5 秒内没有再次点击：自动复位，仍然停留
    await expect(page.getByTestId('skip-cancel')).toHaveCount(0, { timeout: 4000 });
    await expect(page.getByTestId('skip-blind')).toHaveText('跳过盲注');
    await expect(page.getByTestId('blind-name')).toHaveText('小盲注');
    expect(await savedRun(page)).toEqual(before);

    // 超时后的第一次点击仍只是进入待确认；第二次确认才跳过
    await confirmTwoStep(page, 'skip-blind', 'skip-cancel');
    await expect(page.getByTestId('blind-name')).toHaveText('大盲注');
    await expect(page.getByTestId('notice')).toContainText('获得 $4');
    expect(await savedRun(page)).toMatchObject({ money: 8, blindIndex: 1 });
  });

  test('cancel and Esc both reset a pending skip without skipping', async ({ page }) => {
    await openWithSave(page, withTags({}));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    const before = await savedRun(page);

    await page.getByTestId('skip-blind').click();
    await page.getByTestId('skip-cancel').click();
    await expect(page.getByTestId('skip-cancel')).toHaveCount(0);
    await expect(page.getByTestId('blind-name')).toHaveText('小盲注');
    expect(await savedRun(page)).toEqual(before);

    await page.getByTestId('skip-blind').click();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('skip-cancel')).toHaveCount(0);
    await expect(page.getByTestId('blind-name')).toHaveText('小盲注');
    expect(await savedRun(page)).toEqual(before);
  });

  test('keyboard: Enter arms the skip confirm, Tab reaches Cancel, Enter on Cancel resets without skipping', async ({ page }) => {
    await openWithSave(page, withTags({ money: 4 }));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    const before = await savedRun(page);
    await page.getByTestId('skip-blind').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('skip-cancel')).toBeVisible();
    // 焦点从「确认跳过」移到组内的「取消」不算失焦：待确认态保持，「取消」键盘可达
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('skip-cancel')).toBeFocused();
    await expect(page.getByTestId('skip-blind')).toHaveText('确认跳过');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('skip-cancel')).toHaveCount(0);
    await expect(page.getByTestId('skip-blind')).toHaveText('跳过盲注');
    await expect(page.getByTestId('blind-name')).toHaveText('小盲注');
    expect(await savedRun(page)).toEqual(before);
    // 焦点真正离开整组（移到别的按钮）才复位
    await page.getByTestId('skip-blind').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('skip-cancel')).toBeVisible();
    await page.getByTestId('blind-start').focus();
    await expect(page.getByTestId('skip-cancel')).toHaveCount(0);
    expect(await savedRun(page)).toEqual(before);
  });

  test('keyboard: Tab from the sell button reaches Cancel and Enter keeps the joker', async ({ page }) => {
    await openWithSave(page, shopState(20, ['stardust', 'gravel']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await page.getByTestId('joker-2').click();
    await page.getByTestId('joker-detail').waitFor();
    await page.getByTestId('joker-sell-2').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('joker-sell-cancel-2')).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('joker-sell-cancel-2')).toBeFocused();
    await expect(page.getByTestId('joker-sell-2')).toContainText('确认出售');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('joker-sell-cancel-2')).toHaveCount(0);
    await expect(page.getByTestId('joker-sell-2')).not.toContainText('确认出售');
    await expect(page.getByTestId('joker-slots')).toHaveText('2 / 5');
    await expect(await moneyOf(page)).toContain('20');
  });

  test('selling a joker needs a second tap; the timeout leaves money and slots alone', async ({ page }, testInfo) => {
    await openWithSave(page, shopState(20, ['stardust', 'gravel']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await page.getByTestId('joker-2').click();
    await page.getByTestId('joker-detail').waitFor();

    await page.getByTestId('joker-sell-2').click();
    await expect(page.getByTestId('joker-sell-cancel-2')).toBeVisible();
    await expect(page.getByTestId('joker-sell-2')).toContainText('确认出售');
    await expect(await moneyOf(page)).toContain('20');
    await expect(page.getByTestId('joker-slots')).toHaveText('2 / 5');
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/t2-joker-sell-pending-${testInfo.project.name}.png` });

    await expect(page.getByTestId('joker-sell-cancel-2')).toHaveCount(0, { timeout: 4000 });
    await expect(await moneyOf(page)).toContain('20');
    await expect(page.getByTestId('joker-slots')).toHaveText('2 / 5');

    await confirmTwoStep(page, 'joker-sell-2', 'joker-sell-cancel-2');
    await expect(await moneyOf(page)).toContain('21');
    await expect(page.getByTestId('joker-slots')).toHaveText('1 / 5');
  });

  test('selling an instrument needs a second tap; cancel keeps it', async ({ page }) => {
    const sale = consumableSellPrice(consumableDef('forge-star').cost);
    await openWithSave(page, withInstruments(shopState(20, []), ['forge-star']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await page.getByTestId('instrument-1').click();
    await page.getByTestId('instrument-detail').waitFor();

    await page.getByTestId('instrument-sell-1').click();
    await expect(page.getByTestId('instrument-sell-cancel-1')).toBeVisible();
    await expect(await moneyOf(page)).toContain('20');
    await page.getByTestId('instrument-sell-cancel-1').click();
    await expect(page.getByTestId('instrument-sell-cancel-1')).toHaveCount(0);
    await expect(page.getByTestId('instrument-slots')).toHaveText('1 / 2');

    await confirmTwoStep(page, 'instrument-sell-1', 'instrument-sell-cancel-1');
    await expect(await moneyOf(page)).toContain(String(20 + sale));
    await expect(page.getByTestId('instrument-slots')).toHaveText('0 / 2');
  });

  test('importing over an active save asks first and shows both progress summaries; cancel changes nothing', async ({ page }, testInfo) => {
    const current = { ...newRun('CURSAVE'), money: 8 };
    const incoming: RunState = { ...shopState(20, []), ante: 2 };
    await openWithSave(page, current);
    await page.getByTestId('title-screen').waitFor();
    const storedBefore = await page.evaluate(() => localStorage.getItem('starpact:save:v3'));

    await page.getByTestId('import-save').click();
    await page.getByTestId('import-code-text').fill(saveCodeOf(incoming));
    await page.getByTestId('do-import').click();
    await expect(page.getByTestId('import-overwrite-confirm')).toBeVisible();
    // 两边的底注 / 阶段 / 星币
    await expect(page.getByTestId('import-current-ante')).toHaveText('1');
    await expect(page.getByTestId('import-current-phase')).toHaveText('小盲注');
    await expect(page.getByTestId('import-current-money')).toHaveText('$8');
    await expect(page.getByTestId('import-incoming-ante')).toHaveText('2');
    await expect(page.getByTestId('import-incoming-phase')).toHaveText('星契商店');
    await expect(page.getByTestId('import-incoming-money')).toHaveText('$20');
    expect(await page.evaluate(() => localStorage.getItem('starpact:save:v3'))).toBe(storedBefore);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/t2-import-overwrite-${testInfo.project.name}.png` });

    // 取消：回到输入态，存档码文本还在，存档未动
    await page.getByTestId('import-overwrite-cancel').click();
    await expect(page.getByTestId('import-overwrite-confirm')).toHaveCount(0);
    await expect(page.getByTestId('import-code-text')).toHaveValue(saveCodeOf(incoming));
    expect(await page.evaluate(() => localStorage.getItem('starpact:save:v3'))).toBe(storedBefore);

    // 确认后才导入并进入其阶段
    await page.getByTestId('do-import').click();
    await page.getByTestId('import-overwrite-confirm-button').click();
    await page.getByTestId('shop-screen').waitFor();
    await expect(page.getByTestId('money')).toContainText('$20');
    expect(JSON.parse(await page.evaluate(() => localStorage.getItem('starpact:save:v3') ?? '{}')).run.ante).toBe(2);
  });

  test('importing with no active save still imports directly', async ({ page }) => {
    await openWithSave(page, { ...newRun('NONE'), money: 8 });
    await page.getByTestId('title-screen').waitFor();
    await page.evaluate(() => localStorage.removeItem('starpact:save:v3'));
    await page.reload();
    await page.getByTestId('title-screen').waitFor();
    await expect(page.getByTestId('continue-run')).toHaveCount(0);
    await page.getByTestId('import-save').click();
    await page.getByTestId('import-code-text').fill(saveCodeOf(shopState(12, ['stardust'])));
    await page.getByTestId('do-import').click();
    await page.getByTestId('shop-screen').waitFor();
    await expect(page.getByTestId('money')).toContainText('$12');
  });
});

test.describe('v05-ux-polish · two-step confirmations (English)', () => {
  test.use({ locale: 'en-US' });
  test('the pending state is announced in English with a 44px confirm and cancel', async ({ page }) => {
    await openWithSave(page, { ...newRun('ENSKIP'), money: 4, skipTags: [{ blindIndex: 0, id: 'glean', status: 'pending' }, { blindIndex: 1, id: 'daybreak', status: 'pending' }] });
    await page.getByTestId('continue-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await page.getByTestId('skip-blind').click();
    await expect(page.getByTestId('skip-blind')).toHaveText('Confirm Skip');
    await expect(page.getByTestId('skip-cancel')).toBeVisible();
    await expect(page.getByTestId('skip-group')).toContainText('Tap again to confirm the skip');
    for (const id of ['skip-blind', 'skip-cancel']) {
      const box = await page.getByTestId(id).boundingBox();
      expect(box, id).not.toBeNull();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }
    await page.getByTestId('skip-cancel').click();
    await expect(page.getByTestId('skip-blind')).toHaveText('Skip Blind');
  });
});
