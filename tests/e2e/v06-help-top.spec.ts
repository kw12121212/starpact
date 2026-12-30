// v06-player-feedback · 任务 4：局内各阶段顶栏常显「?」帮助入口（ADDED v06-help-in-run-and-layout 的入口部分；MODIFIED v05-in-run-menu）。
// 五个局内阶段 + 过关停留期：help-top（≥44×44，可访问名称 玩法说明 / How to Play）打开同一帮助，Esc 关闭回原界面、
// 焦点归还、存档文本不变；H 在五阶段可用；与 run-menu-open / mute-toggle 同排：三者 ≥44、两两不重叠，不压 Notice 关闭键与首局引导面板
//（1280×800、390×844、360 窄宽、中英文）；L 牌型等级保留。
import { expect, test, type Page } from '@playwright/test';
import { SEED, cashoutState, freshRound, muteToggleCovering, openWithSave, shopState } from './helpers';
import { startNewRun } from './helpers';
import { hitAtCenter, overlapOf } from './ux-core-helpers';
import { confirmTwoStep } from './ux-polish-helpers';
import { newRun } from '../../src/engine/run';

const BUTTONS = ['run-menu-open', 'help-top', 'mute-toggle'] as const;
const PAIRS: readonly (readonly [string, string])[] = [
  ['run-menu-open', 'help-top'],
  ['help-top', 'mute-toggle'],
  ['run-menu-open', 'mute-toggle'],
];
const saved = (page: Page) => page.evaluate(() => localStorage.getItem('starpact:save:v3'));

type Phase = { name: string; screen: string; enter: (page: Page) => Promise<string | null> };
const PHASES: Phase[] = [
  {
    name: 'blind select',
    screen: 'blind-select-screen',
    enter: async (page) => {
      await openWithSave(page, newRun(SEED));
      await page.getByTestId('continue-run').click();
      await page.getByTestId('blind-select-screen').waitFor();
      return null;
    },
  },
  {
    name: 'round',
    screen: 'round-screen',
    enter: async (page) => {
      await openWithSave(page, freshRound());
      await page.getByTestId('continue-run').click();
      await page.getByTestId('round-screen').waitFor();
      return null;
    },
  },
  {
    name: 'cash out',
    screen: 'cashout-screen',
    enter: async (page) => {
      await openWithSave(page, cashoutState());
      await page.getByTestId('continue-run').click();
      await page.getByTestId('cashout-screen').waitFor();
      return null;
    },
  },
  {
    name: 'shop',
    screen: 'shop-screen',
    enter: async (page) => {
      await openWithSave(page, shopState(20));
      await page.getByTestId('continue-run').click();
      await page.getByTestId('shop-screen').waitFor();
      return null;
    },
  },
  {
    name: 'casket (pack)',
    screen: 'pack-screen',
    enter: async (page) => {
      await openWithSave(page, shopState(20));
      await page.getByTestId('continue-run').click();
      await page.getByTestId('shop-screen').waitFor();
      await page.getByTestId('casket-buy-0').click();
      await page.getByTestId('pack-screen').waitFor();
      return null;
    },
  },
  {
    name: 'outcome hold',
    screen: 'round-screen',
    enter: async (page) => {
      await openWithSave(page, { ...freshRound(), roundScore: 299 });
      await page.getByTestId('continue-run').click();
      await page.getByTestId('round-screen').waitFor();
      await page.locator('[data-testid="hand"] [data-face="5-clubs"]').click();
      await page.locator('[data-testid="hand"] [data-face="5-diamonds"]').click();
      await page.getByTestId('play-hand').click();
      await expect(page.getByTestId('outcome-banner')).toHaveAttribute('data-outcome', 'cashout');
      return null;
    },
  },
];

async function expectThreeButtonsClean(page: Page, label: string): Promise<void> {
  for (const id of BUTTONS) {
    const box = (await page.getByTestId(id).boundingBox())!;
    expect(Math.min(box.width, box.height), `${label}: ${id} ≥44×44`).toBeGreaterThanOrEqual(44);
    expect(await muteToggleCovering(page, id), `${label}: ${id} 未被遮挡`).toEqual([]);
  }
  for (const [a, b] of PAIRS) {
    expect(await overlapOf(page, a, b), `${label}: ${a} 与 ${b} 不重叠`).toBe(0);
  }
}

