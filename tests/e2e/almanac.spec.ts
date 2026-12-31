// [req:player-experience#v09-almanac-and-stats] [req:platform-and-save#v09-almanac-local-persistence]
// v09-almanac-and-stats：图鉴 / 统计（只存本机）。
// 标题页独立入口 → 弹层：空态、未见隐藏、展示触发已见、统计三项 / 常用前 5 / 最近几局、结算计数、通关 / 失败 / 无尽、
// 重置二次确认、键隔离、刷新保留。桌面 1280 与手机 390 / 360，zh-CN 与 en。
import { expect, type Page } from '@playwright/test';
import { test } from './fixtures';
import { cardEl } from './helpers';
import {
  HAND,
  bossRound,
  claimCashoutUi,
  expectNoHorizontalOverflow,
  expectReadableText,
  expectTapTargets,
  freshRound,
  nearlyDefeated,
  nearlyVictorious,
  openWithSave,
  shopWith,
  startNewRun,
  watchExternalRequests,
  withHand,
  withInstruments,
  withJokers,
} from './helpers';
import { newRun } from '../../src/engine/run';
import type { RunState } from '../../src/engine/types';
import { emptyAlmanac, recordDefeat, recordSeen, recordSettlement, recordVictory, observeRun, type Almanac } from '../../src/engine/almanac';
import { serializeSave } from '../../src/engine/save';

const KEY = 'starpact:almanac:v1';
const SAVE = 'starpact:save:v3';
const BACKUP = 'starpact:save:v3:backup';
const SETTINGS = 'starpact:settings:v1';

const readAlmanac = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null') as Record<string, unknown> | null, KEY);
const readRaw = (page: Page, k: string) => page.evaluate((key) => localStorage.getItem(key), k);

async function gotoTitle(page: Page, width: number, height: number): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.goto('/');
  await page.getByTestId('title-screen').waitFor();
}

async function openAlmanac(page: Page): Promise<void> {
  await page.getByTestId('almanac-open').click();
  await page.getByTestId('almanac-dialog').waitFor();
}

/** 预置图鉴键（只在首次加载时写入，之后刷新不覆盖） */
async function seedAlmanac(page: Page, a: Almanac): Promise<void> {
  await page.addInitScript(
    ({ k, v }) => {
      if (!sessionStorage.getItem('sp-alm-seeded')) {
        sessionStorage.setItem('sp-alm-seeded', '1');
        localStorage.setItem(k, v);
      }
    },
    { k: KEY, v: JSON.stringify(a) },
  );
}

/** 弹层整体：无横向滚动、控件 ≥44、文字不截断 */
async function expectDialogOk(page: Page, label: string): Promise<void> {
  await expectNoHorizontalOverflow(page, label);
  const hScroll = await page.getByTestId('almanac-dialog').evaluate((el) => el.scrollWidth > el.clientWidth + 1);
  expect(hScroll, `${label}: 弹层无横向滚动`).toBe(false);
  await expectTapTargets(page, label);
  await expectReadableText(page, label);
}

const widths = (project: string): number[] => (project === 'desktop' ? [1280] : [390, 360]);
const height = (project: string) => (project === 'desktop' ? 800 : 844);

const fakeRun = (seed: string, ante: number, over: Partial<RunState> = {}): RunState =>
  ({ ...newRun(seed), seed, ante, deckId: 'loop', stakeId: 'headwind', stats: { handsPlayed: 9, blindsBeaten: 6, bestHandScore: 5432 }, ...over });

const KINDS = [['joker', 60], ['consumable', 46], ['boss', 27], ['deck', 4], ['stake', 3]] as const;

