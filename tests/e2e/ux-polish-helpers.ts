// v05-ux-polish 的 E2E 助手：两段确认等跨用例共用的小工具。
import { expect, type Page } from '@playwright/test';

/**
 * 两段确认：第一次点击只进入待确认态（出现取消按钮、动作未执行），第二次点击才执行原动作。
 * 用于出售契符 / 星仪与跳过盲注；断言与改造前的单击等价（动作最终发生），并额外固定中间态。
 */
export async function confirmTwoStep(page: Page, actionTestId: string, cancelTestId: string): Promise<void> {
  const action = page.getByTestId(actionTestId);
  await action.click();
  await expect(page.getByTestId(cancelTestId)).toBeVisible();
  await action.click();
  await expect(page.getByTestId(cancelTestId)).toHaveCount(0);
}
