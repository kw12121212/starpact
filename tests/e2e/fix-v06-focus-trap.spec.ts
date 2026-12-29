// fix-v06-reverify · 任务 2：弹层焦点锁在「焦点落在不可 Tab 的目录目标小节」或「焦点已在弹层外」时仍把 Tab / Shift+Tab 锁在弹层内
//（MODIFIED v06-help-in-run-and-layout 的焦点锁条款）。
// 旧行为（dev 7905c65）：Modal 只在 active === 首 / 末项时拦截，HelpDialog.jump 把焦点放到 tabIndex=-1 的小节后按 Tab 焦点逃到背景页面，
// 在商店里再按 Enter 会买下星券并改存档。新行为：不在弹层内或不在可聚焦序列 → Tab 到第一个、Shift+Tab 到最后一个；无可聚焦项留在容器。
// 桌面 1280×800 / 手机 390×844 × 中文 / English；既有焦点回归（v06-help-layout、ux-polish-keys）不另改。
import { expect, test, type Page } from '@playwright/test';
import { openWithSave, shopState } from './helpers';

/** 目录 7 节（与 HelpDialog 的 SECTIONS 同序） */
const SECTIONS = ['basics', 'hands', 'marks', 'sigils', 'economy', 'shortcuts', 'glossary'] as const;

const activeTestId = (page: Page) =>
  page.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute('data-testid') ?? document.activeElement?.tagName ?? 'null');
const focusInside = (page: Page) => page.evaluate(() => !!document.activeElement?.closest('[data-testid="help-dialog"]'));
const saved = (page: Page) => page.evaluate(() => localStorage.getItem('starpact:save:v3'));

/** 手机上目录默认折叠、跳转后自动收起：每次跳转前先展开。跳转后焦点落在目标小节（tabIndex=-1，不在可 Tab 序列里） */
async function jumpTo(page: Page, id: string): Promise<void> {
  const toggle = page.getByTestId('help-nav-toggle');
  if (await toggle.isVisible() && (await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click();
  await page.getByTestId(`help-nav-${id}`).click();
  await expect(page.locator(`#help-sec-${id}`), '跳转后焦点落在目标小节').toBeFocused();
}

/** 连按 n 次，焦点始终在弹层内 */
async function expectStaysInside(page: Page, key: 'Tab' | 'Shift+Tab', n: number): Promise<void> {
  for (let i = 0; i < n; i++) {
    await page.keyboard.press(key);
    const inside = await focusInside(page);
    expect(inside, `${key} 第 ${i + 1} 次：焦点仍在弹层内（active=${await activeTestId(page)}）`).toBe(true);
  }
}

async function openHelpFromTitle(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByTestId('help-open').click();
  await page.getByTestId('help-dialog').waitFor();
}

for (const [locale, name] of [['zh-CN', '中文'], ['en-US', 'English']] as const) {
  test.describe(`fix-v06 · modal focus trap (${name})`, () => {
    test.use({ locale });

    test('after each of the 7 directory jumps, Tab ×10 and Shift+Tab ×10 keep the focus inside the help dialog', async ({ page }) => {
      await openHelpFromTitle(page);
      for (const id of SECTIONS) {
        await jumpTo(page, id);
        await expectStaysInside(page, 'Tab', 10);
        await jumpTo(page, id);
        await expectStaysInside(page, 'Shift+Tab', 10);
      }
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('help-dialog')).toHaveCount(0);
      await expect(page.getByTestId('help-open'), '关闭后焦点回到触发控件').toBeFocused();
    });

    test('focus already outside the dialog (on body, or on a background control): Tab and Shift+Tab pull it back in', async ({ page }) => {
      await openHelpFromTitle(page);
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await page.keyboard.press('Tab');
      expect(await focusInside(page), 'Tab：焦点从 body 回到弹层').toBe(true);
      await page.getByTestId('help-open').focus();
      await page.keyboard.press('Tab');
      expect(await focusInside(page), 'Tab：焦点从背景控件回到弹层').toBe(true);
      await page.getByTestId('help-open').focus();
      await page.keyboard.press('Shift+Tab');
      expect(await focusInside(page), 'Shift+Tab：焦点从背景控件回到弹层').toBe(true);
    });

    test('no focusable control left in the dialog: Tab is swallowed and the focus stays on the dialog container', async ({ page }) => {
      await openHelpFromTitle(page);
      // 把弹层内所有控件禁用（可聚焦序列排除 disabled），模拟没有可聚焦项的弹层
      await page.evaluate(() => {
        for (const b of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-testid="help-dialog"] button'))) b.disabled = true;
        (document.activeElement as HTMLElement | null)?.blur();
      });
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => document.activeElement?.getAttribute('role') === 'dialog'), 'Tab 后焦点在弹层容器上').toBe(true);
      await page.keyboard.press('Shift+Tab');
      expect(await page.evaluate(() => document.activeElement?.getAttribute('role') === 'dialog'), 'Shift+Tab 后焦点仍在弹层容器上').toBe(true);
    });

    test('in the shop: after a directory jump, Tab / Shift+Tab never reach the shelf — Enter buys nothing and the save is unchanged', async ({ page }) => {
      await openWithSave(page, shopState(20));
      await page.getByTestId('continue-run').click();
      await page.getByTestId('shop-screen').waitFor();
      const before = await saved(page);
      await page.getByTestId('help-top').click();
      await page.getByTestId('help-dialog').waitFor();
      // marks 是内容区最后一节：旧实现从这里 Tab 必然逃出弹层、落到货架
      await jumpTo(page, 'marks');
      await page.keyboard.press('Tab');
      expect(await focusInside(page), `Tab 后焦点仍在弹层内（active=${await activeTestId(page)}）`).toBe(true);
      await page.keyboard.press('Enter');
      expect(await saved(page), 'Enter 不购买、存档不变').toBe(before);
      if ((await page.getByTestId('help-dialog').count()) === 0) {
        await page.getByTestId('help-top').click();
        await page.getByTestId('help-dialog').waitFor();
      }
      await jumpTo(page, 'basics');
      await page.keyboard.press('Shift+Tab');
      expect(await focusInside(page), `Shift+Tab 后焦点仍在弹层内（active=${await activeTestId(page)}）`).toBe(true);
      await page.keyboard.press('Enter');
      expect(await saved(page), 'Enter 不购买、存档不变').toBe(before);
      await expect(page.getByTestId('shop-screen'), '仍在商店').toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('help-dialog')).toHaveCount(0);
      await expect(page.getByTestId('help-top'), '关闭后焦点回到触发控件').toBeFocused();
      expect(await saved(page)).toBe(before);
    });
  });
}
