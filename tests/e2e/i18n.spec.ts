// 多语言 E2E：默认跟随系统语言（en-US → English）、设置里切换即时重绘（含当前已显示的提示）并持久化、不改存档；
// English 下主要界面（标题 / 选盲 / 对局 / 商店 / 开匣 / 结算 / 终局 / 设置与更新面板 / 存档码对话框）在桌面 1280×800 与手机 390×844
// 无横向溢出、文字可读、可点控件 ≥44×44；更新面板与错误码在两种语言下都无混杂。默认 zh-CN 回归由其余 spec 覆盖（Playwright 默认 locale=zh-CN）。
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from './fixtures';
import type { Page } from './fixtures';
import {
  cashoutState,
  expectNoHorizontalOverflow,
  expectReadableText,
  expectTapTargets,
  freshRound,
  muteToggleCovering,
  nearlyVictorious,
  openWithSave,
  openWithSettings,
  readSettings,
  shopState,
  waitForAutoCheck,
  claimCashoutUi,
} from './helpers';
import { buyCasket, newRun } from '../../src/engine/run';
import { SEED } from './helpers';

/** 截图目录（仓库外 QA 目录；未设置时不落盘，断言照跑） */
const SHOTS = process.env.I18N_SHOTS_DIR ?? '';

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, `${test.info().project.name}-${name}.png`), fullPage: true });
}

async function expectEnglishLayout(page: Page, label: string, options: { modal?: boolean } = {}): Promise<void> {
  await expectNoHorizontalOverflow(page, `${label} (en)`);
  await expectTapTargets(page, `${label} (en)`);
  await expectReadableText(page, `${label} (en)`);
  // 弹层打开时静音开关在遮罩之下，不做几何重叠检查
  if (!options.modal) expect(await muteToggleCovering(page), `${label} (en): 静音开关不应压住文字或控件`).toEqual([]);
  // 英文界面里不应残留中文（品牌名与符号除外）
  const cjk = await page.evaluate(() => {
    const out: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const t = (n.textContent || '').trim();
      // 语言选项「简体中文」用该语言自身书写，是唯一允许的中文
      if (t && /[\u4e00-\u9fff]/.test(t) && !n.parentElement?.closest('[data-testid="language-select"]')) out.push(t.slice(0, 20));
    }
    return out;
  });
  expect(cjk, `${label} (en): 英文界面不应有中文残留`).toEqual([]);
}

const NEW_RELEASE = {
  id: 999,
  tag_name: 'v99.0.0',
  name: 'Starpact v99.0.0',
  body: '## New\n\n- English release notes for the test release\n- Second bullet',
  html_url: 'https://github.com/kw12121212/starpact/releases/tag/v99.0.0',
  published_at: '2026-12-26T10:59:35Z',
  draft: false,
  prerelease: false,
};

