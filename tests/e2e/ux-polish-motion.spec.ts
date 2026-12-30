// v05-ux-polish · 全站动效：每类流程都有可观察的 CSS 动画，时长随速度档缩短，减少动态时降级，6× CPU 下无 >200ms 长任务。
// 可观察状态取 document.getAnimations()：CSSAnimation 带 animationName，CSSTransition 带 transitionProperty。
import { expect, test, type Page } from './fixtures';
import { bossRound, cardEl, freshRound, nearlyDefeated, nearlyVictorious, openWithSave, openWithSettings, shopState, claimCashoutUi } from './helpers';

interface Anim {
  name: string;
  state: string;
}

const animations = (page: Page): Promise<Anim[]> =>
  page.evaluate(() =>
    document.getAnimations().map((a) => ({
      name: 'animationName' in a ? (a as CSSAnimation).animationName : (a as CSSTransition).transitionProperty,
      state: a.playState,
    })),
  );
const names = (list: Anim[]): string[] => list.map((a) => a.name);
/** 轮询直到出现指定动画名（动画时长 ≥ 120ms，轮询间隔足够抓到） */
const expectAnimation = (page: Page, name: string) => expect.poll(async () => names(await animations(page)), { message: `animation ${name} should run` }).toContain(name);
const cssVar = (page: Page, name: string) => page.evaluate((n) => getComputedStyle(document.querySelector('.app')!).getPropertyValue(n).trim(), name);

async function enterRound(page: Page, save: ReturnType<typeof freshRound>): Promise<void> {
  await openWithSave(page, save);
  await page.getByTestId('continue-run').click();
  await page.getByTestId('round-screen').waitFor();
}

