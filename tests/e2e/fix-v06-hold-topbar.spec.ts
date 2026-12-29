// fix-v06-reverify · 任务 1：输的一手从出牌演出到失败停留期间，顶栏「菜单 / 帮助 ? / 静音」常显可点，浏览器后退不离局
//（MODIFIED v05-in-run-menu、v06-help-in-run-and-layout 的停留期条款）。
// 旧行为（dev 7905c65）：出牌瞬间 run.phase 已切 defeat，RunMenu 的 isInRun 排除 defeat，顶栏只剩静音、popstate 保护随之下线，
// 失败停留期间连按浏览器返回会离开游戏。新行为：演出快照仍挂着对局页时按局内处理，直到玩家点「继续」。
// 视口：桌面 1280×800、手机 390×844（手机项目内再压到 360 宽）× 中文 / English；过关停留同样成立。
import { expect, test, type Page } from '@playwright/test';
import { freshRound, muteToggleCovering, nearlyDefeated, openWithSave } from './helpers';
import { hitAtCenter, overlapOf } from './ux-core-helpers';

const BUTTONS = ['run-menu-open', 'help-top', 'mute-toggle'] as const;
const PAIRS: readonly (readonly [string, string])[] = [
  ['run-menu-open', 'help-top'],
  ['help-top', 'mute-toggle'],
  ['run-menu-open', 'mute-toggle'],
];
const banner = (page: Page) => page.getByTestId('outcome-banner');
const card = (page: Page, face: string) => page.locator(`[data-testid="hand"] [data-face="${face}"]`);
const saved = (page: Page) => page.evaluate(() => localStorage.getItem('starpact:save:v3'));

/** 当前顶栏里实际渲染的按钮（出牌瞬间读：引擎已切 defeat / cashout、演出快照刚挂上） */
const topBarButtons = (page: Page) =>
  page.evaluate(() => Array.from(document.querySelectorAll('[data-testid="top-bar"] button')).map((b) => b.getAttribute('data-testid')));

type Outcome = 'defeat' | 'cashout';

/** 打出最后一手进入停留：失败 = 只剩 1 次出牌出一张；过关 = 差 1 分打一对。返回出牌瞬间顶栏的按钮快照 */
async function playLastHand(page: Page, outcome: Outcome): Promise<(string | null)[]> {
  await openWithSave(page, outcome === 'defeat' ? nearlyDefeated() : { ...freshRound(), roundScore: 299 });
  await page.getByTestId('continue-run').click();
  await page.getByTestId('round-screen').waitFor();
  if (outcome === 'defeat') {
    await card(page, '2-clubs').click();
  } else {
    await card(page, '5-clubs').click();
    await card(page, '5-diamonds').click();
  }
  await page.getByTestId('play-hand').click();
  const duringScoring = await topBarButtons(page);
  await expect(banner(page)).toHaveAttribute('data-outcome', outcome);
  return duringScoring;
}

/** 顶栏三按钮：≥44×44、中心可点命中自己、未被遮挡、两两不重叠 */
async function expectThreeButtonsClean(page: Page, label: string): Promise<void> {
  for (const id of BUTTONS) {
    const box = (await page.getByTestId(id).boundingBox())!;
    expect(Math.min(box.width, box.height), `${label}: ${id} ≥44×44`).toBeGreaterThanOrEqual(44);
    expect(await hitAtCenter(page, id), `${label}: ${id} 可点（中心命中自己）`).toBe(id);
    expect(await muteToggleCovering(page, id), `${label}: ${id} 未被遮挡`).toEqual([]);
  }
  for (const [a, b] of PAIRS) expect(await overlapOf(page, a, b), `${label}: ${a} 与 ${b} 不重叠`).toBe(0);
}

