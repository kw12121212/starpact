// v06-player-feedback · 任务 7：三项体验小修（ADDED v06-experience-fixes ①②③）。
// ① 帮助页牌型示例的花色是内联 SVG（不是 Unicode ♠/♣ 文本），深色底上四种花色对比度 ≥4.5:1；牌组查看同样达标。
// ② Linux 窄窗口英文长卡名：只在空格或软连字符处换行——任何单词都不会无连字符地被断开（360 / 390 / 1280，全部契符 + 星仪，按内容表遍历：v0.9 起 60 + 46）。
// ③ 首局引导第 1 步不再出现「左边 / on the left」。
import { expect, test, type Page } from '@playwright/test';
import { CONSUMABLES } from '../../src/content/consumables';
import { JOKERS } from '../../src/content/jokers';
import { CONSUMABLE_TEXT_EN, JOKER_TEXT_EN } from '../../src/i18n/content.en';
import { freshRound, openWithSave } from './helpers';
import { startNewRun } from './helpers';

async function openHelp(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByTestId('help-open').click();
  await page.getByTestId('help-dialog').waitFor();
}

for (const locale of ['zh-CN', 'en'] as const) {
  test.describe(`v06 · experience fixes (${locale})`, () => {
    test.use({ locale: locale === 'en' ? 'en-US' : 'zh-CN' });

    test('① help examples draw suits as inline SVG with ≥4.5:1 contrast; the deck viewer too', async ({ page }) => {
      await openHelp(page);
      const examples = page.getByTestId('help-hands').locator('.help-example');
      await expect(examples).toHaveCount(12);
      const raw = await examples.evaluateAll((els) => els.some((el) => /[♠♥♦♣]/.test(el.textContent ?? '')));
      expect(raw, '示例里不再有 Unicode 花色文本').toBe(false);
      const svgCount = await examples.locator('svg.suit-glyph').count();
      expect(svgCount, '每张示例牌的花色都是 SVG').toBe(60 - 1); // 60 张示例牌，五条里 1 张是星印 ★
      await expect(examples.locator('.example-star')).toHaveText('★');
      const ratios = await page.evaluate(() => {
        const bg = getComputedStyle(document.querySelector('[role="dialog"]')!).backgroundColor;
        const out: Record<string, number[]> = {};
        for (const g of Array.from(document.querySelectorAll<SVGElement>('.help-example svg.suit-glyph'))) {
          const suit = g.getAttribute('class')?.match(/suit-(spades|hearts|diamonds|clubs)/)?.[1] ?? '?';
          const rgb = getComputedStyle(g).color.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number);
          const lum = (c: number[]) => {
            const [r = 0, gg = 0, b = 0] = c.map((v) => {
              const s = v / 255;
              return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * r + 0.7152 * gg + 0.0722 * b;
          };
          const bgr = bg.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number);
          const [hi = 0, lo = 0] = [lum(rgb), lum(bgr)].sort((x, y) => y - x);
          (out[suit] ??= []).push((hi + 0.05) / (lo + 0.05));
        }
        return out;
      });
      for (const [suit, list] of Object.entries(ratios)) for (const r of list) expect(r!, `帮助示例 ${suit} 对比度 ≥4.5`).toBeGreaterThanOrEqual(4.5);
      expect(Object.keys(ratios).sort()).toEqual(['clubs', 'diamonds', 'hearts', 'spades']);
      // 牌组查看：花色 chip 的颜色对弹层底色同样达标
      await page.goto('/');
      await openWithSave(page, freshRound());
      await page.getByTestId('continue-run').click();
      await page.getByTestId('round-screen').waitFor();
      await page.getByTestId('deck-view-open').click();
      await page.getByTestId('deck-view').waitFor();
      const deck = await page.evaluate(() => {
        const root = document.querySelector('[data-testid="deck-view"]')!;
        const bg = getComputedStyle(root.querySelector('[role="dialog"]') ?? root).backgroundColor;
        const lum = (c: number[]) => {
          const [r = 0, gg = 0, b = 0] = c.map((v) => {
            const s = v / 255;
            return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * r + 0.7152 * gg + 0.0722 * b;
        };
        const bgr = bg.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number);
        const out: Record<string, number> = {};
        for (const el of Array.from(root.querySelectorAll<HTMLElement>('.deck-chip, .deck-suit'))) {
          const suit = (el.className.match(/suit-(spades|hearts|diamonds|clubs)/)?.[1] ?? '') as string;
          if (!suit || out[suit]) continue;
          const rgb = getComputedStyle(el).color.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number);
          const [hi = 0, lo = 0] = [lum(rgb), lum(bgr)].sort((x, y) => y - x);
          out[suit] = (hi + 0.05) / (lo + 0.05);
        }
        return out;
      });
      for (const [suit, r] of Object.entries(deck)) expect(r, `牌组查看 ${suit} 对比度 ≥4.5`).toBeGreaterThanOrEqual(4.5);
      expect(Object.keys(deck).sort()).toEqual(['clubs', 'diamonds', 'hearts', 'spades']);
    });

    test('③ the first-run guide step 1 matches the layout (no "left")', async ({ page }) => {
      await page.goto('/');
      await startNewRun(page);
      await page.getByTestId('blind-select-screen').waitFor();
      await page.getByTestId('onboarding').waitFor();
      const text = (await page.getByTestId('onboarding-text').innerText()).replace(/\s+/g, ' ');
      expect(text).not.toMatch(/左边|on the left/i);
      expect(text).toMatch(/目标|target/i);
      await expect(page.getByTestId('blind-info')).toHaveClass(/onboarding-highlight/);
    });
  });

  if (locale === 'en') {
  test.describe('v06 · experience fixes · English card names', () => {
    test.use({ locale: 'en-US' });

    test('② long English card names break only at spaces or soft hyphens — every Sigil and Instrument', async ({ page }, testInfo) => {
      const names = new Map<string, string>([
        ...JOKERS.map((j) => [j.id, JOKER_TEXT_EN[j.id as keyof typeof JOKER_TEXT_EN].name] as const),
        ...CONSUMABLES.map((c) => [c.id, CONSUMABLE_TEXT_EN[c.id as keyof typeof CONSUMABLE_TEXT_EN].name] as const),
      ]);
      const jokerIds = JOKERS.map((j) => j.id);
      const instIds = CONSUMABLES.map((c) => c.id);
      const batches = Math.max(Math.ceil(jokerIds.length / 6), Math.ceil(instIds.length / 3));
      const widths = testInfo.project.name === 'mobile' ? [390, 360] : [1280];
      for (const w of widths) {
        await page.setViewportSize({ width: w, height: testInfo.project.name === 'mobile' ? 844 : 800 });
        for (let b = 0; b < batches; b++) {
          const jokers = jokerIds.slice(b * 6, b * 6 + 6);
          const instruments = instIds.slice(b * 3, b * 3 + 3);
          const run = {
            ...freshRound(),
            vouchers: ['broad-pact' as const, 'instrument-voucher' as const],
            jokerLimit: 6,
            instrumentLimit: 3,
            jokers: jokers.map((id, i) => ({ uid: i + 1, id: id as never, disabled: i === 1, faceDown: false })),
            uidCounter: 6,
            instruments: instruments.map((id, i) => ({ uid: i + 1, id: id as never })),
            instrumentCounter: 3,
          };
          await openWithSave(page, run);
          await page.getByTestId('continue-run').click();
          await page.getByTestId('round-screen').waitFor();
          const problems = await page.evaluate((expected: Record<string, string>) => {
            const out: string[] = [];
            for (const card of Array.from(document.querySelectorAll<HTMLElement>('.jcard[data-testid]'))) {
              const id = card.dataset.testid ?? '?';
              const nameEl = card.querySelector<HTMLElement>('.jname');
              if (!nameEl) continue;
              const text = nameEl.textContent ?? '';
              const stripped = text.split('\u00AD').join('');
              const want = Object.values(expected).find((n) => n === stripped);
              if (!want) out.push(`${id}: 文本「${stripped}」不是任何名字`);
              // 单词内无连字符断词：按空格切词（软连字符留在词内），每个词的 Range 若跨行，词里必须有 U+00AD
              const node = nameEl.firstChild!;
              const full = node.textContent ?? '';
              let idx = 0;
              for (const word of full.split(' ')) {
                const start = full.indexOf(word, idx);
                idx = start + word.length;
                if (!word) continue;
                const range = document.createRange();
                range.setStart(node, start);
                range.setEnd(node, start + word.length);
                const lines = new Set(Array.from(range.getClientRects()).filter((r) => r.width > 0).map((r) => Math.round(r.top))).size;
                if (lines > 1 && !word.includes('\u00AD')) out.push(`${id}: 「${word.split('\u00AD').join('')}」在无连字符处被断成 ${lines} 行`);
              }
              const cs = getComputedStyle(nameEl);
              if (cs.hyphens !== 'manual' || cs.overflowWrap !== 'normal') out.push(`${id}: 换行规则 ${cs.hyphens}/${cs.overflowWrap}`);
              if (nameEl.scrollWidth > nameEl.clientWidth + 1 || nameEl.scrollHeight > nameEl.clientHeight + 1) out.push(`${id}: 名字被裁切`);
            }
            return out;
          }, Object.fromEntries(names));
          expect(problems, `${w}px 第 ${b + 1} 批`).toEqual([]);
          await page.goto('/');
        }
      }
    });
  });
  }
}
