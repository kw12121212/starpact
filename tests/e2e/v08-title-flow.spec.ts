// [req:player-experience#v07-run-options-ui]
// v0.8-player-experience-and-mobile-layout · 任务 3：V8-14 标题页牌组 / 难度选择流程（老板拍板方案 B，MODIFIED v07-run-options-ui）。
// 标题页不再直接显示选项区；「新游戏」先开面板（默认基础 + 标准）；确认开局；有存档先走既有覆盖确认（取消留面板）；取消不改存档；
// 自定义种子留在标题页并带入；首局引导只在确认开局后触发；终局页重开直接开局。390 / 360 / 1280、zh / en。
import { expect, test, type Page } from '@playwright/test';
import { cardEl, freshRound, nearlyDefeated, openWithSave, readSettings, withHand } from './helpers';
import { HAND } from './helpers';

const saved = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('starpact:save:v3') ?? 'null')?.run ?? null) as Record<string, unknown> | null);

async function expectOptionsOk(page: Page, label: string): Promise<void> {
  const decks = page.locator('[data-testid^="run-option-deck-"]');
  const stakes = page.locator('[data-testid^="run-option-stake-"]');
  expect(await decks.count(), `${label}: 4 个牌组`).toBe(4);
  expect(await stakes.count(), `${label}: 3 档难度`).toBe(3);
  const vw = page.viewportSize()!.width;
  for (const b of await page.locator('[data-testid^="run-option-"]').all()) {
    const box = (await b.boundingBox())!;
    expect(Math.min(box.width, box.height), `${label}: ${await b.getAttribute('data-testid')} ≥44`).toBeGreaterThanOrEqual(44);
    expect(box.x + box.width, `${label}: 不出屏`).toBeLessThanOrEqual(vw + 0.5);
    const clipped = await b.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
    expect(clipped, `${label}: ${await b.getAttribute('data-testid')} 文字不截断`).toBe(false);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${label}: 无横向溢出`).toBe(true);
  await expect(page.getByTestId('run-options-confirm'), `${label}: 确认可达`).toBeInViewport();
  await expect(page.getByTestId('run-options-cancel'), `${label}: 取消可达`).toBeInViewport();
}

test.describe('v0.8 · 标题页新游戏流程（V8-14 方案 B）', () => {
  test('无存档：标题页不显示选项区；「新游戏」打开面板——4 牌组 × 3 难度、默认基础 + 标准、≥44、不出屏、键盘可达', async ({ page }, testInfo) => {
    for (const width of testInfo.project.name === 'desktop' ? [1280] : [390, 360]) {
      await page.setViewportSize({ width, height: testInfo.project.name === 'desktop' ? 800 : 844 });
      await page.goto('/');
      await page.getByTestId('title-screen').waitFor();
      await expect(page.getByTestId('run-options'), '标题页不直接显示选项区').toHaveCount(0);
      await expect(page.getByTestId('continue-run')).toHaveCount(0);
      for (const id of ['new-run', 'seed-toggle', 'export-save', 'import-save', 'help-open', 'settings-open']) await expect(page.getByTestId(id), id).toBeVisible();
      await page.getByTestId('new-run').click();
      await page.getByTestId('run-options-dialog').waitFor();
      await expect(page.getByTestId('run-option-deck-base')).toHaveAttribute('data-selected', 'true');
      await expect(page.getByTestId('run-option-stake-standard')).toHaveAttribute('data-selected', 'true');
      await expectOptionsOk(page, `${width}`);
      // 键盘：Tab 能走到选项与确认 / 取消
      const focused: string[] = [];
      for (let i = 0; i < 16; i++) {
        await page.keyboard.press('Tab');
        focused.push((await page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? '')) ?? '');
      }
      expect(focused.some((f) => f.startsWith('run-option-deck-')), '选项可键盘聚焦').toBe(true);
      expect(focused).toContain('run-options-confirm');
      expect(focused).toContain('run-options-cancel');
      // 取消：不开局、无存档
      await page.getByTestId('run-options-cancel').click();
      await expect(page.getByTestId('run-options-dialog')).toHaveCount(0);
      await expect(page.getByTestId('title-screen')).toBeVisible();
      expect(await saved(page), '取消不开局、不写存档').toBeNull();
    }
  });

  test('选启程 + 长夜确认开局：存档与对局按所选生效（起始星币 $8），首次玩家引导在开局后才出现', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('title-screen').waitFor();
    await page.getByTestId('new-run').click();
    await page.getByTestId('run-options-dialog').waitFor();
    await expect(page.getByTestId('onboarding'), '打开面板不触发引导').toHaveCount(0);
    await page.getByTestId('run-option-deck-headstart').click();
    await page.getByTestId('run-option-stake-long-night').click();
    await expect(page.getByTestId('run-option-deck-headstart')).toHaveAttribute('data-selected', 'true');
    await page.getByTestId('run-options-confirm').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await expect(page.getByTestId('onboarding'), '确认开局才触发首局引导').toBeVisible();
    const run = await saved(page);
    expect(run).toMatchObject({ deckId: 'headstart', stakeId: 'long-night' });
    expect(run!.money, '启程 +$4：起始 $8').toBe(8);
  });

  test('有存档：面板取消不改存档、「继续」仍可用；确认开始先弹覆盖确认，覆盖取消留在面板（选择保留），再取消回标题', async ({ page }) => {
    await openWithSave(page, withHand(freshRound(), HAND));
    await page.getByTestId('title-screen').waitFor();
    const before = JSON.stringify(await saved(page));
    await page.getByTestId('new-run').click();
    await page.getByTestId('run-options-dialog').waitFor();
    await page.getByTestId('run-option-deck-loop').click();
    await page.getByTestId('run-options-cancel').click();
    await expect(page.getByTestId('run-options-dialog')).toHaveCount(0);
    expect(JSON.stringify(await saved(page)), '面板取消不改存档').toBe(before);
    await page.getByTestId('new-run').click();
    await page.getByTestId('run-options-dialog').waitFor();
    await expect(page.getByTestId('run-option-deck-loop'), '上次的选择保留').toHaveAttribute('data-selected', 'true');
    await page.getByTestId('run-options-confirm').click();
    await page.getByTestId('overwrite-confirm').waitFor();
    await expect(page.getByTestId('run-options-dialog'), '覆盖确认期间只显示一个弹层').toHaveCount(0);
    expect(JSON.stringify(await saved(page)), '覆盖确认出现时存档未变').toBe(before);
    await page.getByTestId('cancel-new-game').click();
    await page.getByTestId('run-options-dialog').waitFor();
    await expect(page.getByTestId('run-option-deck-loop'), '覆盖取消后回到面板、选择保留').toHaveAttribute('data-selected', 'true');
    expect(JSON.stringify(await saved(page)), '覆盖取消不改存档').toBe(before);
    await page.getByTestId('run-options-cancel').click();
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
  });

  test('有存档：覆盖确认后以所选开局并覆盖存档；自定义种子留在标题页并带入开局', async ({ page }) => {
    await openWithSave(page, withHand(freshRound(), HAND));
    await page.getByTestId('title-screen').waitFor();
    await page.getByTestId('seed-toggle').click();
    await page.getByTestId('seed-input').fill('V14SEED');
    await page.getByTestId('new-run').click();
    await page.getByTestId('run-options-dialog').waitFor();
    await expect(page.getByTestId('run-option-deck-base'), '面板不改选择之外的状态').toHaveAttribute('data-selected', 'true');
    await page.getByTestId('run-option-deck-margin').click();
    await page.getByTestId('run-options-confirm').click();
    await expect(page.getByTestId('overwrite-confirm')).toContainText('V14SEED');
    await page.getByTestId('confirm-new-game').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await expect(page.getByTestId('onboarding'), '有存档（老玩家）不弹引导').toHaveCount(0);
    expect(await saved(page)).toMatchObject({ seed: 'V14SEED', deckId: 'margin', stakeId: 'standard' });
  });

  test('终局页「再来一局」直接开局，不弹标题页选择面板', async ({ page }) => {
    await openWithSave(page, nearlyDefeated());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await cardEl(page, '2-clubs').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('outcome-continue').click();
    await page.getByTestId('run-end').waitFor();
    await page.getByTestId('play-again').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await expect(page.getByTestId('run-options-dialog')).toHaveCount(0);
    expect(await saved(page), '按当前牌组 / 难度直接开局').toMatchObject({ deckId: 'base', stakeId: 'standard' });
    expect((await readSettings(page)).onboardingSeen, '不改引导状态').toBeUndefined();
  });
});

test.describe('v0.8 · 标题页新游戏流程（English）', () => {
  test.use({ locale: 'en-US' });

  test('panel in English at 360 / 390 / 1280: names and descriptions shown, nothing clipped, defaults Base / Standard', async ({ page }, testInfo) => {
    for (const width of testInfo.project.name === 'desktop' ? [1280] : [390, 360]) {
      await page.setViewportSize({ width, height: testInfo.project.name === 'desktop' ? 800 : 844 });
      await page.goto('/');
      await page.getByTestId('title-screen').waitFor();
      await page.getByTestId('new-run').click();
      await page.getByTestId('run-options-dialog').waitFor();
      await expectOptionsOk(page, `en ${width}`);
      // 名字里的软连字符（softHyphens）只用于断行，比较时去掉
      const names = (await page.locator('[data-testid^="run-option-"] .option-name').allInnerTexts()).map((n) => n.replace(/\u00ad/g, ''));
      expect(names, '英文物组 / 难度名来自字典').toEqual(expect.arrayContaining(['Headstart', 'Long Night']));
      await expect(page.getByTestId('run-options-confirm')).toHaveText('Start New'); // v0.9 按钮文字规范定稿（v09-button-text-layout）
    }
  });
});
