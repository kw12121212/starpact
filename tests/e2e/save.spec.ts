// 存档：刷新续玩、商店刷新恢复、存档码导出导入往返、损坏回退备份提示
import { expect, test } from '@playwright/test';
import { encodeSaveCode } from '../../src/platform/saveCode';
import { freshRound, openWithSave, shopState, cardEl } from './helpers';
import { openWithLegacySave, v1Run } from './helpers';

test.describe('save and resume', () => {
  test('reload mid-round keeps score, hand and counts', async ({ page }) => {
    await openWithSave(page, freshRound());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await expect(page.getByTestId('score-total')).toHaveText('40');
    const handBefore = await page.locator('[data-testid^="card-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')));
    const seedBefore = await page.getByTestId('seed').innerText();

    await page.reload();
    await page.getByTestId('title-screen').waitFor();
    await expect(page.getByTestId('continue-run')).toBeVisible();
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await expect(page.getByTestId('score-total')).toHaveText('40');
    await expect(page.getByTestId('hands-left')).toHaveText('3');
    const handAfter = await page.locator('[data-testid^="card-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')));
    expect(handAfter).toEqual(handBefore);
    await expect(page.getByTestId('seed')).toHaveText(seedBefore);
  });

  test('shop reload restores offers, money and reroll price', async ({ page }) => {
    const shop = shopState(12, ['stardust']);
    await openWithSave(page, shop);
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    const offersBefore = await page.getByTestId('shop-offers').innerText();
    await page.getByTestId('reroll-shop').click();
    await expect(page.getByTestId('reroll-shop')).toContainText('$6');
    expect(await page.getByTestId('money').innerText()).toContain('$7');

    await page.reload();
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await expect(page.getByTestId('money')).toContainText('$7');
    await expect(page.getByTestId('reroll-shop')).toContainText('$6');
    expect(await page.getByTestId('shop-offers').innerText()).not.toBe(offersBefore);
  });

  test('v0.1.0 local save migrates to v2 on first read: play continues and v1 keys are removed', async ({ page }) => {
    await openWithLegacySave(page, v1Run());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await expect(page.getByTestId('money')).toContainText('$9');
    await expect(page.getByTestId('shop-slot-0')).toHaveAttribute('data-sold', 'true');
    await expect(page.getByTestId('shop-buy-1')).toBeEnabled();
    // v0.1.0 没有星匣位：迁移时补出 2 个
    await expect(page.locator('[data-testid^="casket-slot-"]')).toHaveCount(2);
    const keys = await page.evaluate(() => ({
      v3: localStorage.getItem('starpact:save:v3'), v2: localStorage.getItem('starpact:save:v2'),
      v1: localStorage.getItem('starpact:save:v1'),
      v1Backup: localStorage.getItem('starpact:save:v1:backup'),
    }));
    expect(keys.v1).toBeNull();
    expect(keys.v1Backup).toBeNull();
    expect(JSON.parse(keys.v3 ?? 'null')?.version).toBe(3);
    expect(keys.v2).toBeNull();
    // 迁移后的对局能继续玩，并以 v3 再保存
    await expect(page.getByTestId('reroll-shop')).toContainText('$6');
    await page.getByTestId('reroll-shop').click();
    await expect(page.getByTestId('money')).toContainText('$3');
    await page.reload();
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await expect(page.getByTestId('money')).toContainText('$3');
    await expect(page.locator('[data-testid^="casket-slot-"]')).toHaveCount(2);
  });

  test('save code export, wipe and import restores the same run', async ({ page }) => {
    const shop = shopState(12, ['stardust']);
    await openWithSave(page, shop);
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await page.reload();
    await page.getByTestId('title-screen').waitFor();

    await page.getByTestId('export-save').click();
    const code = (await page.getByTestId('save-code-text').inputValue()).trim();
    expect(code).toMatch(/^STARPACT1:[A-Za-z0-9+/]+=*$/);
    await page.getByTestId('modal-close').click();

    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.getByTestId('title-screen').waitFor();
    await expect(page.getByTestId('continue-run')).toHaveCount(0);

    await page.getByTestId('import-save').click();
    await expect(page.getByTestId('do-import')).toBeDisabled();
    await page.getByTestId('import-code-text').fill(code);
    await page.getByTestId('do-import').click();
    await page.getByTestId('shop-screen').waitFor();
    await expect(page.getByTestId('money')).toContainText('$12');
    await expect(page.getByTestId('joker-1')).toBeVisible();
  });

  test('invalid save codes are rejected without touching the current save', async ({ page }) => {
    const shop = shopState(12, ['stardust']);
    await openWithSave(page, shop);
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await page.reload();
    await page.getByTestId('title-screen').waitFor();
    const before = await page.evaluate(() => localStorage.getItem('starpact:save:v3'));
    await page.getByTestId('import-save').click();
    for (const bad of ['', 'WRONG1:abc', 'STARPACT1:not*valid', `STARPACT1:${btoa('not json')}`, encodeSaveCode({ schema: 'starpact-save', version: 99 as never, run: null as never })]) {
      if (bad) await page.getByTestId('import-code-text').fill(bad);
      if (!bad) {
        await expect(page.getByTestId('do-import')).toBeDisabled();
        continue;
      }
      await page.getByTestId('do-import').click();
      await expect(page.getByTestId('save-code-dialog').locator('[role="alert"]')).toBeVisible();
    }
    await page.getByTestId('modal-close').click();
    expect(await page.evaluate(() => localStorage.getItem('starpact:save:v3'))).toBe(before);
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await expect(page.getByTestId('money')).toContainText('$12');
  });

  test('corrupt main save falls back to the backup with a notice', async ({ page, context }) => {
    await openWithSave(page, freshRound());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    // 再保存一次（出一张牌）让备份槽有上一份有效档
    await cardEl(page, '2-clubs').click();
    await page.getByTestId('play-hand').click();
    await expect(page.getByTestId('hands-left')).toHaveText('3');
    const backup = await page.evaluate(() => localStorage.getItem('starpact:save:v3:backup'));
    expect(backup).toBeTruthy();
    // 关掉应用后再损坏主档（真实损坏发生在应用未运行时；页面卸载前会自动保存）
    await page.close();
    const next = await context.newPage();
    await next.addInitScript((b) => {
      localStorage.setItem('starpact:save:v3', '{broken');
      localStorage.setItem('starpact:save:v3:backup', b as string);
    }, backup);
    await next.goto('/');
    await next.getByTestId('title-screen').waitFor();
    await expect(next.getByTestId('load-message')).toContainText('备份');
    await next.getByTestId('continue-run').click();
    await next.getByTestId('round-screen').waitFor();
    // 备份是出牌前的那份
    await expect(next.getByTestId('hands-left')).toHaveText('4');
  });

  test('reloading with a live save keeps the run (pagehide autosave)', async ({ page }) => {
    await openWithSave(page, freshRound());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await page.reload();
    await page.getByTestId('title-screen').waitFor();
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await expect(page.getByTestId('score-total')).toHaveText('40');
  });

  test('both slots corrupt: no continue, no silent wipe', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.setItem('starpact:save:v3', 'junk-a');
      localStorage.setItem('starpact:save:v3:backup', 'junk-b');
    });
    await page.reload();
    await page.getByTestId('title-screen').waitFor();
    await expect(page.getByTestId('continue-run')).toHaveCount(0);
    await expect(page.getByTestId('load-message')).toContainText('存档损坏');
    expect(await page.evaluate(() => localStorage.getItem('starpact:save:v3'))).toBe('junk-a');
  });
});
