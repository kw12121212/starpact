// v05-ux-polish · 键盘与焦点：对局页快捷键、非对局页不响应、H / L / Esc、弹层焦点锁与归还、只关最上层、
// 金色可见焦点（对比度 ≥4.5:1）、结算 / 终局 aria-live；中英文。
import { expect, test, type Page } from './fixtures';
import { cardEl, cashoutState, freshRound, nearlyDefeated, openWithSave } from './helpers';
import { newRun } from '../../src/engine/run';

const activeId = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute('data-testid') ?? document.activeElement?.tagName);
const pressedOf = async (page: Page, index: number) => page.getByTestId('hand').locator('.pcard').nth(index).getAttribute('aria-pressed');
const inDialog = (page: Page, id: string) => page.evaluate((d) => !!document.activeElement?.closest(`[data-testid="${d}"]`), id);
async function enterRound(page: Page): Promise<void> {
  await openWithSave(page, freshRound());
  await page.getByTestId('continue-run').click();
  await page.getByTestId('round-screen').waitFor();
  // 焦点从「继续」按钮落回页面（标题页已卸载）
  await expect.poll(() => activeId(page)).toBe('BODY');
}

/** WCAG 相对亮度与对比度 */
function contrast(a: number[], b: number[]): number {
  const lum = (c: number[]) => {
    const [r, g, bl] = c.map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (l1! + 0.05) / (l2! + 0.05);
}
const rgb = (s: string) => s.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number);