test.describe('i18n · English (system language en-US)', () => {
  test.use({ locale: 'en-US' });

  test('first launch follows the system language; switching in Settings redraws the current notice at once, persists over reload and leaves other settings untouched', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('title-screen').waitFor();
    expect(await page.evaluate(() => document.documentElement.lang), 'lang').toBe('en');
    expect(await page.title(), 'title').toBe('Starpact');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Starpact');
    await expect(page.getByTestId('new-run')).toHaveText('New Game');
    await expect(page.getByTestId('settings-open')).toHaveText('Settings');
    // 等自动检查写入「上次检查时间」，用来验证切换语言不会覆盖其它设置字段
    await waitForAutoCheck(page);

    // 一条当前已显示的提示（导入失败）——切换语言后必须立即重绘
    await page.getByTestId('import-save').click();
    await page.getByTestId('import-code-text').fill('not-a-save-code');
    await page.getByTestId('do-import').click();
    // v05-ux-polish：无效存档码只在弹窗内提示一次，不再同时弹 Toast
    await expect(page.getByTestId('save-code-dialog').locator('[role="alert"]')).toContainText('This save code is invalid. Check it and try again.');
    await expect(page.getByTestId('notice')).toHaveCount(0);
    await page.getByTestId('modal-close').click();
    await expect(page.getByTestId('save-code-dialog')).toHaveCount(0);
    await expect(page.getByTestId('notice')).toHaveCount(0);

    // 切到简体中文：弹层、提示、标题页按钮、lang 与标题全部立即变为中文
    await page.getByTestId('settings-open').click();
    await page.getByTestId('settings-dialog').waitFor();
    await expect(page.locator('[data-testid="settings-dialog"] h2')).toHaveText('Settings & Updates');
    expect(await page.getByTestId('language-select').getAttribute('data-following-system'), '跟随系统').toBe('true');
    await page.getByTestId('language-select').selectOption('zh-CN');
    await expect(page.locator('[data-testid="settings-dialog"] h2')).toHaveText('设置与更新');
    await expect(page.getByTestId('notice')).toHaveCount(0);
    await page.getByTestId('settings-close').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('星契牌局');
    await expect(page.getByTestId('new-run')).toHaveText('新游戏');
    expect(await page.evaluate(() => document.documentElement.lang)).toBe('zh-CN');
    expect(await page.title()).toBe('星契牌局 Starpact');
    expect(await page.getByTestId('language-select').count(), '关闭设置后不应残留语言选择').toBe(0);
    // v05-ux-polish：无效存档码只在弹窗内提示（按当前语言），不再同时弹 Toast
    await page.getByTestId('import-save').click();
    await page.getByTestId('import-code-text').fill('not-a-save-code');
    await page.getByTestId('do-import').click();
    await expect(page.getByTestId('save-code-dialog').locator('[role="alert"]')).toContainText('存档码无效');
    await expect(page.getByTestId('notice')).toHaveCount(0);
    await page.getByTestId('modal-close').click();
    await expect(page.getByTestId('save-code-dialog')).toHaveCount(0);

    // 持久化：只写 locale，保留其它设置字段；刷新后仍是中文；没有写任何存档
    const settings = await readSettings(page);
    expect(settings.locale).toBe('zh-CN');
    expect(typeof settings.lastUpdateCheckAt, '其它设置字段保留').toBe('number');
    expect(await page.evaluate(() => localStorage.getItem('starpact:save:v3'))).toBeNull();
    await page.reload();
    await page.getByTestId('title-screen').waitFor();
    await expect(page.getByTestId('new-run')).toHaveText('新游戏');
    expect(await page.evaluate(() => document.documentElement.lang)).toBe('zh-CN');

    // 切回 English：同样立即生效并保存
    await page.getByTestId('settings-open').click();
    await page.getByTestId('language-select').selectOption('en');
    await expect(page.getByTestId('update-check')).toHaveText('Check for updates');
    await page.getByTestId('settings-close').click();
    await expect(page.getByTestId('new-run')).toHaveText('New Game');
    expect((await readSettings(page)).locale).toBe('en');
  });

  test('switching the language while a run is in progress never touches the save or the run state', async ({ page }) => {
    await openWithSave(page, freshRound());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    const saveBefore = await page.evaluate(() => localStorage.getItem('starpact:save:v3'));
    const stateBefore = await page.evaluate(() => ({
      score: document.querySelector('[data-testid="score-total"]')?.textContent,
      hand: Array.from(document.querySelectorAll('[data-testid^="card-"]')).map((e) => e.getAttribute('data-face')),
    }));
    // 对局页没有设置入口：刷新回到标题页（存档保留），切换语言，再继续
    await page.reload();
    await page.getByTestId('title-screen').waitFor();
    // v05-ux-polish：继续按钮带进度副行（底注 · 阶段 · 星币）
    await expect(page.getByTestId('continue-run')).toContainText('Continue');
    await page.getByTestId('settings-open').click();
    await page.getByTestId('language-select').selectOption('zh-CN');
    await page.getByTestId('settings-close').click();
    await expect(page.getByTestId('continue-run')).toContainText('继续');
    expect(await page.evaluate(() => localStorage.getItem('starpact:save:v3'))).toBe(saveBefore);
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    const stateAfter = await page.evaluate(() => ({
      score: document.querySelector('[data-testid="score-total"]')?.textContent,
      hand: Array.from(document.querySelectorAll('[data-testid^="card-"]')).map((e) => e.getAttribute('data-face')),
    }));
    expect(stateAfter).toEqual(stateBefore);
    await expect(page.getByTestId('play-hand')).toHaveText('出牌');
  });

  test('English screens: no horizontal overflow, readable text, tap targets ≥44×44 (title, blind select, round, shop, casket, cash out, run end, settings, save code)', async ({ page }) => {
    const settings = { locale: 'en', autoUpdateCheck: false, muted: true };

    // 标题页 + 设置面板 + 存档码对话框
    await openWithSettings(page, settings);
    await page.getByTestId('title-screen').waitFor();
    await shot(page, '01-title');
    await expectEnglishLayout(page, 'title');
    await page.getByTestId('settings-open').click();
    await page.getByTestId('settings-dialog').waitFor();
    await shot(page, '02-settings');
    await expectEnglishLayout(page, 'settings dialog', { modal: true });
    await page.getByTestId('settings-close').click();
    await openWithSave(page, freshRound());
    await page.getByTestId('export-save').click();
    await page.getByTestId('save-code-dialog').waitFor();
    await shot(page, '03-save-code');
    await expectEnglishLayout(page, 'save code dialog', { modal: true });
    await page.getByTestId('modal-close').click();

    // 选盲
    await openWithSave(page, { ...newRun(SEED), jokers: [{ uid: 1, id: 'stardust', disabled: false, faceDown: false }], instruments: [{ uid: 1, id: 'forge-star' }], instrumentCounter: 1, uidCounter: 1 });
    await page.getByTestId('continue-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await shot(page, '04-blind-select');
    await expectEnglishLayout(page, 'blind select');
    await page.getByTestId('joker-1').click();
    await page.getByTestId('joker-detail').waitFor();
    await shot(page, '05-sigil-detail');
    await expectEnglishLayout(page, 'sigil detail', { modal: true });
    await page.getByTestId('modal-close').click();

    // 对局（出一张牌后出现贡献明细）
    await openWithSave(page, freshRound());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await page.locator('[data-face="5-clubs"]').click();
    await page.locator('[data-face="5-diamonds"]').click();
    await page.getByTestId('play-hand').click();
    await page.waitForFunction(() => (document.querySelector('[data-testid="last-score"]')?.textContent ?? '').trim().length > 0);
    await shot(page, '06-round');
    await expectEnglishLayout(page, 'round');
    await page.getByTestId('hand-levels-open').click();
    await page.getByTestId('hand-levels').waitFor();
    await shot(page, '07-hand-levels');
    await expectEnglishLayout(page, 'hand levels', { modal: true });
    await page.getByTestId('modal-close').click();

    // 商店
    await openWithSave(page, shopState(20, ['stardust', 'gravel']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await shot(page, '08-shop');
    await expectEnglishLayout(page, 'shop');

    // 开匣
    const opened = buyCasket(shopState(20), 0);
    expect(opened.ok).toBe(true);
    await openWithSave(page, opened.ok ? opened.state : shopState());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('pack-screen').waitFor();
    await shot(page, '09-casket');
    await expectEnglishLayout(page, 'casket');

    // 结算
    await openWithSave(page, cashoutState(['stardust', 'coffer']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('cashout-screen').waitFor();
    await shot(page, '10-cashout');
    await expectEnglishLayout(page, 'cash out');

    // 终局（底注 8 击败星蚀后直接结算 → 胜利）
    await openWithSave(page, nearlyVictorious());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await page.locator('[data-face="5-clubs"]').click();
    await page.locator('[data-face="5-diamonds"]').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('outcome-continue').click(); // v06：停留不再自动进入，显式点「继续」
    await page.getByTestId('cashout-screen').waitFor();
    await shot(page, '10b-final-cashout');
    await expectEnglishLayout(page, 'final cash out');
    await claimCashoutUi(page);
    await page.getByTestId('run-end').waitFor();
    await expect(page.getByTestId('run-end')).toHaveAttribute('data-outcome', 'victory');
    await shot(page, '11-run-end');
    await expectEnglishLayout(page, 'run end');
  });
});

test.describe('i18n · update panel', () => {
  test.use({ locale: 'en-US' });

  test('English: new version banner, release notes, web actions and a network error; switching to Chinese redraws the same error', async ({ page, githubApi }) => {
    githubApi.respondWith({ body: NEW_RELEASE });
    await openWithSettings(page, { locale: 'en', autoUpdateCheck: true });
    await page.getByTestId('title-screen').waitFor();
    await waitForAutoCheck(page);
    await page.getByTestId('update-banner').waitFor();
    await expect(page.getByTestId('update-banner')).toHaveText('New version 99.0.0 · View');
    await page.getByTestId('update-banner').click();
    await page.getByTestId('settings-dialog').waitFor();
    await expect(page.getByTestId('update-available')).toContainText('New version 99.0.0 available');
    await expect(page.getByTestId('update-notes')).toContainText('English release notes');
    await expect(page.getByTestId('update-open-page')).toHaveText('Open release page');
    await expect(page.getByTestId('update-reload')).toHaveText('Reload page');
    await expect(page.getByTestId('update-last-checked')).toContainText('Last checked:');
    await shot(page, '12-update-available');
    await expectEnglishLayout(page, 'update available', { modal: true });
    await page.getByTestId('settings-close').click();

    // 断网：自动检查静默，手动检查显示英文原因
    githubApi.fail();
    await openWithSettings(page, { locale: 'en', autoUpdateCheck: false });
    await page.getByTestId('title-screen').waitFor();
    await page.getByTestId('settings-open').click();
    await page.getByTestId('update-check').click();
    await expect(page.getByTestId('update-status')).toHaveText('Network connection failed. Check your connection and try again.');
    // 同一条已显示的错误在切到中文后立即重绘
    await page.getByTestId('language-select').selectOption('zh-CN');
    await expect(page.getByTestId('update-status')).toHaveText('网络连接失败，请检查网络后重试。');
    await page.getByTestId('language-select').selectOption('en');
    await expect(page.getByTestId('update-status')).toHaveText('Network connection failed. Check your connection and try again.');
    await shot(page, '13-update-error');
    await expectEnglishLayout(page, 'update error', { modal: true });
  });
});

test.describe('i18n · 简体中文 (system language zh-CN)', () => {
  test.use({ locale: 'zh-CN' });

  test('zh system language shows the Chinese UI with lang=zh-CN', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('title-screen').waitFor();
    expect(await page.evaluate(() => document.documentElement.lang)).toBe('zh-CN');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('星契牌局');
    await expect(page.getByTestId('new-run')).toHaveText('新游戏');
  });

  test('简体中文设置面板：「语言」标签单行显示，下拉框可操作且整行不溢出（回归：曾被 width:100% 的下拉框压成竖排两行）', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('title-screen').waitFor();
    await page.getByTestId('settings-open').click();
    await page.getByTestId('settings-dialog').waitFor();
    const label = page.locator('label[for="language-select"]');
    await expect(label).toHaveText('语言');
    const lines = await label.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return Array.from(range.getClientRects()).filter((r) => r.width > 0 && r.height > 0).length;
    });
    expect(lines, '「语言」应只有一行').toBe(1);
    const box = await label.boundingBox();
    expect(box, '标签应有尺寸').not.toBeNull();
    expect(box!.width, '标签应是横排（宽 ≥ 高）').toBeGreaterThanOrEqual(box!.height);
    // 下拉框按内容宽度、不把标签挤扁；整行在视口内
    const select = await page.getByTestId('language-select').boundingBox();
    expect(select!.width).toBeGreaterThanOrEqual(160);
    expect(select!.x + select!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    await expectNoHorizontalOverflow(page, 'settings dialog (zh)');
    await expectTapTargets(page, 'settings dialog (zh)');
    // 下拉框可操作：切到 English 立即重绘，再切回
    await page.getByTestId('language-select').selectOption('en');
    await expect(page.locator('[data-testid="settings-dialog"] h2')).toHaveText('Settings & Updates');
    await expect(page.locator('label[for="language-select"]')).toHaveText('Language');
    await page.getByTestId('language-select').selectOption('zh-CN');
    await expect(page.locator('[data-testid="settings-dialog"] h2')).toHaveText('设置与更新');
  });
});
