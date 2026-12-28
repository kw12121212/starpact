// fix-v05-ux-verify · 任务 6：页面不可见（Android Home / 切后台、标签页隐藏）时音频立刻静音，回前台按当前设置恢复。
// 用 init script 包住 AudioContext 的 createGain / createOscillator，直接观测引擎的主增益与音符调度（不加产品测试钩子）。
import { expect, test, type Page } from '@playwright/test';
import { freshRound, openWithSave } from './helpers';

declare global {
  interface Window {
    __spAudio: { gains: number[]; osc: number };
  }
}

async function installAudioProbe(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const probe = { gains: [] as number[], osc: 0 };
    (window as unknown as { __spAudio: typeof probe }).__spAudio = probe;
    const OrigCtx = window.AudioContext;
    class ProbedCtx extends OrigCtx {
      createGain(): GainNode {
        const g = super.createGain();
        // 记录主增益对象（引擎创建的第一个 gain）
        if (probe.gains.length === 0) {
          const w = window as unknown as { __spMaster?: GainNode };
          w.__spMaster = g;
        }
        probe.gains.push(probe.gains.length);
        return g;
      }
      createOscillator(): OscillatorNode {
        probe.osc += 1;
        return super.createOscillator();
      }
    }
    window.AudioContext = ProbedCtx as unknown as typeof AudioContext;
  });
}

const masterGain = (page: Page) => page.evaluate(() => (window as unknown as { __spMaster?: GainNode }).__spMaster?.gain.value ?? null);
const oscCount = (page: Page) => page.evaluate(() => window.__spAudio.osc);
const gainsCreated = (page: Page) => page.evaluate(() => window.__spAudio.gains.length);

async function setVisibility(page: Page, hidden: boolean): Promise<void> {
  await page.evaluate((h) => {
    Object.defineProperty(document, 'hidden', { value: h, configurable: true });
    Object.defineProperty(document, 'visibilityState', { value: h ? 'hidden' : 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

test('hidden page silences the master and stops scheduling; visible restores it; muted stays muted', async ({ page }) => {
  await installAudioProbe(page);
  await openWithSave(page, freshRound());
  // 真实点击 = 首次用户手势 → 解锁 AudioContext
  await page.getByTestId('continue-run').click();
  await page.getByTestId('round-screen').waitFor();
  await expect.poll(() => gainsCreated(page), '引擎已创建增益节点').toBeGreaterThanOrEqual(3);
  expect(await masterGain(page), '前台未静音：主增益为 MASTER_GAIN').toBeCloseTo(0.6, 5);
  await expect.poll(() => oscCount(page), 'BGM 正在调度音符').toBeGreaterThan(0);

  // 切后台
  await setVisibility(page, true);
  await expect.poll(() => masterGain(page), { message: '后台：主增益立即归零' }).toBe(0);
  const duringHidden = await oscCount(page);
  await page.waitForTimeout(900);
  expect(await oscCount(page), '后台期间不排新音符（超过 0.4s 前瞻窗口）').toBe(duringHidden);

  // 回前台
  await setVisibility(page, false);
  await expect.poll(() => masterGain(page), { message: '回前台：主增益恢复' }).toBeCloseTo(0.6, 5);
  await expect.poll(() => oscCount(page), { message: '回前台：BGM 循环恢复调度' }).toBeGreaterThan(duringHidden);

  // 原静音：切后台再回来仍静音
  await page.getByTestId('mute-toggle').click();
  await expect.poll(() => masterGain(page)).toBe(0);
  await setVisibility(page, true);
  await setVisibility(page, false);
  await page.waitForTimeout(200);
  expect(await masterGain(page), '回前台按原设置恢复：原来静音就继续静音').toBe(0);
});
