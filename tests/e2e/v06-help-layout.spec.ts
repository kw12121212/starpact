// v06-player-feedback · 任务 3：帮助 / 术语版式重做（ADDED v06-help-in-run-and-layout 的版式部分）。
// 目录（help-nav）+ 内容区（help-content）：桌面两栏（左目录、右内容）、手机单列可折叠；点目录跳到分区；术语卡片式；
// 旧内容与旧 testid 全部保留；双视口 × 双语无横向溢出；焦点锁、关闭 ≥44、焦点归还。
import { expect, test, type Page } from '@playwright/test';

const SECTIONS = ['basics', 'hands', 'marks', 'sigils', 'economy', 'shortcuts', 'glossary'] as const;
type Section = (typeof SECTIONS)[number];
const LABELS: Record<string, string[]> = {
  'zh-CN': ['核心循环与计分', '12 种牌型', '6 种附魔与 3 种星印', '契符（星契卡）', '星币与利息', '快捷键', '术语速查'],
  en: ['Core loop and scoring', 'The 12 hand types', '6 Enchantments and 3 Star Marks', 'Pact Sigils (Sigils)', 'Coins and interest', 'Shortcuts', 'Glossary'],
};

async function openHelp(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByTestId('help-open').click();
  await page.getByTestId('help-dialog').waitFor();
}

