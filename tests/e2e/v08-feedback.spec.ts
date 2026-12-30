// [req:player-experience#v08-help-onboarding-and-feedback] [req:player-experience#v05-ux-polish-p2-polish]
// [req:player-experience#v05-ux-polish-settlement-recap] [req:player-experience#star-casket-open-screen]
// [req:player-experience#v05-ux-polish-help-and-onboarding] [req:player-experience#v05-in-run-menu]
// v0.8-player-experience-and-mobile-layout · 任务 2：帮助 / 引导 / 菜单 / 反馈的真实行为验证（V8-07/08/09/10/15/16/21/24/25/27/33）。
import { expect, test, type Page } from '@playwright/test';
import { cardEl, cashoutState, claimCashoutUi, freshRound, nearlyDefeated, nearlyVictorious, openWithSave, readSettings, shopWith, startNewRun, withHand } from './helpers';
import { HAND } from './helpers';

const mobile = (name: string) => name !== 'mobile';

async function enter(page: Page, run: ReturnType<typeof freshRound>, screen = 'round-screen'): Promise<void> {
  await openWithSave(page, run);
  await page.getByTestId('continue-run').click();
  await page.getByTestId(screen).waitFor();
}

/** 首次玩家：新游戏（v0.8：先开牌组 / 难度面板，确认开局）→ 选盲页出现引导 */
async function startFirstRun(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByTestId('title-screen').waitFor();
  await startNewRun(page);
  await page.getByTestId('blind-select-screen').waitFor();
  await page.getByTestId('onboarding').waitFor();
}

const overlap = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
  a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;

test.describe('v0.8 · 对局页反馈', () => {
  test('V8-16 / V8-25：选满 5 张不提示、占位提示隐藏；点第 6 张才轻提示并在 ~1.5 秒消失', async ({ page }) => {
    await enter(page, withHand(freshRound(), HAND));
    // fix-v08-reverify N-04：第一手还没出牌时，提示行显示的是首次对局提示（不再是「点击手牌选择」）
    await expect(page.getByTestId('first-hand-tip')).toBeVisible();
    const five = ['5-clubs', '5-diamonds', '3-spades', '2-hearts', '9-clubs'];
    for (const f of five) await cardEl(page, f).click();
    await expect(page.getByTestId('selected-count')).toHaveText('5/5');
    await expect(page.getByTestId('selection-hint'), '选满 5 张不提示').toHaveCount(0);
    await expect(page.getByTestId('breakdown'), '已选牌后不再提示「点击手牌选择」').not.toContainText('点击手牌选择');
    await cardEl(page, 'J-diamonds').click();
    await expect(page.getByTestId('selection-hint'), '第 6 张才提示').toBeVisible();
    await expect(page.getByTestId('selected-count')).toHaveText('5/5');
    await expect(page.getByTestId('selection-hint')).toHaveCount(0, { timeout: 2500 });
    await expect(page.getByTestId('selection-hint'), '提示期间与之后都不占文档流、不阻断').toHaveCount(0);
  });

  test('V8-27 / N-03 / N-04：首次对局提示在手牌上方的提示行里、不压牌；选第一张牌后即隐藏且整排手牌不上移；首次出牌后由上一手明细替代，不写存档 / 设置', async ({ page }) => {
    await enter(page, withHand(freshRound(), HAND));
    const tip = page.getByTestId('first-hand-tip');
    await expect(tip).toBeVisible();
    expect(await tip.evaluate((el) => getComputedStyle(el).pointerEvents), '不可点、不阻断').toBe('none');
    // N-04：提示条不压任何一张手牌（桌面 1280 与手机 390）
    const tb = (await tip.boundingBox())!;
    const cards = await page.locator('[data-testid="hand"] .pcard').evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; }));
    for (const c of cards) expect(overlap(tb, c), '提示条不压手牌').toBe(false);
    // 手牌行（容器）的顶边：选中的牌会抬起 5px，所以量容器不量单张
    const rowTop = () => page.evaluate(() => Math.round(document.querySelector('[data-testid="hand"]')!.getBoundingClientRect().top * 10) / 10);
    const before = await rowTop();
    // 下方手牌仍可点（提示不拦截）
    await cardEl(page, '5-clubs').click();
    await expect(page.getByTestId('selected-count')).toHaveText('1/5');
    await expect(tip, 'N-04：选牌后即隐藏').toHaveCount(0);
    // N-03：提示文字消失后那一行不塌陷，整排手牌不上移
    const after = await rowTop();
    expect(Math.abs(after - before), `选第一张牌时手牌行不上移（${before} → ${after}）`).toBeLessThanOrEqual(1);
    await expect(page.getByTestId('breakdown'), '已选牌后不再提示「点击手牌选择」').not.toContainText('点击手牌选择');
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await expect(page.getByTestId('outcome-banner').or(page.locator('[data-testid="last-score"]')).first()).toBeVisible();
    await expect(tip, '首次出牌后不再出现').toHaveCount(0);
    // 引导状态不进对局存档、不进设置
    const save = await page.evaluate(() => JSON.parse(localStorage.getItem('starpact:save:v3') ?? '{}'));
    expect(JSON.stringify(save)).not.toContain('firstHandTip');
    expect(JSON.stringify(await readSettings(page))).not.toContain('firstHandTip');
  });

  test('V8-21：提示面板首行给出当前累计分 / 目标 / 还差 N 分', async ({ page }, testInfo) => {
    test.skip(mobile(testInfo.project.name));
    await enter(page, withHand(freshRound(), HAND));
    const target = (await page.getByTestId('target-score').innerText()).replace(/[^0-9]/g, '');
    await page.getByTestId('hint-toggle').click();
    const gap = page.getByTestId('hint-score-gap');
    await expect(gap).toBeVisible();
    await expect(gap).toContainText(target);
    await expect(gap).toContainText('0');
    await expect(gap).toContainText(/还差/);
    expect(await page.evaluate(() => document.querySelector('[data-testid="hint-panel"]')!.getBoundingClientRect().top >= 0), '面板在视口内').toBe(true);
  });
});