test.describe('v06 · top-bar help entry', () => {
  for (const phase of PHASES) {
    test(`${phase.name}: ? opens the help, Esc returns to the same screen with the save untouched; H works too`, async ({ page }) => {
      await phase.enter(page);
      const before = await saved(page);
      const help = page.getByTestId('help-top');
      await expect(help).toBeVisible();
      await help.click();
      await expect(page.getByTestId('help-dialog')).toBeVisible();
      await expect(page.getByTestId(phase.screen)).toHaveCount(1);
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('help-dialog')).toHaveCount(0);
      await expect(page.getByTestId(phase.screen)).toBeVisible();
      expect(await saved(page), '打开 / 关闭帮助不改存档（含 RNG 状态）').toBe(before);
      await expect(help, '焦点回到触发控件').toBeFocused();
      // H 的口径：无弹层且焦点不在输入 / 可交互控件上——先把焦点从按钮移开
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await page.keyboard.press('h');
      await expect(page.getByTestId('help-dialog')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('help-dialog')).toHaveCount(0);
      expect(await saved(page)).toBe(before);
      if (phase.screen === 'round-screen') {
        // 停留期 / 对局中：帮助关闭后仍停在原处，L 牌型等级照常
        await page.keyboard.press('l');
        await expect(page.getByTestId('hand-levels')).toBeVisible();
        await page.keyboard.press('Escape');
      }
    });
  }

  test('three top-bar buttons are ≥44, pairwise apart and cover nothing — with a notice, at 360 wide, and with the first-run guide', async ({ page }, testInfo) => {
    const narrow = testInfo.project.name === 'mobile';
    await openWithSave(page, newRun(SEED));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await expectThreeButtonsClean(page, 'blind select');
    // 顶部提示条：关闭键可点，三个按钮都不与提示条重叠
    await confirmTwoStep(page, 'skip-blind', 'skip-cancel');
    await page.getByTestId('notice').waitFor();
    expect(await hitAtCenter(page, 'notice-dismiss')).toBe('notice-dismiss');
    for (const id of BUTTONS) {
      expect(await overlapOf(page, id, 'notice-dismiss'), `${id} 不压 Notice 关闭键`).toBe(0);
      expect(await overlapOf(page, id, 'notice'), `${id} 不压 Notice`).toBe(0);
    }
    await expectThreeButtonsClean(page, 'with notice');
    if (narrow) {
      // 360 窄宽（中英文都跑）：同样成立
      await page.setViewportSize({ width: 360, height: 800 });
      await expectThreeButtonsClean(page, '360×800 with notice');
      expect(await hitAtCenter(page, 'notice-dismiss')).toBe('notice-dismiss');
      await page.setViewportSize({ width: 390, height: 844 });
    }
  });

  test('first-run guide: a brand-new game (no save, guide not seen) shows the guide and the three buttons leave it alone', async ({ page }, testInfo) => {
    const narrow = testInfo.project.name === 'mobile';
    await page.goto('/');
    await startNewRun(page);
    await page.getByTestId('blind-select-screen').waitFor();
    await page.getByTestId('onboarding').waitFor();
    for (const id of BUTTONS) expect(await overlapOf(page, id, 'onboarding'), `${id} 不压引导面板`).toBe(0);
    expect(await hitAtCenter(page, 'onboarding-next')).toBe('onboarding-next');
    await expectThreeButtonsClean(page, 'first-run guide');
    if (narrow) {
      await page.setViewportSize({ width: 360, height: 800 });
      for (const id of BUTTONS) expect(await overlapOf(page, id, 'onboarding')).toBe(0);
      expect(await hitAtCenter(page, 'onboarding-next')).toBe('onboarding-next');
    }
  });

});

for (const [locale, name] of [['zh-CN', '玩法说明'], ['en-US', 'How to Play']] as const) {
  test.describe(`v06 · top-bar help entry (${locale})`, () => {
    test.use({ locale });

    test('the ? button is reachable by Tab with its localized name; H does not stack a second help', async ({ page }) => {
      await openWithSave(page, freshRound());
      await page.getByTestId('continue-run').click();
      await page.getByTestId('round-screen').waitFor();
      await expect(page.getByRole('button', { name }).first()).toHaveAttribute('data-testid', 'help-top');
      await page.getByTestId('run-menu-open').focus();
      await page.keyboard.press('Tab');
      await expect(page.getByTestId('help-top')).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.getByTestId('help-dialog')).toBeVisible();
      await page.keyboard.press('h');
      await expect(page.getByTestId('help-dialog')).toHaveCount(1);
    });
  });
}