/** 手机上目录默认折叠：需要时先展开 */
async function expandNavIfNeeded(page: Page): Promise<void> {
  const toggle = page.getByTestId('help-nav-toggle');
  if (await toggle.isVisible() && (await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click();
}

/** 分区顶部已滚进弹层可视区 */
async function sectionTopInView(page: Page, id: Section): Promise<boolean> {
  return page.evaluate((secId) => {
    const sec = document.getElementById(`help-sec-${secId}`)!;
    const s = sec.getBoundingClientRect();
    const m = sec.closest('[role="dialog"]')!.getBoundingClientRect();
    return s.top >= m.top - 1 && s.top < m.bottom - 20 && s.left >= m.left - 1 && s.right <= m.right + 1;
  }, id);
}

for (const locale of ['zh-CN', 'en'] as const) {
  test.describe(`v06 · help layout (${locale})`, () => {
    test.use({ locale: locale === 'en' ? 'en-US' : 'zh-CN' });

    test('the directory lists the seven sections in order and each jump brings its section into view', async ({ page }, testInfo) => {
      await openHelp(page);
      const nav = page.getByTestId('help-nav');
      await expect(nav).toBeVisible();
      await expandNavIfNeeded(page);
      const links = page.getByTestId('help-nav-list').locator('button');
      await expect(links).toHaveCount(7);
      for (const [i, label] of LABELS[locale]!.entries()) await expect(links.nth(i)).toContainText(label);
      for (const id of SECTIONS) {
        await expandNavIfNeeded(page);
        await page.getByTestId(`help-nav-${id}`).click();
        await expect.poll(() => sectionTopInView(page, id), `目录跳转后 ${id} 顶部在弹层可视区内`).toBe(true);
      }
      if (process.env.SP_SHOT_DIR) {
        await expandNavIfNeeded(page);
        await page.getByTestId('help-nav-basics').click();
        await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/v06-help-layout-${locale}-${testInfo.project.name}.png` });
      }
    });

    test('desktop uses two columns; the phone is one column with a collapsible directory', async ({ page }) => {
      await openHelp(page);
      const nav = (await page.getByTestId('help-nav').boundingBox())!;
      const content = (await page.getByTestId('help-content').boundingBox())!;
      const toggle = page.getByTestId('help-nav-toggle');
      if (test.info().project.name === 'mobile') {
        expect(nav.y + nav.height, '目录在内容区之上（单列）').toBeLessThanOrEqual(content.y + 1);
        await expect(toggle).toBeVisible();
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await expect(page.getByTestId('help-nav-list')).toHaveCount(0);
        await toggle.click();
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        await expect(page.getByTestId('help-nav-list')).toBeVisible();
        await page.getByTestId('help-nav-glossary').click();
        await expect(toggle, '跳转后目录收回').toHaveAttribute('aria-expanded', 'false');
        await expect(page.getByTestId('help-nav-list')).toHaveCount(0);
        await expect.poll(() => sectionTopInView(page, 'glossary')).toBe(true);
      } else {
        expect(nav.x + nav.width, '目录在内容区左侧（两栏）').toBeLessThanOrEqual(content.x + 1);
        await expect(toggle).toBeHidden();
        await expect(page.getByTestId('help-nav-list')).toBeVisible();
        await page.getByTestId('help-nav-glossary').click();
        await expect.poll(() => sectionTopInView(page, 'glossary')).toBe(true);
        // 目录常驻：跳转后仍可见、仍在左侧
        const nav2 = (await page.getByTestId('help-nav').boundingBox())!;
        expect(nav2.x + nav2.width).toBeLessThanOrEqual(content.x + 1);
        await expect(page.getByTestId('help-nav-list')).toBeVisible();
      }
    });

    test('no horizontal overflow, glossary cards, tables keep their headers, all legacy content stays', async ({ page }) => {
      await openHelp(page);
      for (const id of ['help-dialog', 'help-content']) {
        const over = await page.getByTestId(id).evaluate((el) => el.scrollWidth > el.clientWidth + 1);
        expect(over, `${id} 无横向溢出`).toBe(false);
      }
      const pageOver = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      expect(pageOver).toBe(false);
      const cards = page.getByTestId('help-glossary').locator('.gloss-card');
      await expect(cards).toHaveCount(10);
      const painted = await cards.evaluateAll((els) => els.every((el) => getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)' && el.querySelector('dt') && el.querySelector('dd')));
      expect(painted, '术语卡片有底色且含名称 + 说明').toBe(true);
      await expect(page.getByTestId('help-hands').locator('th[scope="row"]')).toHaveCount(12);
      // 表格清晰：数值 / 示例单元格都不溢出；手机上 5 张示例牌一行放下（固定列宽），桌面随内容宽
      const cells = await page.getByTestId('help-hands').evaluate((table) =>
        Array.from(table.querySelectorAll('tr')).map((row) => {
          const num = row.querySelector('.num') as HTMLElement;
          const ex = row.querySelector('.help-example') as HTMLElement;
          const r = document.createRange();
          r.selectNodeContents(ex);
          // v06 起示例是内联 SVG 花色 + 文本 span：按行顶去重计行数（每个内联盒各算一段）
          const tops = new Set(Array.from(r.getClientRects()).map((cr) => Math.round(cr.top / 4)));
          return { numOver: num.scrollWidth > num.clientWidth + 1, exOver: ex.scrollWidth > ex.clientWidth + 1, lines: tops.size };
        }),
      );
      expect(cells.every((c) => !c.numOver && !c.exOver), JSON.stringify(cells)).toBe(true);
      if (test.info().project.name === 'mobile') expect(cells.every((c) => c.lines === 1), '手机：每种牌型的示例一行').toBe(true);
      await expect(page.getByTestId('help-marks').locator('th[scope="row"]')).toHaveCount(9);
      await expect(page.getByTestId('help-shortcuts').locator('th[scope="row"]')).toHaveCount(7);
      // 旧内容与旧 testid
      await expect(page.getByTestId('help-basics')).toBeVisible();
      await expect(page.getByTestId('help-scoring')).toContainText(locale === 'en' ? 'Chips × Mult' : '筹码 × 倍率');
      // v06：帮助内并入「提示说明」（review1 MUST）：对局页的提示开关、按基础值、只作参考不改选中 / 出牌 / 存档
      const helpHint = page.getByTestId('help-basics').getByTestId('help-hint');
      await expect(helpHint).toBeVisible();
      const hintText = (await helpHint.innerText()).replace(/\s+/g, ' ');
      if (locale === 'en') {
        expect(hintText).toMatch(/\bHint\b/);
        expect(hintText).toMatch(/base values/);
        expect(hintText).toMatch(/save/);
      } else {
        expect(hintText).toContain('提示');
        expect(hintText).toContain('基础值');
        expect(hintText).toContain('存档');
      }
      await expect(page.getByTestId('help-hands').locator('tr[data-hand="flush-five"]')).toContainText('160 × 16');
      await expect(page.getByTestId('help-economy')).toContainText(locale === 'en' ? 'interest' : '利息');
      await expect(page.getByTestId('help-sigils').locator('[data-sigil]')).toHaveCount(60); // v0.7 起 44 张，v0.9 扩充到 60 张
      // v0.9 worked examples：sigils 分区有元辰示例、basics 分区有墨蚀示例（不新增分区）
      await expect(page.getByTestId('help-examples-sigils').getByTestId('help-example-sigil-zenith-ace')).toHaveCount(1);
      await expect(page.getByTestId('help-examples-basics').getByTestId('help-example-eclipse-ink-eclipse')).toHaveCount(1);
    });

    test('close button ≥44, Tab stays inside, Esc closes and returns focus to the opener', async ({ page }) => {
      await openHelp(page);
      const close = (await page.getByTestId('modal-close').boundingBox())!;
      expect(Math.min(close.width, close.height)).toBeGreaterThanOrEqual(44);
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press('Tab');
        const inside = await page.evaluate(() => !!document.activeElement?.closest('[data-testid="help-dialog"]'));
        expect(inside, `第 ${i + 1} 次 Tab 仍在弹层内`).toBe(true);
      }
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('help-dialog')).toHaveCount(0);
      await expect(page.getByTestId('help-open')).toBeFocused();
    });
  });
}