test.describe('v0.8 · 商店开匣 / 结算 / 失败停留菜单', () => {
  test('V8-15：开匣「选择」是主按钮、「跳过」次要且需二次确认；取消不丢星匣', async ({ page }) => {
    await openWithSave(page, shopWith([{ kind: 'joker', jokerId: 'stardust' }, { kind: 'orbit', consumableId: 'lone-star' }], [{ type: 'orbit', size: 'small' }, { type: 'joker', size: 'small' }]));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('casket-buy-0').click();
    await page.getByTestId('pack-screen').waitFor();
    const selects = page.locator('[data-testid^="pack-option-"] button');
    expect(await selects.count()).toBe(3);
    for (const b of await selects.all()) await expect(b).toHaveClass(/btn-primary/);
    await expect(page.getByTestId('pack-skip'), '跳过不是主按钮').not.toHaveClass(/btn-primary/);
    await page.getByTestId('pack-skip').click();
    await expect(page.getByTestId('pack-skip-cancel'), '第一次点只进入确认态').toBeVisible();
    await expect(page.getByTestId('pack-screen'), '未确认前不跳过').toBeVisible();
    await expect(page.getByTestId('pack-skip-hint')).toBeVisible();
    await page.getByTestId('pack-skip-cancel').click();
    await expect(page.getByTestId('pack-skip-cancel')).toHaveCount(0);
    await expect(page.getByTestId('pack-screen'), '取消后仍在开匣页').toBeVisible();
    await page.getByTestId('pack-skip').click();
    await page.getByTestId('pack-skip').click();
    await expect(page.getByTestId('pack-screen')).toHaveCount(0);
    await expect(page.getByTestId('shop-screen')).toBeVisible();
  });

  test('V8-24：结算主按钮从首帧就是「确认并进入商店」；第一下只补完逐行显示，第二下才入账进入商店', async ({ page }) => {
    await enter(page, cashoutState([]), 'cashout-screen');
    const confirm = page.getByTestId('cashout-confirm');
    await expect(confirm).toHaveText('确认并进入商店');
    await expect(page.getByTestId('cashout-screen')).toHaveAttribute('data-rows-shown', /^[0-3]$/);
    await expect(confirm).toHaveAttribute('data-action', 'reveal');
    const totalBefore = await page.getByTestId('cashout-total').innerText();
    await confirm.click();
    await expect(page.getByTestId('cashout-screen'), '第一下不离开').toBeVisible();
    await expect(confirm).toHaveAttribute('data-action', 'claim');
    await expect(page.getByTestId('cashout-total'), '金额不变').toHaveText(totalBefore);
    await confirm.click();
    await page.getByTestId('shop-screen').waitFor();
  });

  test('V8-10：失败停留的局内菜单没有「已保存」提示、导出禁用并说明本局已结束；返回标题可用', async ({ page }) => {
    await openWithSave(page, nearlyDefeated());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await cardEl(page, '2-clubs').click();
    await page.getByTestId('play-hand').click();
    await expect(page.getByTestId('outcome-continue')).toBeVisible();
    await page.getByTestId('run-menu-open').click();
    await expect(page.getByTestId('run-menu')).toBeVisible();
    await expect(page.getByTestId('run-menu-back-title-hint')).not.toContainText('已自动保存');
    await expect(page.getByTestId('run-menu-back-title-hint')).toContainText('本局已结束');
    await expect(page.getByTestId('run-menu-back-title'), '返回按钮不再写「保存并返回标题」').toHaveText('返回标题');
    await expect(page.getByTestId('run-menu-export')).toBeDisabled();
    await expect(page.getByTestId('run-menu-export')).toContainText('本局已结束');
    await expect(page.getByTestId('run-menu-abandon'), 'N-07：本局已结束，不再提供「放弃本局」').toHaveCount(0);
    await page.getByTestId('run-menu-back-title').click();
    await page.getByTestId('title-screen').waitFor();
    await expect(page.getByTestId('continue-run'), '失败局没有可继续的存档').toHaveCount(0);
  });

  test('V8-10 / N-07：进行中与胜利停留（存档有效）的菜单返回按钮仍是「保存并返回标题」，导出可用、提示已自动保存、「放弃本局」保留', async ({ page }) => {
    await enter(page, withHand(freshRound(), HAND));
    await page.getByTestId('run-menu-open').click();
    await expect(page.getByTestId('run-menu-back-title')).toHaveText('保存并返回标题');
    await expect(page.getByTestId('run-menu-export')).toBeEnabled();
    await expect(page.getByTestId('run-menu-back-title-hint')).toContainText('已自动保存');
    await expect(page.getByTestId('run-menu-abandon'), '进行中：放弃本局保留').toBeVisible();
    await page.getByTestId('run-menu-resume').click();
    await expect(page.getByTestId('run-menu')).toHaveCount(0);
    // 胜利停留（最后一手的演出快照还挂着，活动存档保留）：同样保持保存类文案
    await openWithSave(page, nearlyVictorious());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await expect(page.getByTestId('outcome-continue')).toBeVisible();
    await page.getByTestId('run-menu-open').click();
    await expect(page.getByTestId('run-menu-back-title')).toHaveText('保存并返回标题');
    await expect(page.getByTestId('run-menu-export')).toBeEnabled();
    await expect(page.getByTestId('run-menu-back-title-hint')).toContainText('已自动保存');
    await expect(page.getByTestId('run-menu-abandon'), '胜利停留：放弃本局保留').toBeVisible();
  });
});

