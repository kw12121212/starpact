// v05-ux-polish · 音频设置：设置面板里的 BGM / 音效开关与音量（form-row-layout：标签单行、控件不全宽、≥44），
// 持久化并保留其它字段与未知字段，总静音仍优先，图标为同一套 SVG；双视口 + 英文。
import { expect, test, type Page } from './fixtures';
import { expectNoHorizontalOverflow, openWithSave, readSettings, shopState } from './helpers';

async function openSettings(page: Page): Promise<void> {
  await page.getByTestId('settings-open').click();
  await page.getByTestId('settings-dialog').waitFor();
}

async function expectAudioRowLayout(page: Page, rowId: string, toggleId: string, rangeId: string): Promise<void> {
  const dialog = (await page.getByTestId('settings-dialog').boundingBox())!;
  const label = (await page.getByTestId(rowId).locator('.audio-label').boundingBox())!;
  const labelStyle = await page.getByTestId(rowId).locator('.audio-label').evaluate((el) => getComputedStyle(el).whiteSpace);
  expect(labelStyle).toBe('nowrap');
  // 标签单行：高度不超过一行文字 + 图标
  expect(label.height).toBeLessThanOrEqual(44);
  const toggle = (await page.getByTestId(toggleId).boundingBox())!;
  const range = (await page.getByTestId(rangeId).boundingBox())!;
  for (const [name, b] of [['toggle', toggle], ['range', range]] as const) {
    expect(b.width, `${rowId}/${name} width`).toBeGreaterThanOrEqual(44);
    expect(b.height, `${rowId}/${name} height`).toBeGreaterThanOrEqual(44);
    // 控件在弹层内，不溢出
    expect(b.x + b.width).toBeLessThanOrEqual(dialog.x + dialog.width + 0.5);
    expect(b.y + b.height).toBeLessThanOrEqual(dialog.y + dialog.height + 0.5);
  }
  // 滑杆不沿用 .input 全宽：明显窄于弹层
  expect(range.width).toBeLessThan(dialog.width * 0.6);
  // 标签与控件不重叠
  const overlap = label.x < toggle.x + toggle.width && toggle.x < label.x + label.width;
  expect(overlap).toBe(false);
}

test.describe('v05-ux-polish · audio settings', () => {
  test('the settings dialog has music and effect rows that follow the row layout and persist separately', async ({ page }, testInfo) => {
    await openWithSave(page, shopState(20, []));
    await page.getByTestId('title-screen').waitFor();
    await openSettings(page);
    await expect(page.getByTestId('audio-settings')).toBeVisible();
    await expect(page.getByTestId('audio-bgm-row')).toContainText('背景音乐');
    await expect(page.getByTestId('audio-sfx-row')).toContainText('音效');
    await expect(page.getByTestId('bgm-toggle')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('bgm-volume')).toHaveValue('0.6');
    await expect(page.getByTestId('sfx-volume')).toHaveValue('0.8');
    await expectAudioRowLayout(page, 'audio-bgm-row', 'bgm-toggle', 'bgm-volume');
    await expectAudioRowLayout(page, 'audio-sfx-row', 'sfx-toggle', 'sfx-volume');
    // 同一套 SVG 图标：静音开关与音频行都是 svg
    expect(await page.getByTestId('mute-toggle').locator('svg').count()).toBe(1);
    expect(await page.getByTestId('audio-bgm-row').locator('svg').count()).toBe(1);
    if (process.env.SP_SHOT_DIR) await page.screenshot({ path: `${process.env.SP_SHOT_DIR}/t8-audio-settings-${testInfo.project.name}.png` });

    // 关掉音乐、把音效音量调到 0.3：持久化，且其它设置与未知字段保留
    await page.evaluate(() => {
      const cur = JSON.parse(localStorage.getItem('starpact:settings:v1') ?? '{}');
      localStorage.setItem('starpact:settings:v1', JSON.stringify({ ...cur, locale: 'zh-CN', handSort: 'suit', foo: 42 }));
    });
    await page.getByTestId('bgm-toggle').click();
    await expect(page.getByTestId('bgm-toggle')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByTestId('bgm-volume')).toBeDisabled();
    await page.getByTestId('sfx-volume').focus();
    await page.keyboard.press('Home');
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('sfx-volume')).toHaveValue('0.3');
    const stored = await readSettings(page);
    expect(stored).toMatchObject({ bgmOn: false, sfxVolume: 0.3, foo: 42, handSort: 'suit', locale: 'zh-CN' });
    // 刷新后仍是新值
    await page.reload();
    await page.getByTestId('title-screen').waitFor();
    await openSettings(page);
    await expect(page.getByTestId('bgm-toggle')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByTestId('sfx-volume')).toHaveValue('0.3');
    await expectNoHorizontalOverflow(page, 'settings with audio rows');
  });

  test('the total mute toggle in the dialog stays reachable while audio rows are shown', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('title-screen').waitFor();
    await openSettings(page);
    await expect(page.getByTestId('audio-settings')).toBeVisible();
    // 弹层内可总静音（顶栏开关被遮罩盖住），≥44，且同步到顶栏开关的状态
    const mute = (await page.getByTestId('mute-all-toggle').boundingBox())!;
    expect(mute.width).toBeGreaterThanOrEqual(44);
    expect(mute.height).toBeGreaterThanOrEqual(44);
    await page.getByTestId('mute-all-toggle').click();
    await expect(page.getByTestId('mute-all-toggle')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('mute-toggle')).toHaveAttribute('aria-pressed', 'true');
    expect(await readSettings(page)).toMatchObject({ muted: true });
    await page.getByTestId('mute-all-toggle').click();
    await expect(page.getByTestId('mute-toggle')).toHaveAttribute('aria-pressed', 'false');
    await expectAudioRowLayout(page, 'audio-mute-row', 'mute-all-toggle', 'mute-all-toggle');
    // 关闭按钮可点（没被音频行遮住）
    const close = (await page.getByTestId('settings-close').boundingBox())!;
    expect(close.height).toBeGreaterThanOrEqual(44);
    await page.getByTestId('settings-close').click();
    await expect(page.getByTestId('settings-dialog')).toHaveCount(0);
  });
});

test.describe('v05-ux-polish · audio settings (English)', () => {
  test.use({ locale: 'en-US' });
  test('the audio rows are in English with single-line labels', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('title-screen').waitFor();
    await openSettings(page);
    await expect(page.getByTestId('audio-bgm-row')).toContainText('Music');
    await expect(page.getByTestId('audio-sfx-row')).toContainText('Sound effects');
    await expect(page.getByTestId('sfx-volume')).toHaveAttribute('aria-label', 'Sound effect volume');
    await expectAudioRowLayout(page, 'audio-sfx-row', 'sfx-toggle', 'sfx-volume');
    expect(/[\u4e00-\u9fff]/.test(await page.getByTestId('audio-settings').innerText())).toBe(false);
  });
});