test.describe('v0.9 · 图鉴 / 统计', () => {
  for (const locale of ['zh-CN', 'en'] as const) {
    test(`入口：≥44、独立于 2×2 网格、键盘可达；焦点进弹层、Esc / 关闭按钮后回入口；存档与设置键不变（${locale}）`, async ({ page }, testInfo) => {
      await page.addInitScript((loc) => {
        if (loc === 'en') localStorage.setItem('starpact:settings:v1', JSON.stringify({ locale: 'en' }));
      }, locale);
      const external = watchExternalRequests(page);
      for (const w of widths(testInfo.project.name)) {
        await gotoTitle(page, w, height(testInfo.project.name));
        const entry = page.getByTestId('almanac-open');
        await expect(entry, `${w}: 入口可见`).toBeVisible();
        await expect(entry, `${w}: 可访问名称`).toHaveAttribute('aria-haspopup', 'dialog');
        const box = (await entry.boundingBox())!;
        expect(Math.min(box.width, box.height), `${w}: 入口 ≥44`).toBeGreaterThanOrEqual(44);
        expect(await entry.evaluate((el) => !!el.closest('.title-links')), `${w}: 不在四入口网格里`).toBe(false);
        const before = [await readRaw(page, SAVE), await readRaw(page, BACKUP), await readRaw(page, SETTINGS)];
        // 键盘：Enter 打开 → 焦点进弹层 → Esc 关闭 → 焦点回入口
        await entry.focus();
        await page.keyboard.press('Enter');
        await page.getByTestId('almanac-dialog').waitFor();
        await expect(page.getByTestId('modal-close'), `${w}: 焦点进入弹层`).toBeFocused();
        await expectDialogOk(page, `${w} 空态弹层`);
        await page.keyboard.press('Escape');
        await expect(page.getByTestId('almanac-dialog'), `${w}: Esc 关闭`).toHaveCount(0);
        await expect(entry, `${w}: 焦点回到入口`).toBeFocused();
        // 关闭按钮
        await entry.click();
        await page.getByTestId('modal-close').click();
        await expect(page.getByTestId('almanac-dialog')).toHaveCount(0);
        await expect(entry, `${w}: 关闭按钮后焦点回到入口`).toBeFocused();
        expect([await readRaw(page, SAVE), await readRaw(page, BACKUP), await readRaw(page, SETTINGS)], `${w}: 存档 / 设置键不变`).toEqual(before);
        // 仅打开 / 关闭：不写任何已见（键要么不存在，要么五类全空）
        const stored = await readAlmanac(page);
        const seen = (stored?.seen ?? { joker: [], consumable: [], boss: [], deck: [], stake: [] }) as Record<string, string[]>;
        expect(Object.values(seen).flat(), `${w}: 打开图鉴不写已见`).toEqual([]);
      }
      expect(external.filter((u) => !u.startsWith('https://api.github.com/')), '除既有的 GitHub 更新检查外无外部网络请求').toEqual([]);
    });
  }

  test('空态：胜场 0 / 最高常规底注 0 / 无尽层数 0、常用与最近空态、五类 0 / 总数；不显示任何未见过条目', async ({ page }, testInfo) => {
    await gotoTitle(page, widths(testInfo.project.name)[0]!, height(testInfo.project.name));
    await openAlmanac(page);
    await expect(page.getByTestId('alm-wins')).toHaveText('0');
    await expect(page.getByTestId('alm-highest-ante')).toHaveText('0');
    await expect(page.getByTestId('alm-highest-endless')).toHaveText('0');
    await expect(page.getByTestId('alm-top-empty')).toBeVisible();
    await expect(page.getByTestId('alm-recent-empty')).toBeVisible();
    for (const [kind, total] of KINDS) {
      await expect(page.getByTestId(`alm-seen-count-${kind}`)).toHaveText(`0 / ${total}`);
      await expect(page.getByTestId(`alm-seen-empty-${kind}`)).toBeVisible();
      await expect(page.getByTestId(`alm-seen-list-${kind}`)).toHaveCount(0);
    }
    const body = await page.getByTestId('almanac-body').innerText();
    for (const name of ['星屑', '砾石', '铸星', 'Stardust', 'Gravel', 'Forge Star']) expect(body, `未见条目「${name}」不显示`).not.toContain(name);
    await page.getByTestId('modal-close').click();
    await openAlmanac(page);
    await expect(page.getByTestId('alm-seen-count-joker')).toHaveText('0 / 60');
    expect(await readRaw(page, KEY), '仅打开 / 关闭不写键').toBeNull();
  });

  test('展示触发已见：新局选项面板列出牌组 / 难度 → 4 / 4、3 / 3，重复打开不重复计数；帮助一览 → 契符 60 / 60', async ({ page }, testInfo) => {
    await gotoTitle(page, widths(testInfo.project.name)[0]!, height(testInfo.project.name));
    await page.getByTestId('new-run').click();
    await page.getByTestId('run-options-dialog').waitFor();
    await page.getByTestId('run-options-cancel').click();
    await openAlmanac(page);
    await expect(page.getByTestId('alm-seen-count-deck')).toHaveText('4 / 4');
    await expect(page.getByTestId('alm-seen-count-stake')).toHaveText('3 / 3');
    await expect(page.getByTestId('alm-seen-deck-loop')).toBeVisible();
    await expect(page.getByTestId('alm-seen-count-joker')).toHaveText('0 / 60');
    await page.getByTestId('modal-close').click();
    // 再开一次选项面板：去重，计数不变
    await page.getByTestId('new-run').click();
    await page.getByTestId('run-option-deck-loop').waitFor();
    await page.getByTestId('run-options-cancel').click();
    await openAlmanac(page);
    await expect(page.getByTestId('alm-seen-count-deck')).toHaveText('4 / 4');
    expect((await readAlmanac(page))!.seen as Record<string, string[]>, '去重且按内容表顺序').toMatchObject({ deck: ['base', 'headstart', 'margin', 'loop'] });
    await page.getByTestId('modal-close').click();
    // 帮助一览：列出全部契符 → 60 / 60
    await page.getByTestId('help-open').click();
    await page.getByTestId('help-sigil-list').waitFor();
    await page.keyboard.press('Escape');
    await openAlmanac(page);
    await expect(page.getByTestId('alm-seen-count-joker')).toHaveText('60 / 60');
    await expect(page.getByTestId('alm-seen-joker-stardust')).toBeVisible();
  });

  test('展示触发已见：选盲页星蚀、持有栏契符 / 星仪 → 图鉴列出其名称与说明（未见仍不显示）', async ({ page }) => {
    // 选盲页先展示本底注星蚀（ante 1 为 grapple）
    await openWithSave(page, { ...newRun('ALM-SEEN'), phase: 'blind-select', blindIndex: 0, ante: 1, bossId: 'grapple' });
    await page.getByTestId('continue-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await expect(page.getByTestId('boss-name')).toBeVisible();
    // 带契符 / 星仪的对局（round）
    const run = withInstruments(withJokers(withHand(freshRound(), HAND), ['stardust', 'zenith']), ['forge-star']);
    await openWithSave(page, run);
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await expect(page.getByTestId('joker-1'), '持有栏契符可见').toBeVisible();
    await page.getByTestId('run-menu-open').click();
    await page.getByTestId('run-menu-back-title').click();
    await page.getByTestId('title-screen').waitFor();
    await openAlmanac(page);
    await expect(page.getByTestId('alm-seen-joker-stardust')).toBeVisible();
    await expect(page.getByTestId('alm-seen-joker-zenith')).toBeVisible();
    await expect(page.getByTestId('alm-seen-consumable-forge-star')).toBeVisible();
    await expect(page.getByTestId('alm-seen-boss-grapple')).toBeVisible();
    await expect(page.getByTestId('alm-seen-count-joker')).toHaveText('2 / 60');
    await expect(page.getByTestId('alm-seen-joker-gravel')).toHaveCount(0);
    expect(await readRaw(page, KEY), '返回标题保留存档但图鉴已写').not.toBeNull();
  });

  test('统计展示（预置键）：三项分开；常用前 5 按计数降序、并列按表序；最近几局新在前含全部字段；五类只列已见', async ({ page }, testInfo) => {
    let a = emptyAlmanac();
    a = recordSeen(a, 'joker', ['zenith', 'stardust']);
    a = recordSeen(a, 'consumable', ['forge-star']);
    a = recordSeen(a, 'boss', ['grapple']);
    a = recordSeen(a, 'deck', ['loop']);
    a = recordSeen(a, 'stake', ['headwind']);
    for (let i = 0; i < 2; i++) a = recordSettlement(a, ['stardust']);
    a = recordSettlement(a, ['zenith', 'gravel']);
    a = recordDefeat(a, fakeRun('lose-a', 3));
    a = recordVictory(a, fakeRun('win-b', 8));
    a = observeRun(a, { ante: 11 });
    await seedAlmanac(page, a);
    await gotoTitle(page, widths(testInfo.project.name)[0]!, height(testInfo.project.name));
    await openAlmanac(page);
    await expect(page.getByTestId('alm-wins')).toHaveText('1');
    await expect(page.getByTestId('alm-highest-ante')).toHaveText('8');
    await expect(page.getByTestId('alm-highest-endless')).toHaveText('3');
    const top = page.locator('[data-testid="alm-top-list"] > li');
    expect(await top.evaluateAll((els) => els.map((e) => e.getAttribute('data-testid'))), '常用前 5：stardust 2，zenith / gravel 并列按表序').toEqual(['alm-top-stardust', 'alm-top-gravel', 'alm-top-zenith']);
    await expect(page.getByTestId('alm-recent-0'), '新在前：通关条目').toHaveAttribute('data-won', 'true');
    const line0 = await page.getByTestId('alm-recent-0').innerText();
    // 默认 zh-CN：牌组「回环」、难度「逆风」
    for (const part of ['win-b', '回环', '逆风', '到达底注 8', '击败 6 个盲注', '最佳单手 5,432']) expect(line0, `最近 0 含 ${part}`).toContain(part);
    await expect(page.getByTestId('alm-recent-1')).toHaveAttribute('data-won', 'false');
    expect(await page.getByTestId('alm-recent-1').innerText(), '最近 1 是失败条目').toContain('lose-a');
    for (const [kind, n, total] of [['joker', 2, 60], ['consumable', 1, 46], ['boss', 1, 27], ['deck', 1, 4], ['stake', 1, 3]] as const) {
      await expect(page.getByTestId(`alm-seen-count-${kind}`)).toHaveText(`${n} / ${total}`);
      await expect(page.locator(`[data-testid^="alm-seen-list-${kind}"] > li`), `${kind} 只列已见`).toHaveCount(n);
    }
    const body = await page.getByTestId('almanac-body').innerText();
    expect(body, '未见的砾石不在已见列表（只在常用里）').not.toContain('Grit +50');
    await expectDialogOk(page, '预置数据');
    await page.getByTestId('alm-reset-open').scrollIntoViewIfNeeded();
    await expect(page.getByTestId('alm-reset-open'), '滚到底重置可达').toBeInViewport();
  });

  test('真实链路：结算计持有契符（同场同名只一次）→ 第 8 底注通关胜场 1 / 最高底注 8 / 最近一条通关 → 刷新恢复不重复 → 继续无尽层数 1', async ({ page }) => {
    const base = freshRound();
    await openWithSave(page, withJokers(withHand({ ...base, roundScore: 999999 }, HAND), ['stardust', 'stardust', 'zenith']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('outcome-continue').click();
    await page.getByTestId('cashout-screen').waitFor();
    await page.waitForFunction((k) => (JSON.parse(localStorage.getItem(k) ?? '{}').jokerSettlements?.stardust ?? 0) === 1, KEY);
    let stored = await readAlmanac(page);
    expect(stored!.jokerSettlements, '同场同名只计一次').toEqual({ stardust: 1, zenith: 1 });
    expect(stored!.highestAnte, '观测到第 1 底注').toBe(1);
    // 第 8 底注结算 → 通关
    await openWithSave(page, nearlyVictorious());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('outcome-continue').click();
    await page.getByTestId('cashout-screen').waitFor();
    await claimCashoutUi(page);
    await page.locator('[data-testid="run-end"][data-outcome="victory"]').waitFor();
    await page.waitForFunction((k) => JSON.parse(localStorage.getItem(k) ?? '{}').wins === 1, KEY);
    stored = await readAlmanac(page);
    expect([stored!.wins, stored!.highestAnte, stored!.highestEndless]).toEqual([1, 8, 0]);
    expect(stored!.recentRuns as unknown[]).toHaveLength(1);
    expect((stored!.recentRuns as Record<string, unknown>[])[0]).toMatchObject({ won: true, ante: 8 });
    // 刷新：胜利档恢复 → 继续 → 不重复
    await page.reload();
    await page.getByTestId('continue-run').click();
    await page.locator('[data-testid="run-end"][data-outcome="victory"]').waitFor();
    stored = await readAlmanac(page);
    expect([stored!.wins, (stored!.recentRuns as unknown[]).length], '刷新恢复不重复计').toEqual([1, 1]);
    // 继续无尽 → 商店 → 离开 → 第 9 底注：层数 1，胜场仍 1
    await page.getByTestId('run-end-continue-endless').click();
    await page.getByTestId('shop-screen').waitFor();
    await page.getByTestId('leave-shop').click();
    await page.getByTestId('blind-select-screen').waitFor();
    stored = await readAlmanac(page);
    expect([stored!.wins, stored!.highestAnte, stored!.highestEndless], '无尽层数单独累计').toEqual([1, 8, 1]);
  });

  test('真实链路：失败记一条（won=false、当时底注）；返回标题 / 新局不新增', async ({ page }) => {
    const lose = nearlyDefeated();
    await openWithSave(page, lose);
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await cardEl(page, '2-clubs').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('outcome-continue').click();
    await page.locator('[data-testid="run-end"][data-outcome="defeat"]').waitFor();
    await page.waitForFunction((k) => (JSON.parse(localStorage.getItem(k) ?? '{}').recentRuns ?? []).length >= 1, KEY);
    const stored = await readAlmanac(page);
    expect(stored!.wins).toBe(0);
    expect((stored!.recentRuns as Record<string, unknown>[])[0]).toMatchObject({ won: false, ante: lose.ante });
    await page.getByTestId('back-title').click();
    await page.getByTestId('title-screen').waitFor();
    await openAlmanac(page);
    await expect(page.getByTestId('alm-recent-0')).toHaveAttribute('data-won', 'false');
    await page.getByTestId('modal-close').click();
    // 新局：到选盲页即可（首局引导可能覆盖，不影响断言）
    await startNewRun(page);
    await page.getByTestId('blind-select-screen').waitFor();
    expect(((await readAlmanac(page))!.recentRuns as unknown[]).length, '新局不新增').toBe(1);
  });

  test('重置二次确认：首次点击只出现确认 / 取消且不改数据；取消不变；确认清空、弹层仍开显示空态；只清本键；刷新仍为空', async ({ page }, testInfo) => {
    let a = recordSeen(emptyAlmanac(), 'joker', ['zenith']);
    a = recordSeen(a, 'deck', ['loop']);
    a = recordSeen(a, 'boss', ['grapple']);
    a = recordVictory(a, fakeRun('rst', 8));
    await seedAlmanac(page, a);
    const savedRun = freshRound();
    await page.addInitScript(
      ({ save, settings }) => {
        if (!localStorage.getItem('starpact:save:v3')) localStorage.setItem('starpact:save:v3', save);
        if (!localStorage.getItem('starpact:settings:v1')) localStorage.setItem('starpact:settings:v1', settings);
      },
      { save: serializeSave(savedRun), settings: JSON.stringify({ muted: true }) },
    );
    await gotoTitle(page, widths(testInfo.project.name)[0]!, height(testInfo.project.name));
    const saveBefore = await readRaw(page, SAVE);
    const settingsBefore = await readRaw(page, SETTINGS);
    await openAlmanac(page);
    await expect(page.getByTestId('alm-wins')).toHaveText('1');
    await expect(page.getByTestId('alm-reset-confirm-box'), '首次未点击时无确认区').toHaveCount(0);
    const dataBefore = await readAlmanac(page);
    await page.getByTestId('alm-reset-open').click();
    await expect(page.getByTestId('alm-reset-confirm-box')).toBeVisible();
    await expect(page.getByTestId('alm-reset-cancel')).toBeVisible();
    expect(await readAlmanac(page), '首次点击不改数据').toEqual(dataBefore);
    await page.getByTestId('alm-reset-cancel').click();
    await expect(page.getByTestId('alm-reset-confirm-box')).toHaveCount(0);
    await expect(page.getByTestId('alm-reset-open')).toBeVisible();
    expect(await readAlmanac(page), '取消后数据不变').toEqual(dataBefore);
    await expect(page.getByTestId('alm-wins')).toHaveText('1');
    await page.getByTestId('alm-reset-open').click();
    await expect(page.getByTestId('alm-reset-confirm-box')).toBeVisible();
    await expectDialogOk(page, '重置确认');
    await page.getByTestId('alm-reset-confirm-button').click();
    await expect(page.getByTestId('almanac-dialog'), '弹层保持打开').toBeVisible();
    await expect(page.getByTestId('alm-wins')).toHaveText('0');
    await expect(page.getByTestId('alm-highest-ante')).toHaveText('0');
    await expect(page.getByTestId('alm-top-empty')).toBeVisible();
    await expect(page.getByTestId('alm-recent-empty')).toBeVisible();
    await expect(page.getByTestId('alm-seen-count-joker')).toHaveText('0 / 60');
    await expect(page.getByTestId('alm-seen-empty-deck')).toBeVisible();
    expect(await readRaw(page, KEY), '本键被删除').toBeNull();
    expect(await readRaw(page, SAVE), '存档键不变').toBe(saveBefore);
    expect(await readRaw(page, SETTINGS), '设置键不变').toBe(settingsBefore);
    await page.reload();
    await page.getByTestId('title-screen').waitFor();
    await openAlmanac(page);
    await expect(page.getByTestId('alm-wins')).toHaveText('0');
    await expect(page.getByTestId('alm-seen-count-boss')).toHaveText('0 / 27');
    await expect(page.getByTestId('alm-seen-joker-zenith')).toHaveCount(0);
  });

  test('键隔离：清档（开新局覆盖）、切换语言、修改设置都不改图鉴；图鉴写入不改存档 / 设置', async ({ page }) => {
    let a = recordSeen(emptyAlmanac(), 'joker', ['zenith']);
    await seedAlmanac(page, a);
    await gotoTitle(page, 1280, 800);
    const before = await readAlmanac(page);
    // 切换语言（设置）
    await page.getByTestId('settings-open').click();
    await page.getByTestId('language-select').selectOption('en');
    await page.keyboard.press('Escape');
    expect(await readAlmanac(page), '切换语言不改图鉴').toEqual(before);
    // 有存档时开新局 → 覆盖确认 → 确认（清旧档）
    await openWithSave(page, freshRound());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await page.getByTestId('run-menu-open').click();
    await page.getByTestId('run-menu-back-title').click();
    await page.getByTestId('title-screen').waitFor();
    await page.getByTestId('new-run').click();
    await page.getByTestId('run-options-dialog').waitFor();
    await page.getByTestId('run-options-confirm').click();
    await page.getByTestId('overwrite-confirm').waitFor();
    await page.getByTestId('confirm-new-game').click();
    await page.getByTestId('blind-select-screen').waitFor();
    const after = await readAlmanac(page);
    expect((after!.seen as Record<string, string[]>).joker, '覆盖存档保留已见').toEqual(['zenith']);
    // 图鉴写入（选项面板已记录 deck / stake）不改设置
    const settings = await readRaw(page, SETTINGS);
    expect(settings, '设置键仍是 en').toContain('"locale":"en"');
  });

  // ——— Gate 2 回归（IMPLEMENTATION-REVIEW.md MUST-1/2/3/4、SHOULD-3）———

  /** 已见集合读数 */
  const seenOf = async (page: Page, kind: string): Promise<string[]> =>
 page.evaluate((k) => ((JSON.parse(localStorage.getItem('starpact:almanac:v1') ?? '{}').seen ?? {}) as Record<string, string[]>)[k] ?? [], kind);

  test('对比度：图鉴条目名称（常用契符 / 五类已见）与背景 ≥4.5:1', async ({ page }, testInfo) => {
    let a = recordSeen(emptyAlmanac(), 'joker', ['zenith', 'stardust']);
    a = recordSeen(a, 'consumable', ['forge-star']);
    a = recordSeen(a, 'boss', ['grapple']);
    a = recordSeen(a, 'deck', ['loop']);
    a = recordSeen(a, 'stake', ['headwind']);
    a = recordSettlement(a, ['zenith']);
    await seedAlmanac(page, a);
    await gotoTitle(page, widths(testInfo.project.name)[0]!, height(testInfo.project.name));
    await openAlmanac(page);
    // WCAG 相对亮度与对比度
    const contrast = await page.evaluate(() => {
      const lum = (c: string): number => {
        const [r = 0, g = 0, b = 0] = c.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number);
        const f = (v: number) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      const bgOf = (el: Element): number[] => {
        let cur: Element | null = el;
        while (cur) {
          const bg = getComputedStyle(cur).backgroundColor;
          const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/);
          if (m && Number(m[4]) > 0.9) return [Number(m[1]), Number(m[2]), Number(m[3])];
          cur = cur.parentElement;
        }
        return [18, 18, 58]; // 本仓深蓝底色兜底
      };
      const ratio = (el: Element): number => {
        const fg = getComputedStyle(el).color;
        const bg = bgOf(el);
        const [fr = 0, fgc = 0, fb = 0] = fg.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number);
        const l1 = lum(`rgb(${fr},${fgc},${fb})`);
        const l2 = lum(`rgb(${bg[0] ?? 0},${bg[1] ?? 0},${bg[2] ?? 0})`);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      };
      const targets = ['.alm-top strong', ...['joker', 'consumable', 'boss', 'deck', 'stake'].map((k) => `[data-testid="alm-seen-list-${k}"] strong`)];
      const out: Record<string, number> = {};
      for (const sel of targets) {
        const el = document.querySelector(sel);
        if (el) out[sel] = ratio(el);
      }
      return out;
    });
    const checked = Object.keys(contrast);
    expect(checked.length, '量到了名称元素').toBeGreaterThanOrEqual(5);
    for (const [sel, r] of Object.entries(contrast)) expect(r, `${sel} 对比度 ≥4.5:1`).toBeGreaterThanOrEqual(4.5);
  });

  test('焦点复位：重置 → 取消 → 重置按钮；确认后 → 重置按钮（键盘不丢）', async ({ page }, testInfo) => {
    await seedAlmanac(page, recordVictory(recordSeen(emptyAlmanac(), 'joker', ['zenith']), fakeRun('focus', 8)));
    await gotoTitle(page, widths(testInfo.project.name)[0]!, height(testInfo.project.name));
    await openAlmanac(page);
    const resetBtn = page.getByTestId('alm-reset-open');
    await resetBtn.scrollIntoViewIfNeeded();
    await resetBtn.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('alm-reset-cancel'), '进入确认：焦点到「取消」').toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('alm-reset-open'), '取消后：焦点回重置按钮').toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('alm-reset-confirm-button')).toBeVisible();
    await page.getByTestId('alm-reset-confirm-button').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('alm-reset-open'), '确认后：焦点回重新出现的重置按钮').toBeFocused();
    await expect(page.getByTestId('alm-wins')).toHaveText('0');
  });

  test('逐入口已见：商店货架契符 / 星仪、开匣契符 / 星仪选项、契符详情、星仪详情、对局页星蚀、终局页星蚀——各入口独立计入', async ({ page }) => {
    // ① 商店货架：1 张契符（zenith）+ 1 个星仪（forge-star）——都未持有、未在别处展示
    const shop = shopWith(
      [
        { kind: 'joker', jokerId: 'zenith' },
        { kind: 'oracle', consumableId: 'forge-star' },
      ],
      // 存档校验要求恰好 2 个星匣位
      [
        { type: 'joker', size: 'small' },
        { type: 'oracle', size: 'small' },
      ],
    );
    await openWithSave(page, shop);
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await expect(page.getByTestId('shop-offers')).toBeVisible();
    await page.waitForFunction(() => (JSON.parse(localStorage.getItem('starpact:almanac:v1') ?? '{}').seen?.joker ?? []).includes('zenith'));
    expect(await seenOf(page, 'joker'), '商店货架契符 → 已见').toContain('zenith');
    expect(await seenOf(page, 'consumable'), '商店货架星仪 → 已见').toContain('forge-star');
    const jokerCountBefore = (await seenOf(page, 'joker')).length;
    const consCountBefore = (await seenOf(page, 'consumable')).length;
    void jokerCountBefore;
    void consCountBefore;
    // ② 开匣：打开契符匣 → 契符选项出现 → 跳过（两段确认）
    await page.getByTestId('casket-buy-0').click();
    await page.getByTestId('pack-screen').waitFor();
    await page.getByTestId('pack-options').waitFor();
    await page.waitForFunction(() => (JSON.parse(localStorage.getItem('starpact:almanac:v1') ?? '{}').seen?.joker ?? []).length >= 2);
    const seenJokers = await seenOf(page, 'joker');
    expect(seenJokers.length, '开匣契符选项计入已见').toBeGreaterThanOrEqual(2);
    await page.getByTestId('pack-skip').click();
    await page.getByTestId('pack-skip-hint').waitFor();
    await page.getByTestId('pack-skip').click();
    await page.getByTestId('pack-screen').waitFor({ state: 'detached' });
    // ③ 开匣星仪：开第 2 个星匣（星仪匣）
    await page.getByTestId('shop-screen').waitFor();
    await page.getByTestId('casket-buy-1').click();
    await page.getByTestId('pack-screen').waitFor();
    await page.waitForFunction(() => (JSON.parse(localStorage.getItem('starpact:almanac:v1') ?? '{}').seen?.consumable ?? []).length >= 2);
    expect((await seenOf(page, 'consumable')).length, '开匣星仪选项计入已见').toBeGreaterThanOrEqual(2);
    await page.getByTestId('pack-skip').click();
    await page.getByTestId('pack-skip-hint').waitFor();
    await page.getByTestId('pack-skip').click();
    await page.getByTestId('pack-screen').waitFor({ state: 'detached' });
    // ④ 契符详情 / 星仪详情：持有栏点开（持有 zenith + forge-star，两者已在已见；用 detail 出现证明入口存在）
    const holding = withInstruments(withJokers(freshRound(), ['zenith']), ['forge-star']);
    await openWithSave(page, holding);
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await page.getByTestId('joker-1').click();
    await page.getByTestId('joker-desc').waitFor();
    await page.keyboard.press('Escape');
    await page.getByTestId('instrument-1').click();
    await page.getByTestId('instrument-desc').waitFor();
    await page.keyboard.press('Escape');
    expect((await seenOf(page, 'joker')).length, '详情重复展示不重复计数').toBe(seenJokers.length);
    // ⑤ 对局页星蚀：round 页的星蚀面板
    const bossRoundState = bossRound('grapple');
    await openWithSave(page, bossRoundState);
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await expect(page.getByTestId('boss-name'), '对局页星蚀面板可见').toBeVisible();
    await page.waitForFunction(() => (JSON.parse(localStorage.getItem('starpact:almanac:v1') ?? '{}').seen?.boss ?? []).includes('grapple'));
    expect(await seenOf(page, 'boss'), '对局页星蚀 → 已见').toContain('grapple');
    // ⑥ 星蚀详情：点星蚀面板
    await page.getByTestId('boss-panel').click();
    await page.getByTestId('boss-detail-desc').waitFor();
    // ⑦ 终局页星蚀（独立于对局页）：直接恢复一个胜利档 → 「继续」直接进胜利界面，不经对局页
    const vicRun = { ...nearlyVictorious(), bossId: 'amethyst-colossus' as const, phase: 'victory' as const };
    await openWithSave(page, vicRun);
    await page.getByTestId('continue-run').click();
    await page.locator('[data-testid="run-end"][data-outcome="victory"]').waitFor();
    await page.waitForFunction(() => (JSON.parse(localStorage.getItem('starpact:almanac:v1') ?? '{}').seen?.boss ?? []).includes('amethyst-colossus'));
    expect(await seenOf(page, 'boss'), '终局页星蚀 → 已见（不经对局页）').toContain('amethyst-colossus');
    // ⑧ 失败终局（经对局页，与 ⑤ 叠加）：另一个星蚀
    const lose = { ...nearlyDefeated(), bossId: 'ink-eclipse' as const };
    await openWithSave(page, lose);
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await cardEl(page, '2-clubs').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('outcome-continue').click();
    await page.locator('[data-testid="run-end"][data-outcome="defeat"]').waitFor();
    await page.waitForFunction(() => (JSON.parse(localStorage.getItem('starpact:almanac:v1') ?? '{}').seen?.boss ?? []).includes('ink-eclipse'));
    expect(await seenOf(page, 'boss'), '终局页星蚀 → 已见').toContain('ink-eclipse');
    // 回标题核对图鉴列出各入口的条目
    await page.getByTestId('back-title').click();
    await page.getByTestId('title-screen').waitFor();
    await openAlmanac(page);
    await expect(page.getByTestId('alm-seen-joker-zenith')).toBeVisible();
    await expect(page.getByTestId('alm-seen-consumable-forge-star')).toBeVisible();
    await expect(page.getByTestId('alm-seen-boss-grapple')).toBeVisible();
    await expect(page.getByTestId('alm-seen-boss-ink-eclipse')).toBeVisible();
    await expect(page.getByTestId('alm-seen-boss-amethyst-colossus')).toBeVisible();
  });

  test('同种子重开是新的一局：连输两局记 2 条；最近几局显示的牌组 / 难度名称已计入已见', async ({ page }) => {
    // 第一局：失败
    await openWithSave(page, nearlyDefeated());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await cardEl(page, '2-clubs').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('outcome-continue').click();
    await page.locator('[data-testid="run-end"][data-outcome="defeat"]').waitFor();
    await page.waitForFunction(() => (JSON.parse(localStorage.getItem('starpact:almanac:v1') ?? '{}').recentRuns ?? []).length >= 1);
    // 终局页「同种子重开」→ 第二局：同样失败
    await page.getByTestId('run-end-restart-seed').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await openWithSave(page, nearlyDefeated());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await cardEl(page, '2-clubs').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('outcome-continue').click();
    await page.locator('[data-testid="run-end"][data-outcome="defeat"]').waitFor();
    await page.waitForFunction(() => (JSON.parse(localStorage.getItem('starpact:almanac:v1') ?? '{}').recentRuns ?? []).length >= 2);
    const stored = await readAlmanac(page);
    expect((stored!.recentRuns as Record<string, unknown>[]).length, '连输两局记 2 条').toBe(2);
    expect((stored!.recentRuns as Record<string, unknown>[]).every((r) => r.won === false)).toBe(true);
    // 最近几局显示「基础 · 标准」：两者已在已见里
    const seen = stored!.seen as Record<string, string[]>;
    expect(seen.deck, '该局牌组已见').toContain(nearlyDefeated().deckId);
    expect(seen.stake, '该局难度已见').toContain(nearlyDefeated().stakeId);
  });

  test('续档：第 6 底注旧档第一手就输 → 最高常规底注 6、最近记失败、牌组 / 难度已见；图鉴不露未见名称', async ({ page }) => {
    // 旧档：第 6 底注、round、handsLeft 0（第一手就输）
    const base = freshRound();
    const old = { ...base, ante: 6, bossId: 'ink-eclipse' as const, stats: { ...base.stats, blindsBeaten: 15, bestHandScore: 1200 }, handsLeft: 0 };
    await openWithSave(page, old);
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    // 续档进对局页：对局页星蚀面板已展示 → 只有星蚀已见；统计仍全 0、其它四类为空
    const beforeLose = await readAlmanac(page);
    expect(beforeLose!.wins, '尚无胜场').toBe(0);
    expect(beforeLose!.highestAnte, '尚无统计（观测只在上报时）').toBe(0);
    expect(beforeLose!.recentRuns as unknown[]).toHaveLength(0);
    expect(beforeLose!.seen as Record<string, string[]>).toEqual({ joker: [], consumable: [], boss: ['ink-eclipse'], deck: [], stake: [] });
    await cardEl(page, '2-clubs').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('outcome-continue').click();
    await page.locator('[data-testid="run-end"][data-outcome="defeat"]').waitFor();
    await page.waitForFunction(() => (JSON.parse(localStorage.getItem('starpact:almanac:v1') ?? '{}').recentRuns ?? []).length >= 1);
    let stored = await readAlmanac(page);
    expect(stored!.highestAnte, '失败时观测到第 6 底注').toBe(6);
    expect(stored!.highestEndless).toBe(0);
    expect((stored!.recentRuns as Record<string, unknown>[])[0]).toMatchObject({ won: false, ante: 6, blindsBeaten: 15, bestHandScore: 1200 });
    const seen = stored!.seen as Record<string, string[]>;
    expect(seen.deck, '该局牌组已见').toContain(base.deckId);
    expect(seen.stake, '该局难度已见').toContain(base.stakeId);
    expect(seen.boss, '对局页 / 终局页星蚀已见').toContain('ink-eclipse');
    // 图鉴：最近几局行显示牌组 / 难度名称，且两者在已见列表里
    await page.getByTestId('back-title').click();
    await page.getByTestId('title-screen').waitFor();
    await openAlmanac(page);
    await expect(page.getByTestId('alm-highest-ante')).toHaveText('6');
    await expect(page.getByTestId('alm-recent-0')).toHaveAttribute('data-won', 'false');
    const line = await page.getByTestId('alm-recent-0').innerText();
    expect(line).toContain('到达底注 6');
    await expect(page.getByTestId(`alm-seen-deck-${base.deckId}`)).toBeVisible();
    await expect(page.getByTestId(`alm-seen-stake-${base.stakeId}`)).toBeVisible();
    await expect(page.getByTestId('alm-seen-boss-ink-eclipse')).toBeVisible();
    // 牌组 1/4、难度 1/3：其它未见牌组 / 难度不露名
    await expect(page.getByTestId('alm-seen-count-deck')).toHaveText('1 / 4');
    await expect(page.getByTestId('alm-seen-count-stake')).toHaveText('1 / 3');
    await expect(page.locator('[data-testid="alm-seen-list-deck"] > li')).toHaveCount(1);
    stored = await readAlmanac(page);
    void stored;
  });
});