test.describe('v0.8 · 帮助与引导', () => {
  test('V8-07：帮助弹层滚到任意位置，标题与关闭键（≥44）仍可见可点，关闭后回原界面', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('title-screen').waitFor();
    await page.getByTestId('help-open').click();
    await page.getByTestId('help-dialog').waitFor();
    await page.evaluate(() => document.querySelectorAll('details.help-ex').forEach((d) => d.setAttribute('open', '')));
    // 手机：弹层整体滚动；桌面：内容区滚动——两个都滚到底
    await page.evaluate(() => {
      const modal = document.querySelector('[data-testid="help-dialog"] .modal')!;
      const content = document.querySelector('[data-testid="help-content"]')!;
      modal.scrollTop = modal.scrollHeight;
      content.scrollTop = content.scrollHeight;
    });
    await page.waitForTimeout(150);
    const close = page.getByTestId('modal-close');
    const box = (await close.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    const modal = (await page.locator('[data-testid="help-dialog"] .modal').boundingBox())!;
    expect(overlap(box, modal), '关闭键在弹层可视区内').toBe(true);
    expect(box.y, '关闭键吸顶（在弹层顶部附近）').toBeLessThan(modal.y + 60);
    const hit = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="modal-close"]')!;
      const r = el.getBoundingClientRect();
      const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return at?.closest('[data-testid="modal-close"]') !== null;
    });
    expect(hit, '关闭键可点').toBe(true);
    await close.click();
    await expect(page.getByTestId('help-dialog')).toHaveCount(0);
    await expect(page.getByTestId('title-screen')).toBeVisible();
  });

  test('N-05：手机帮助弹层滚到任意位置，吸顶的标题条贴住弹层顶边、上方不露缝', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile');
    await page.goto('/');
    await page.getByTestId('title-screen').waitFor();
    await page.getByTestId('help-open').click();
    await page.getByTestId('help-dialog').waitFor();
    await page.evaluate(() => document.querySelectorAll('details.help-ex').forEach((d) => d.setAttribute('open', '')));
    await page.evaluate(() => {
      const modal = document.querySelector('[data-testid="help-dialog"] .modal')!;
      modal.scrollTop = modal.scrollHeight;
    });
    await page.waitForTimeout(150);
    const scrolled = await page.locator('[data-testid="help-dialog"] .modal').evaluate((el) => el.scrollTop);
    expect(scrolled, '前置：手机上整个弹层在滚动').toBeGreaterThan(0);
    const head = (await page.locator('[data-testid="help-dialog"] .modal-head').boundingBox())!;
    const modal = (await page.locator('[data-testid="help-dialog"] .modal').boundingBox())!;
    expect(head.y - modal.y, '标题条贴住弹层顶边（只差 1px 边框）').toBeLessThanOrEqual(1.5);
    expect(head.x - modal.x, '标题条铺满弹层宽度（含左右内边距）').toBeLessThanOrEqual(1.5);
    // 标题条上沿到弹层上沿之间没有正文露出来：弹层顶部那一点命中的是标题条自己
    const hitTop = await page.evaluate(() => {
      const modal = document.querySelector('[data-testid="help-dialog"] .modal')!.getBoundingClientRect();
      const at = document.elementFromPoint(modal.left + modal.width / 2, modal.top + 3);
      return at?.closest('.modal-head') !== null;
    });
    expect(hitTop, '弹层顶部露出来的是标题条，不是正文').toBe(true);
  });

  test('V8-08 / V8-27：引导 4 步面板不遮挡讲解目标，步骤与正文有间隔', async ({ page }, testInfo) => {
    await startFirstRun(page);
    const guide = page.getByTestId('onboarding');
    const targets = ['blind-info', 'skip-tag-panel', 'owned-jokers', 'blind-start'];
    for (let i = 0; i < 4; i++) {
      await expect(guide).toHaveAttribute('data-step', String(i + 1));
      const target = page.getByTestId(targets[i]!);
      // 面板换位 + 平滑滚动需要一点时间（全量跑机器负载高时更久）：轮询到「面板在视口内、不遮挡、目标完整可见且不被吸底操作栏盖住」为止
      // fix-v08-reverify N-01：原断言只看「不遮挡 + 目标在视口内」，面板自己跑到视口外（顶栏滚出屏后 top 为负）时也算过
      const vh = page.viewportSize()!.height;
      await expect
        .poll(
          async () => {
            const g = await guide.boundingBox();
            const t = await target.boundingBox();
            if (!g || !t) return 'missing';
            if (g.y < -0.5) return `panel above viewport ${g.y}`;
            if (g.y + g.height > vh + 0.5) return `panel below viewport ${g.y + g.height}`;
            if (overlap(g, t)) return `overlap ${targets[i]}`;
            if (t.y < -0.5) return `above viewport ${t.y}`;
            if (t.y + t.height > vh + 1) return `below viewport ${t.y + t.height}`;
            if (targets[i] !== 'blind-start') {
              const bar = await page.locator('.blind-actions').boundingBox();
              if (bar && overlap(t, bar)) return `target under bottom bar ${targets[i]}`;
            }
            return 'ok';
          },
          { timeout: 5000, message: `第 ${i + 1} 步：面板在视口内、不遮挡 ${targets[i]}，目标可见且不被底栏盖住` },
        )
        .toBe('ok');
      if (i < 3) await page.getByTestId('onboarding-next').click();
    }
    if (testInfo.project.name === 'mobile') {
      // 手机紧凑条里「第 i / n 步」与短文案同处一段（桌面那一段只在手机显示）
      const text = await page.getByTestId('onboarding-text').innerText();
      expect(text, '步骤与正文之间有间隔（空白）').toMatch(/步\s+\S/);
    }
    expect(await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.ob-step')!).marginRight)), '.ob-step 右侧留 6px').toBeGreaterThanOrEqual(6);
  });

  test('V8-09：引导中点「?」打开帮助、Esc 关帮助都不结束引导；帮助里「重看引导」在选盲页立即重开、在别处给短提示', async ({ page }, testInfo) => {
    test.skip(mobile(testInfo.project.name));
    await startFirstRun(page);
    const guide = page.getByTestId('onboarding');
    await page.getByTestId('onboarding-next').click();
    await expect(guide).toHaveAttribute('data-step', '2');
    await page.getByTestId('help-top').click();
    await page.getByTestId('help-dialog').waitFor();
    await expect(guide, '打开帮助不结束引导').toHaveAttribute('data-step', '2');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('help-dialog')).toHaveCount(0);
    await expect(guide, 'Esc 关帮助后回到原步骤').toHaveAttribute('data-step', '2');
    // 重看引导（选盲页）：关帮助、立即从第 1 步显示
    await page.getByTestId('help-top').click();
    await page.getByTestId('help-replay-onboarding').click();
    await expect(page.getByTestId('help-dialog')).toHaveCount(0);
    await expect(guide).toHaveAttribute('data-step', '1');
    expect((await readSettings(page)).onboardingSeen).not.toBe(true);
    // 完成 → 开始对局 → 重看引导：不在选盲页，给短提示、下次进入选盲页显示
    for (let i = 0; i < 4; i++) await page.getByTestId('onboarding-next').click();
    await expect(guide).toHaveCount(0);
    await page.getByTestId('blind-start').click();
    await page.getByTestId('round-screen').waitFor();
    await page.getByTestId('help-top').click();
    await page.getByTestId('help-replay-onboarding').click();
    await expect(page.getByTestId('onboarding'), '对局页不弹引导').toHaveCount(0);
    await expect(page.locator('[role="alert"], [role="status"]').filter({ hasText: '已重置' })).toBeVisible();
    expect((await readSettings(page)).onboardingSeen).toBe(false);
  });

  test('V8-09：非选盲页点「重看引导」只给短提示，下次进入选盲页真的从第 1 步弹出（商店 → 离开商店；标题页 → 继续）', async ({ page }) => {
    const guide = page.getByTestId('onboarding');
    const replayOffBlindSelect = async (helpEntry: string) => {
      await page.getByTestId(helpEntry).click();
      await page.getByTestId('help-dialog').waitFor();
      await page.getByTestId('help-replay-onboarding').click();
      await expect(page.getByTestId('help-dialog')).toHaveCount(0);
      await expect(guide, `${helpEntry}：非选盲页不弹引导`).toHaveCount(0);
      await expect(page.getByTestId('notice'), '给一句短提示').toHaveAttribute('data-key', 'onboarding.reset-later');
      expect((await readSettings(page)).onboardingSeen, '引导已重置').toBe(false);
    };
    // 商店页：重看 → 离开商店 → 下一底注的选盲页出现第 1 步（不是底注 1 小盲也显示：重看对任何选盲页生效）
    // 存档校验要求货架位与星匣位数固定（SHOP_SLOTS / CASKET_SLOTS），夹具与 V8-15 用例相同
    await openWithSave(page, shopWith([{ kind: 'joker', jokerId: 'stardust' }, { kind: 'orbit', consumableId: 'lone-star' }], [{ type: 'orbit', size: 'small' }, { type: 'joker', size: 'small' }]));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await replayOffBlindSelect('help-top');
    await page.getByTestId('leave-shop').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await expect(guide, '下次进入选盲页显示引导').toBeVisible();
    await expect(guide).toHaveAttribute('data-step', '1');
    await page.getByTestId('onboarding-skip').click();
    await expect(guide).toHaveCount(0);
    expect((await readSettings(page)).onboardingSeen, '跳过后记为已看过').toBe(true);
    // 标题页：重看 → 继续（存档停在选盲页）→ 直接出现第 1 步
    await page.goto('/');
    await page.getByTestId('title-screen').waitFor();
    await replayOffBlindSelect('help-open');
    await page.getByTestId('continue-run').click();
    await page.getByTestId('blind-select-screen').waitFor();
    await expect(guide, '从标题页继续进入选盲页显示引导').toBeVisible();
    await expect(guide).toHaveAttribute('data-step', '1');
  });
});