test.describe('v05-ux-polish · motion', () => {
  test('dealing, discarding and buying run observable animations; the base duration is 220 ms at 1×', async ({ page }) => {
    await enterRound(page, freshRound());
    expect(await page.locator('.app').getAttribute('data-motion-speed')).toBe('1');
    expect(await page.locator('.app').getAttribute('data-reduce-motion')).toBe('false');
    expect(await cssVar(page, '--motion-ms')).toBe('220ms');
    // 发牌：8 张手牌各自挂着 deal-in
    const dealt = await animations(page);
    expect(dealt.filter((a) => a.name === 'deal-in').length).toBeGreaterThanOrEqual(8);
    expect(dealt.some((a) => a.name === 'deal-in' && a.state === 'running')).toBe(true);
    // 弃牌：整行落定
    await cardEl(page, '5-clubs').click();
    await page.getByTestId('discard-cards').click();
    await expectAnimation(page, 'settle-in');

    // 买卡：星币点亮
    await openWithSave(page, shopState(20));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    await expectAnimation(page, 'page-in');
    await page.getByTestId('shop-buy-0').click();
    await expectAnimation(page, 'coin-pulse');
    // v0.8（V8-28）：不再有「已售出」浮标（原先这里断言它的 fade-in）；已售只由禁用的购买按钮表示
    await expect(page.getByTestId('shop-slot-0')).toHaveAttribute('data-sold', 'true');
    await expect(page.getByTestId('shop-slot-0').locator('.sold-tag')).toHaveCount(0);
    await expect(page.getByTestId('shop-buy-0')).toBeDisabled();
    // 开匣：选项翻入
    await page.getByTestId('casket-buy-0').click();
    await page.getByTestId('pack-options').waitFor();
    await expectAnimation(page, 'pack-in');
  });

  test('modals fade in and out without scaling their controls; closing still completes', async ({ page }) => {
    await openWithSave(page, freshRound());
    await page.getByTestId('settings-open').click();
    await page.getByTestId('settings-dialog').waitFor();
    await expectAnimation(page, 'fade-in');
    // 打开瞬间控件就是最终尺寸（弹层不缩放）
    const close = await page.getByTestId('modal-close').boundingBox();
    expect(close!.width).toBeGreaterThanOrEqual(44);
    expect(close!.height).toBeGreaterThanOrEqual(44);
    await page.getByTestId('settings-close').click();
    await expectAnimation(page, 'fade-out');
    await expect(page.getByTestId('settings-dialog')).toHaveCount(0);
  });

  test('an active eclipse glows, and victory / defeat enter differently', async ({ page }) => {
    await enterRound(page, bossRound('flame-sever'));
    await expectAnimation(page, 'eclipse-in');

    await enterRound(page, nearlyDefeated());
    await cardEl(page, '2-clubs').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('outcome-continue').click(); // v06：停留不再自动进入，显式点「继续」
    await page.getByTestId('run-end').waitFor();
    await expectAnimation(page, 'defeat-in');
    expect(names(await animations(page))).not.toContain('victory-in');

    await openWithSave(page, nearlyVictorious());
    await page.getByTestId('continue-run').click();
    await page.getByTestId('round-screen').waitFor();
    await cardEl(page, '5-clubs').click();
    await cardEl(page, '5-diamonds').click();
    await page.getByTestId('play-hand').click();
    await page.getByTestId('outcome-continue').click(); // v06：停留不再自动进入，显式点「继续」
    await page.getByTestId('cashout-screen').waitFor();
    await claimCashoutUi(page);
    await page.getByTestId('run-end').waitFor();
    await expectAnimation(page, 'victory-in');
    expect(names(await animations(page))).not.toContain('defeat-in');
  });

  test('reduced motion keeps brief fades only: no glow or brightness sweep, durations drop to 80 ms', async ({ page }) => {
    await openWithSave(page, shopState(20));
    await openWithSettings(page, { reducedMotion: 'on' });
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    expect(await page.locator('.app').getAttribute('data-reduce-motion')).toBe('true');
    expect(await cssVar(page, '--motion-ms')).toBe('80ms');
    expect(await cssVar(page, '--motion-ms-s')).toBe('60ms');
    // 开匣：只剩淡入，没有亮起
    await page.getByTestId('casket-buy-0').click();
    await page.getByTestId('pack-options').waitFor();
    await expectAnimation(page, 'fade-in');
    expect(names(await animations(page))).not.toContain('pack-in');
    // 弹层：只剩淡入
    await openWithSave(page, freshRound());
    await page.getByTestId('settings-open').click();
    await page.getByTestId('settings-dialog').waitFor();
    await expectAnimation(page, 'fade-in');
    expect(names(await animations(page))).not.toContain('pack-in');
  });

  test.describe('system prefers-reduced-motion with the setting on "system"', () => {
    test.use({ reducedMotion: 'reduce' });
    test('follows the system: reduce mode is on without touching the setting', async ({ page }) => {
      await openWithSave(page, freshRound());
      expect(await page.locator('.app').getAttribute('data-reduce-motion')).toBe('true');
    });
  });

  test('the 4× speed shortens every motion duration', async ({ page }) => {
    await openWithSave(page, freshRound());
    await openWithSettings(page, { scoreSpeed: 4 });
    expect(await page.locator('.app').getAttribute('data-motion-speed')).toBe('4');
    expect(await cssVar(page, '--motion-ms')).toBe('80ms');
    expect(await cssVar(page, '--motion-ms-s')).toBe('60ms');
  });

  test('under 6× CPU throttling no long task exceeds 200 ms while animating after load', async ({ page }, testInfo) => {
    test.setTimeout(150_000);
    await openWithSave(page, shopState(20));
    await page.getByTestId('continue-run').click();
    await page.getByTestId('shop-screen').waitFor();
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
    const marks: string[] = [];
    const t0 = Date.now();
    const mark = (s: string) => marks.push(`${s}@${Date.now() - t0}ms`);
    try {
      // 观测窗口从页面加载完成后开始：不含冷启动 / 重载
      await page.evaluate(() => {
        const w = window as unknown as { __longTasks: number[] };
        w.__longTasks = [];
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) w.__longTasks.push(Math.round(entry.duration));
        }).observe({ type: 'longtask', buffered: false });
      });
      mark('observer');
      await page.getByTestId('shop-buy-0').click();
      mark('buy');
      await page.getByTestId('joker-1').click();
      await page.getByTestId('joker-detail').waitFor();
      mark('detail');
      await page.getByTestId('modal-close').click();
      await expect(page.getByTestId('joker-detail')).toHaveCount(0);
      mark('close');
      await page.getByTestId('reroll-shop').click();
      mark('reroll');
      await page.getByTestId('leave-shop').click();
      await page.getByTestId('blind-select-screen').waitFor();
      mark('blind-select');
      await page.getByTestId('blind-start').click();
      await page.getByTestId('round-screen').waitFor();
      mark('round');
      // 出商店后是大盲注，手牌由引擎随机：按顺序点前两张
      const hand = page.getByTestId('hand').locator('.pcard');
      await hand.nth(0).click();
      await hand.nth(1).click();
      await page.getByTestId('play-hand').click();
      mark('play');
      // 演出结束（6× 降速下给足时间）；v06：过关 / 失败时停留等玩家点「继续」，不自动进入
      await page.waitForFunction(() => document.querySelector('[data-testid="round-screen"]')?.getAttribute('data-stage') !== 'animating', undefined, { timeout: 60000 });
      const hold = page.getByTestId('outcome-continue');
      if (await hold.isVisible()) await hold.click();
      await expect(page.getByTestId('played-row')).toHaveCount(0, { timeout: 30000 });
      mark('presentation-end');
      const tasks = await page.evaluate(() => (window as unknown as { __longTasks: number[] }).__longTasks);
      const longest = tasks.length ? Math.max(...tasks) : 0;
      const line = `[motion 6x] ${testInfo.project.name}: longtasks=${JSON.stringify(tasks)} longest=${longest}ms marks=${marks.join(' ')}`;
      console.log(line);
      testInfo.annotations.push({ type: 'motion-6x', description: line });
      expect(longest).toBeLessThanOrEqual(200);
    } finally {
      try {
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      } catch {
        /* 页面已关闭 */
      }
    }
  });
});
