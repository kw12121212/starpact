// v06-player-feedback · 任务 2：帮助新增「契符（星契卡）」节与全部契符一览（ADDED v06-sigil-help-section）。
// zh-CN / English × 1280×800 / 390×844：节标题、同指句、全部行（从内容表派生；v0.7 起 44 行，v0.9 起 60 行）、抽检名称 + 效果、稀有度分组 31/20/9、可滚动到末尾。
import { expect, test, type Page } from '@playwright/test';

const SECTION = 'help-sigils';
const rows = (page: Page) => page.locator(`[data-testid="${SECTION}"] [data-sigil]`);

async function openHelp(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByTestId('help-open').click();
  await page.getByTestId('help-dialog').waitFor();
}

const expects: Record<string, { title: string; alias: string[]; stardust: string[]; zenith: string[]; groups: string[]; rarityLine: string[] }> = {
  'zh-CN': {
    title: '契符（星契卡）',
    alias: ['星契卡', '同指', '星契商店'],
    stardust: ['星屑', '+4 倍率'],
    zenith: ['元辰', '+35 筹码'],
    groups: ['普通', '少见', '稀有'],
    rarityLine: ['普通 31 张', '少见 20 张', '稀有 9 张', '共 60 张'],
  },
  en: {
    title: 'Pact Sigils (Sigils)',
    alias: ['Pact Sigils', 'same cards', 'Starpact Shop'],
    stardust: ['Stardust', '+4 Mult'],
    zenith: ['Zenith', '+35 Chips'],
    groups: ['Common', 'Uncommon', 'Rare'],
    rarityLine: ['31 Common', '20 Uncommon', '9 Rare', '60 in all'],
  },
};

for (const locale of ['zh-CN', 'en'] as const) {
  test.describe(`v06 · help sigil section (${locale})`, () => {
    test.use({ locale: locale === 'en' ? 'en-US' : 'zh-CN' });

    test('the Pact Sigils section explains the rules and lists all 60 Sigils by rarity (v0.9)', async ({ page }, testInfo) => {
      const e = expects[locale]!;
      await openHelp(page);
      const section = page.getByTestId(SECTION);
      await expect(section.locator('h3')).toHaveText(e.title);
      const alias = (await page.getByTestId('help-sigil-alias').innerText()).replace(/\s+/g, ' ');
      for (const word of e.alias) expect(alias, alias).toContain(word);
      // 旧内容仍在（不删旧 testid）
      await expect(page.getByTestId('help-basics')).toBeVisible();
      await expect(page.getByTestId('help-hands')).toBeVisible();
      await expect(page.getByTestId('help-glossary')).toBeVisible();
      // 60 行（v0.7 起 44 行，v0.9 扩充到 60），全部有名称与效果
      await expect(rows(page)).toHaveCount(60);
      const blank = await rows(page).evaluateAll((els) => els.filter((el) => {
        const name = (el.querySelector('.sigil-name')?.textContent ?? '').trim();
        const desc = (el.querySelector('.sigil-desc')?.textContent ?? '').trim();
        return name === '' || desc === '';
      }).length);
      expect(blank, '每张都有名称与效果文本').toBe(0);
      // 抽检：星屑 +4 倍率 / Stardust +4 Mult
      const stardust = (await page.locator('[data-sigil="stardust"]').innerText()).replace(/\s+/g, ' ');
      for (const word of e.stardust) expect(stardust, stardust).toContain(word);
      // 抽检 v0.9 新契符：元辰 +35 筹码 / Zenith +35 Chips
      const zenith = (await page.locator('[data-sigil="zenith"]').innerText()).replace(/\s+/g, ' ');
      for (const word of e.zenith) expect(zenith, zenith).toContain(word);
      // 分组：普通 31 / 少见 20 / 稀有 9
      const groups = page.locator('[data-testid="help-sigil-list"] [data-rarity]');
      await expect(groups).toHaveCount(3);
      await expect(groups.nth(0)).toHaveAttribute('data-rarity', 'common');
      await expect(groups.nth(0)).toHaveAttribute('data-count', '31');
      await expect(groups.nth(1)).toHaveAttribute('data-rarity', 'uncommon');
      await expect(groups.nth(1)).toHaveAttribute('data-count', '20');
      await expect(groups.nth(2)).toHaveAttribute('data-rarity', 'rare');
      await expect(groups.nth(2)).toHaveAttribute('data-count', '9');
      for (const [i, label] of e.groups.entries()) await expect(groups.nth(i).locator('h5')).toContainText(label);
      expect(await groups.nth(0).locator('[data-sigil]').count()).toBe(31);
      expect(await groups.nth(1).locator('[data-sigil]').count()).toBe(20);
      expect(await groups.nth(2).locator('[data-sigil]').count()).toBe(9);
      const rarityLine = (await page.getByTestId('help-sigil-rarity-line').innerText()).replace(/\s+/g, ' ');
      for (const word of e.rarityLine) expect(rarityLine, rarityLine).toContain(word);
      if (process.env.SP_SHOT_DIR) {
        await page.getByTestId('help-sigil-list').scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/v06-help-sigils-${locale}-${testInfo.project.name}.png` });
      }
    });

    test('the list scrolls to its end inside the dialog without horizontal overflow', async ({ page }) => {
      await openHelp(page);
      const last = rows(page).last();
      await last.scrollIntoViewIfNeeded();
      const inView = await last.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const m = el.closest('[role="dialog"]')!.getBoundingClientRect();
        return r.top >= m.top - 1 && r.bottom <= m.bottom + 1 && r.left >= m.left - 1 && r.right <= m.right + 1;
      });
      expect(inView, '最后一行滚到弹层可视区内').toBe(true);
      const overflow = await page.getByTestId('help-dialog').evaluate((el) => el.scrollWidth > el.clientWidth + 1);
      expect(overflow, '弹层无横向溢出').toBe(false);
    });
  });
}