test.describe('v0.8 · 终局页', () => {
  test('V8-33：胜利页只有「继续无尽」是主按钮，次级入口归为一组排在其后，全部 ≥44、不出屏', async ({ page }) => {
    await openWithSave(page, nearlyVictorious());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('outcome-continue').click();
    await page.getByTestId('cashout-screen').waitFor();
    await claimCashoutUi(page);
    await page.getByTestId('run-end').waitFor();
    await expect(page.locator('[data-testid="run-end"] .btn-primary')).toHaveCount(1);
    await expect(page.getByTestId('run-end-continue-endless')).toHaveClass(/btn-primary/);
    const endless = (await page.getByTestId('run-end-endless').boundingBox())!;
    const secondary = (await page.getByTestId('run-end-secondary').boundingBox())!;
    expect(secondary.y, '次级组在主操作组之后').toBeGreaterThanOrEqual(endless.y + endless.height);
    for (const id of ['run-end-continue-endless', 'run-end-end-run', 'play-again', 'run-end-restart-seed', 'back-title', 'run-end-copy-seed']) {
      const b = (await page.getByTestId(id).boundingBox())!;
      expect(Math.min(b.width, b.height), id).toBeGreaterThanOrEqual(44);
      expect(b.x + b.width, `${id} 不出屏`).toBeLessThanOrEqual(page.viewportSize()!.width + 0.5);
    }
  });
});