for (const [locale, name] of [['zh-CN', '中文'], ['en-US', 'English']] as const) {
  test.describe(`fix-v06 · top bar through the outcome hold (${name})`, () => {
    test.use({ locale });

    for (const outcome of ['defeat', 'cashout'] as const) {
      test(`${outcome}: the three top-bar buttons survive the play click and the hold — ≥44, apart, clickable, also at 360 wide`, async ({ page }, testInfo) => {
        const duringScoring = await playLastHand(page, outcome);
        expect(duringScoring, '出牌瞬间（计分演出开始）顶栏仍有菜单与帮助，不只剩静音').toEqual([...BUTTONS]);
        await expectThreeButtonsClean(page, `${outcome} hold`);
        if (testInfo.project.name === 'mobile') {
          await page.setViewportSize({ width: 360, height: 800 });
          await expectThreeButtonsClean(page, `${outcome} hold @360`);
          await page.setViewportSize({ width: 390, height: 844 });
        }
        // 停留仍在等「继续」：三按钮的检查没有推进结果
        await expect(page.getByTestId(outcome === 'defeat' ? 'run-end' : 'cashout-screen')).toHaveCount(0);
        await expect(page.getByTestId('outcome-continue')).toBeVisible();
      });

      test(`${outcome}: ? and the menu open over the hold and close back onto the same hold; the save never changes`, async ({ page }) => {
        await playLastHand(page, outcome);
        const before = await saved(page);
        await page.getByTestId('help-top').click();
        await expect(page.getByTestId('help-dialog')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(page.getByTestId('help-dialog')).toHaveCount(0);
        await expect(banner(page), '关闭帮助回到同一停留').toHaveAttribute('data-outcome', outcome);
        await expect(page.getByTestId('help-top'), '焦点回到触发控件').toBeFocused();
        await page.getByTestId('run-menu-open').click();
        await expect(page.getByTestId('run-menu')).toBeVisible();
        await expect(banner(page), '菜单开着时结果不被推进').toHaveAttribute('data-outcome', outcome);
        await page.getByTestId('run-menu-resume').click();
        await expect(page.getByTestId('run-menu')).toHaveCount(0);
        await expect(banner(page), '关闭菜单回到同一停留').toHaveAttribute('data-outcome', outcome);
        await expect(page.getByTestId('run-menu-open'), '焦点回到触发控件').toBeFocused();
        await expect(page.getByTestId(outcome === 'defeat' ? 'run-end' : 'cashout-screen')).toHaveCount(0);
        expect(await saved(page), '开合帮助 / 菜单不改存档').toBe(before);
      });

      test(`${outcome}: browser Back ×6 during the hold only toggles the run menu and never leaves the round`, async ({ page }) => {
        await playLastHand(page, outcome);
        const url = page.url();
        const before = await saved(page);
        for (let i = 0; i < 6; i++) {
          await page.goBack();
          if (i % 2 === 0) await page.getByTestId('run-menu').waitFor();
          else await expect(page.getByTestId('run-menu')).toHaveCount(0);
          await expect(page.getByTestId('title-screen'), `第 ${i + 1} 次后退：不回标题页`).toHaveCount(0);
          await expect(page.getByTestId('round-screen'), `第 ${i + 1} 次后退：仍在停留页`).toBeVisible();
          await expect(banner(page), `第 ${i + 1} 次后退：结果横幅不变`).toHaveAttribute('data-outcome', outcome);
          expect(page.url(), `第 ${i + 1} 次后退：地址不变`).toBe(url);
          expect(await saved(page), `第 ${i + 1} 次后退：存档不变`).toBe(before);
        }
      });
    }

    test('defeat: browser Back right after the play click (while the hand is still scoring) opens the menu, not an exit', async ({ page }) => {
      await openWithSave(page, nearlyDefeated());
      await page.getByTestId('continue-run').click();
      await page.getByTestId('round-screen').waitFor();
      await card(page, '2-clubs').click();
      await page.getByTestId('play-hand').click();
      await page.goBack();
      await page.getByTestId('run-menu').waitFor({ timeout: 5000 });
      await expect(page.getByTestId('title-screen')).toHaveCount(0);
      await expect(page.getByTestId('round-screen')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('run-menu')).toHaveCount(0);
      await expect(banner(page), '演出照常走到失败停留').toHaveAttribute('data-outcome', 'defeat');
      await expect(page.getByTestId('run-end')).toHaveCount(0);
    });

    test('defeat: after Continue the run-end screen is back to its original top bar (mute only, no run menu / ?)', async ({ page }) => {
      await playLastHand(page, 'defeat');
      await page.getByTestId('outcome-continue').click();
      await expect(page.getByTestId('run-end')).toHaveCount(1, { timeout: 1500 });
      await expect(page.getByTestId('run-menu-open')).toHaveCount(0);
      await expect(page.getByTestId('help-top')).toHaveCount(0);
      await expect(page.getByTestId('mute-toggle')).toBeVisible();
    });
  });
}