test.describe('v05-ux-polish · keyboard shortcuts', () => {
  test('in a round: 1–9/0 select cards, Enter plays, D discards, S toggles the sort', async ({ page }) => {
    await enterRound(page);
    await page.keyboard.press('1');
    await page.keyboard.press('2');
    await expect.poll(() => pressedOf(page, 0)).toBe('true');
    await expect.poll(() => pressedOf(page, 1)).toBe('true');
    await page.keyboard.press('1');
    await expect.poll(() => pressedOf(page, 0)).toBe('false');
    await page.keyboard.press('1');
    await expect.poll(() => pressedOf(page, 0)).toBe('true');
    // 只有 8 张手牌：第 10 张不存在，0 不出错
    await page.keyboard.press('0');
    await expect.poll(() => pressedOf(page, 0)).toBe('true');
    // Enter 出牌（焦点不在按钮上）
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('played-row')).toBeVisible();
    await expect(page.getByTestId('played-row')).toHaveCount(0, { timeout: 20000 });
    // D：无选择时不动；有选择时弃 1 张
    const before = Number(await page.getByTestId('discards-left').innerText());
    await page.keyboard.press('d');
    expect(Number(await page.getByTestId('discards-left').innerText())).toBe(before);
    await page.keyboard.press('1');
    await page.keyboard.press('d');
    await expect(page.getByTestId('discards-left')).toHaveText(String(before - 1));
    // S：切换排序
    const mode = await page.getByTestId('hand-sort').getAttribute('data-mode');
    await page.keyboard.press('s');
    await expect(page.getByTestId('hand-sort')).not.toHaveAttribute('data-mode', mode!);
    // 焦点在按钮上时 Enter 归按钮自己：排序只切一次（快捷键不重复处理）
    const mode2 = await page.getByTestId('hand-sort').getAttribute('data-mode');
    await page.getByTestId('hand-sort').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('hand-sort')).not.toHaveAttribute('data-mode', mode2!);
    await page.waitForTimeout(150);
    expect(await page.getByTestId('hand-sort').getAttribute('data-mode')).toBe(mode2 === 'rank' ? 'suit' : 'rank');
  });

  test('outside a round the game keys do nothing', async ({ page }) => {
    await openWithSave(page, newRun('KEYS'));
    await page.getByTestId('title-screen').waitFor();
    for (const key of ['1', '2', 'd', 's', 'Enter']) await page.keyboard.press(key);
    await expect(page.getByTestId('title-screen')).toBeVisible();
    await expect(page.getByTestId('round-screen')).toHaveCount(0);
    await expect(page.getByTestId('blind-select-screen')).toHaveCount(0);
    // 选盲页：数字键 / Enter / D / S 都不改变页面
    await page.getByTestId('continue-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    for (const key of ['1', '2', 'd', 's', 'Enter']) await page.keyboard.press(key);
    await expect(page.getByTestId('blind-select-screen')).toBeVisible();
    await expect(page.getByTestId('round-screen')).toHaveCount(0);
  });

  test('H opens the help, L the hand levels, Esc closes them; an open dialog blocks game keys', async ({ page }, testInfo) => {
    await enterRound(page);
    await page.keyboard.press('h');
    await expect(page.getByTestId('help-dialog')).toBeVisible();
    await expect(page.getByTestId('help-shortcuts')).toContainText('Enter');
    await expect(page.getByTestId('help-glossary')).toContainText('星蚀');
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/t7-help-${testInfo.project.name}.png` });
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('help-dialog')).toHaveCount(0);
    await page.keyboard.press('l');
    await expect(page.getByTestId('hand-levels')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('hand-levels')).toHaveCount(0);
    // 弹层打开时游戏快捷键不触发：数字键不选牌，H 不叠加
    await page.keyboard.press('h');
    await expect(page.getByTestId('help-dialog')).toBeVisible();
    await page.keyboard.press('1');
    await expect(page.getByTestId('help-dialog')).toBeVisible();
    await expect(page.getByTestId('help-dialog')).toHaveCount(1);
    await expect.poll(() => pressedOf(page, 0)).toBe('false');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('help-dialog')).toHaveCount(0);
    // 焦点在按钮上：H 不开帮助（按键归按钮）
    await page.getByTestId('hand-sort').focus();
    await page.keyboard.press('h');
    await expect(page.getByTestId('help-dialog')).toHaveCount(0);
  });
});

test.describe('v05-ux-polish · focus', () => {
  test('a dialog traps Tab / Shift+Tab and returns focus to its trigger; Esc closes only the top layer', async ({ page }) => {
    await openWithSave(page, freshRound());
    await page.getByTestId('title-screen').waitFor();
    await page.getByTestId('settings-open').click();
    await page.getByTestId('settings-dialog').waitFor();
    expect(await inDialog(page, 'settings-dialog')).toBe(true);
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab');
      expect(await inDialog(page, 'settings-dialog'), `Tab ${i}`).toBe(true);
    }
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Shift+Tab');
      expect(await inDialog(page, 'settings-dialog'), `Shift+Tab ${i}`).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('settings-dialog')).toHaveCount(0);
    await expect.poll(() => activeId(page)).toBe('settings-open');

    // 局内菜单 → 设置：Esc 只关设置，再按才关菜单
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await page.getByTestId('run-menu-open').click();
    await page.getByTestId('run-menu-settings').click();
    await page.getByTestId('settings-dialog').waitFor();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('settings-dialog')).toHaveCount(0);
    await expect(page.getByTestId('run-menu-resume')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('run-menu-resume')).toHaveCount(0);
    await expect.poll(() => activeId(page)).toBe('run-menu-open');
  });

  test('the keyboard focus ring is gold with ≥4.5:1 contrast, including on the light card faces', async ({ page }) => {
    await enterRound(page);
    const ringOf = (selector: string) =>
      page.evaluate((sel) => {
        const el = document.querySelector(sel) as HTMLElement;
        el.focus();
        const cs = getComputedStyle(el);
        return {
          visible: el.matches(':focus-visible'),
          color: cs.outlineColor,
          width: parseFloat(cs.outlineWidth),
          style: cs.outlineStyle,
          shadow: cs.boxShadow,
          bg: getComputedStyle(document.querySelector('.app')!).backgroundColor,
        };
      }, selector);
    await page.keyboard.press('Tab');
    const card = await ringOf('[data-face="5-clubs"]');
    expect(card.visible).toBe(true);
    expect(card.style).toBe('solid');
    expect(card.width).toBeGreaterThanOrEqual(2);
    expect(contrast(rgb(card.color), rgb(card.bg))).toBeGreaterThanOrEqual(4.5);
    // 浅色牌面外加一圈深色衬底（--ink），金环不直接贴着牌面（阴影有 120ms 过渡，轮询到过渡结束）
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.querySelector('[data-face="5-clubs"]')!).boxShadow))
      .toContain('rgb(18, 18, 58)');
    // v0.9 按钮文字规范（v09-button-text-layout B-14）：按钮焦点环改为随圆角的 box-shadow（不再用直角 outline）——
    // 量最外层 box-shadow 的颜色与扩散：宽 ≥3px、与页面底色对比 ≥4.5:1；outline 不再是焦点环
    const btn = await ringOf('[data-testid="hand-sort"]');
    expect(btn.visible).toBe(true);
    // Gate 2 NIT-1：outline 改为 3px 透明兜底（Windows 高对比度模式去掉 box-shadow 时键盘焦点仍可见）；常规模式可见的焦点环仍是 box-shadow
    expect(btn.style, '按钮 outline 透明兜底为 solid').toBe('solid');
    expect(btn.width, '按钮 outline 兜底宽 ≥3px').toBeGreaterThanOrEqual(3);
    expect(btn.color, '按钮 outline 透明（可见焦点环仍是 box-shadow）').toMatch(/^rgba\(\d+, \d+, \d+, 0\)$/);
    const parseLayers = (shadow: string) =>
      shadow === 'none'
        ? []
        : shadow
            .split(/,(?![^()]*\))/)
            .map((s) => s.trim().match(/^(rgba?\([^)]*\)|#[0-9a-f]+)\s+[-\d.]+px\s+[-\d.]+px\s+[-\d.]+px\s+([-\d.]+px)$/))
            .filter((m): m is RegExpMatchArray => !!m)
            .map((m) => ({ color: m[1]!, spread: parseFloat(m[2]!) }))
            .sort((a, b) => b.spread - a.spread);
    // 焦点环有过渡动画：轮询到最外层扩散稳定 ≥3px
    await expect.poll(async () => parseLayers(await page.evaluate(() => getComputedStyle(document.querySelector('[data-testid="hand-sort"]')!).boxShadow))[0]?.spread ?? 0, '焦点环过渡结束后宽度稳定').toBeGreaterThanOrEqual(3);
    const layers = parseLayers(await page.evaluate(() => getComputedStyle(document.querySelector('[data-testid="hand-sort"]')!).boxShadow));
    expect(layers[0]!.spread, '按钮焦点环宽 ≥3px').toBeGreaterThanOrEqual(3);
    expect(contrast(rgb(layers[0]!.color), rgb(btn.bg)), '按钮焦点环与页面底色对比 ≥4.5:1').toBeGreaterThanOrEqual(4.5);
  });

  test('cash-out and run-end results are announced politely', async ({ page }) => {
    await openWithSave(page, nearlyDefeated());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await cardEl(page, '2-clubs').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('outcome-continue').click(); // v06：停留不再自动进入，显式点「继续」
    await page.getByTestId('run-end').waitFor();
    await expect(page.getByTestId('run-end-result')).toHaveAttribute('aria-live', 'polite');
    await openWithSave(page, cashoutState(['stardust']));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('cashout-screen').waitFor();
    // 总额只宣告一次：结算页里恰好一个 live region（总额容器），polite
    const live = page.getByTestId('cashout-screen').locator('[aria-live]');
    await expect(live).toHaveCount(1);
    await expect(live).toHaveAttribute('aria-live', 'polite');
    await expect(live).toContainText((await page.getByTestId('cashout-total').innerText()).trim());
  });
});

test.describe('v05-ux-polish · keyboard (English)', () => {
  test.use({ locale: 'en-US' });
  test('the help dialog is in English and lists the shortcuts', async ({ page }) => {
    await openWithSave(page, freshRound());
    await page.getByTestId('title-screen').waitFor();
    await page.keyboard.press('h');
    await expect(page.getByTestId('help-dialog')).toBeVisible();
    await expect(page.getByTestId('help-dialog').locator('h2')).toHaveText('How to Play');
    await expect(page.getByTestId('help-shortcuts')).toContainText('Enter');
    await expect(page.getByTestId('help-glossary')).toContainText('Eclipse');
    expect(/[\u4e00-\u9fff]/.test(await page.getByTestId('help-dialog').innerText())).toBe(false);
  });
});
