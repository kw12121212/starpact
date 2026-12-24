#!/usr/bin/env node
// 把 gflow 生成的原图派生成仓库内使用的资源（缩放 / 转码 / 裁切），并生成 docs/ART_ASSETS.md 清单。
// 原图与 mapping.json 留在本机（不入库）；本脚本只把最终采用图写进仓库。
//
// 用法：node scripts/derive-art.mjs --mapping /path/mapping.json [--android] [--electron]
//   mapping.json: { key: { media, sourceFile, prompt, aspect, model, creditsBefore, creditsAfter } }
// 依赖 Playwright Chromium 做像素处理（不引入原生图像库）。
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const arg = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const MAPPING = arg('--mapping');
if (!MAPPING) {
  console.error('用法：node scripts/derive-art.mjs --mapping <mapping.json> [--android] [--electron]');
  process.exit(1);
}
const SRC_ROOT = arg('--src-root') ?? '/tmp/gflow/sp';
const WANT_ANDROID = args.includes('--android');
const WANT_ELECTRON = args.includes('--electron');

const mapping = JSON.parse(readFileSync(MAPPING, 'utf8'));

/** 每个键的派生目标：[相对仓库路径, 宽, 高, 格式, 质量] */
const JOKER_KEYS = [
  'stardust', 'gravel', 'twin-star', 'tri-glow', 'prism', 'afterglow', 'stockpile', 'spatter', 'ember-heart', 'dusk-blade',
  'gilt', 'root-cudgel', 'even-cadence', 'odd-cadence', 'guise', 'grin', 'coffer', 'echo', 'night-veil', 'fourfold',
  'byway', 'mayhem', 'hoard', 'nine-sky', 'flower-vase', 'minstrel', 'corona', 'eclipse', 'crown', 'reprise',
];
const BOSS_KEYS = [
  'grapple', 'flame-sever', 'dim-gold', 'withered-vine', 'black-thorn', 'mind-read', 'shackle', 'old-scar', 'rampart',
  'silver-pin', 'crystal-etch', 'sun-fruit', 'shadow-frond', 'amethyst-colossus', 'scarlet-core', 'blue-chime',
];

/** @type {Record<string, Array<[string, number, number, 'webp'|'png', number?, object?]>>} */
const TARGETS = {
  logo: [['public/assets/gen/logo.webp', 512, 512, 'webp', 0.9], ['public/favicon.png', 64, 64, 'png']],
  'card-back': [['public/assets/gen/card-back.webp', 320, 480, 'webp', 0.85]],
  'card-face': [['public/assets/gen/card-face.webp', 256, 384, 'webp', 0.85]],
  // 桌面底图居中放大，裁掉四周画框
  'table-bg': [['public/assets/gen/table-bg.webp', 1600, 900, 'webp', 0.6, { crop: 0.07 }]],
  // 应用图标：裁掉白边，圆角外透明
  'app-icon': [['build/icon.png', 512, 512, 'png', undefined, { crop: 0.09, roundRect: 0.22 }]],
};
for (const k of JOKER_KEYS) TARGETS[k] = [[`public/assets/gen/jokers/${k}.webp`, 256, 256, 'webp', 0.85]];
for (const k of BOSS_KEYS) TARGETS[k] = [[`public/assets/gen/bosses/${k}.webp`, 256, 256, 'webp', 0.85]];

/** Android：由 app-icon（前景用 logo）与 splash 派生 */
const MIPMAP = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
const FOREGROUND = { mdpi: 108, hdpi: 162, xhdpi: 216, xxhdpi: 324, xxxhdpi: 432 };
const SPLASH = {
  'drawable': [480, 320],
  'drawable-port-mdpi': [320, 480], 'drawable-port-hdpi': [480, 800], 'drawable-port-xhdpi': [720, 1280],
  'drawable-port-xxhdpi': [960, 1600], 'drawable-port-xxxhdpi': [1280, 1920],
  'drawable-land-mdpi': [480, 320], 'drawable-land-hdpi': [800, 480], 'drawable-land-xhdpi': [1280, 720],
  'drawable-land-xxhdpi': [1600, 960], 'drawable-land-xxxhdpi': [1920, 1280],
};

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<html><body></body></html>');

/** gflow 在 Windows 侧回报的是 UNC 路径；在 WSL 里换回本地路径，找不到时按 media id 在原图目录里找 */
function resolveSource(entry) {
  const unc = /\\\\wsl\.localhost\\[^\\]+\\(.*)$/.exec(entry.sourceFile ?? '');
  const candidates = [entry.sourceFile, unc ? `/${unc[1].replace(/\\/g, '/')}` : '', `${SRC_ROOT}/${entry.media}_1.jpg`];
  for (const dir of ['shared', 'jokers', 'bosses']) candidates.push(`${SRC_ROOT}/${dir}/${entry.media}_1.jpg`);
  for (const c of candidates) if (c && existsSync(c)) return c;
  throw new Error(`找不到原图：${entry.media}`);
}

/**
 * 把一张原图按 cover 裁切到目标尺寸并编码
 * @param {{round?: boolean, inset?: number, crop?: number, roundRect?: number}} opts
 *   round: 圆形遮罩；inset: 先把图缩到画布中心占比；crop: 四周裁掉比例；roundRect: 圆角矩形遮罩（半径占比）
 */
async function render(srcPath, width, height, format, quality, opts = {}) {
  const bytes = readFileSync(srcPath);
  const dataUrl = `data:image/jpeg;base64,${bytes.toString('base64')}`;
  return page.evaluate(
    async ({ dataUrl, width, height, format, quality, opts }) => {
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error('image decode failed'));
        img.src = dataUrl;
      });
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (opts.round) {
        ctx.beginPath();
        ctx.arc(width / 2, height / 2, Math.min(width, height) / 2, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
      } else if (opts.roundRect) {
        const r = Math.min(width, height) * opts.roundRect;
        ctx.beginPath();
        ctx.moveTo(r, 0);
        ctx.arcTo(width, 0, width, height, r);
        ctx.arcTo(width, height, 0, height, r);
        ctx.arcTo(0, height, 0, 0, r);
        ctx.arcTo(0, 0, width, 0, r);
        ctx.closePath();
        ctx.clip();
      }
      // 可选：先裁掉四周 crop 比例
      let sx = 0;
      let sy = 0;
      let sw = img.width;
      let sh = img.height;
      if (opts.crop) {
        sx = img.width * opts.crop;
        sy = img.height * opts.crop;
        sw = img.width * (1 - 2 * opts.crop);
        sh = img.height * (1 - 2 * opts.crop);
      }
      if (opts.inset) {
        // 前景层：内容只占中心 inset 比例，四周留透明安全区
        const inner = Math.min(width, height) * opts.inset;
        const scale = Math.max(inner / sw, inner / sh);
        const w = sw * scale;
        const h = sh * scale;
        ctx.drawImage(img, sx, sy, sw, sh, (width - w) / 2, (height - h) / 2, w, h);
      } else {
        const scale = Math.max(width / sw, height / sh);
        const w = sw * scale;
        const h = sh * scale;
        ctx.drawImage(img, sx, sy, sw, sh, (width - w) / 2, (height - h) / 2, w, h);
      }
      return canvas.toDataURL(`image/${format}`, quality);
    },
    { dataUrl, width, height, format, quality: quality ?? 0.9, opts },
  );
}

function writeDataUrl(dataUrl, rel) {
  const out = path.join(ROOT, rel);
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, Buffer.from(dataUrl.split(',')[1], 'base64'));
  return rel;
}

const androidRes = path.join(ROOT, 'android/app/src/main/res');
const produced = [];
for (const [key, targets] of Object.entries(TARGETS)) {
  const entry = mapping[key];
  if (!entry) {
    console.warn(`跳过 ${key}：mapping 中没有`);
    continue;
  }
  for (const [rel, w, h, format, q] of targets) {
    const dataUrl = await render(resolveSource(entry), w, h, format, q, targets.find((t) => t[0] === rel)?.[5] ?? {});
    produced.push(writeDataUrl(dataUrl, rel));
  }
}
if (WANT_ELECTRON && mapping['app-icon']) {
  mkdirSync(path.join(ROOT, 'build'), { recursive: true });
  writeDataUrl(await render(resolveSource(mapping['app-icon']), 512, 512, 'png', undefined, { crop: 0.09, roundRect: 0.22 }), 'build/icon.png');
}

if (WANT_ANDROID) {
  if (!existsSync(androidRes)) {
    console.warn('android/app/src/main/res 不存在，先 npx cap add android');
  } else {
    const logo = mapping.logo && resolveSource(mapping.logo);
    const icon = mapping['app-icon'] && resolveSource(mapping['app-icon']);
    const splash = mapping.splash && resolveSource(mapping.splash);
    if (icon && logo) {
      for (const [density, size] of Object.entries(MIPMAP)) {
        writeDataUrl(await render(icon, size, size, 'png', undefined, { crop: 0.09 }), `android/app/src/main/res/mipmap-${density}/ic_launcher.png`);
        writeDataUrl(await render(icon, size, size, 'png', undefined, { crop: 0.09, round: true }), `android/app/src/main/res/mipmap-${density}/ic_launcher_round.png`);
      }
      for (const [density, size] of Object.entries(FOREGROUND)) {
        writeDataUrl(await render(logo, size, size, 'png', undefined, { inset: 0.62 }), `android/app/src/main/res/mipmap-${density}/ic_launcher_foreground.png`);
      }
      writeFileSync(
        path.join(androidRes, 'values', 'ic_launcher_background.xml'),
        '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#12123A</color>\n</resources>\n',
      );
    }
    if (splash) {
      for (const [dir, [w, h]] of Object.entries(SPLASH)) {
        mkdirSync(path.join(androidRes, dir), { recursive: true });
        writeDataUrl(await render(splash, w, h, 'png'), `android/app/src/main/res/${dir}/splash.png`);
      }
    }
  }
}

await browser.close();

// 生成清单
const rows = [];
for (const [key, targets] of Object.entries(TARGETS)) {
  const e = mapping[key];
  if (!e) continue;
  for (const [rel] of targets) {
    const abs = path.join(ROOT, rel);
    const size = existsSync(abs) ? statSync(abs).size : 0;
    rows.push({ key, rel, size, ...e });
  }
}
const byKey = new Map();
for (const r of rows) byKey.set(r.key, r);
const calls = [...byKey.values()].sort((a, b) => (a.creditsBefore ?? 0) - (b.creditsBefore ?? 0));
const totalSpent = calls.reduce((s, c) => s + Math.max(0, (c.creditsBefore ?? 0) - (c.creditsAfter ?? 0)), 0);

const USE = {
  logo: '标题页主视觉（LogoMark 占位已替换）、Android 自适应图标前景',
  'app-icon': 'Electron 构建图标 build/icon.png、Android 启动器图标',
  splash: 'Android 启动图（各密度 splash.png）',
  'card-back': '曜果盲注中翻面契符的牌背',
  'card-face': '手牌牌面底图（叠加点数与花色）',
  'table-bg': '全站页面背景',
};
const useOf = (k) => USE[k] ?? (JOKER_KEYS.includes(k) ? '契符图形（对局契符栏、商店货架、契符详情）' : '星蚀图形（选盲/对局页星蚀面板）');

const lines = [];
lines.push('# 美术资源清单（gflow 生成）');
lines.push('');
lines.push('本文件的位图均由 Google Flow（`gflow` CLI 0.119.0，`gflow image t2i`）按原创提示词生成，无任何第三方游戏素材。');
lines.push('提示词统一风格前缀：星座/占星题材、深靛夜空 + 黄铜金 + 星光米白、扁平厚涂、无文字无水印。');
lines.push('');
lines.push('## 生成批次与 credits');
lines.push('');
lines.push('| # | 键 | 模型 | 生成前余额 | 生成后余额 | 本次消耗 |');
lines.push('|---|---|---|---|---|---|');
calls.forEach((c, i) => {
  lines.push(`| ${i + 1} | ${c.key} | ${c.model ?? 'NARWHAL'} | ${c.creditsBefore ?? '-'} | ${c.creditsAfter ?? '-'} | ${Math.max(0, (c.creditsBefore ?? 0) - (c.creditsAfter ?? 0))} |`);
});
lines.push('');
lines.push(`合计消耗 credits：${totalSpent}（每张单独调用一次 t2i，调用前后各查一次余额）。`);
lines.push('');
lines.push('## 采用的图');
lines.push('');
lines.push('| 文件 | 用途 | 体积 | 模型 | media id | 宽高比 |');
lines.push('|---|---|---|---|---|---|');
for (const r of rows) {
  lines.push(`| \`${r.rel}\` | ${useOf(r.key)} | ${(r.size / 1024).toFixed(1)} KB | ${r.model ?? 'NARWHAL'} | \`${r.media}\` | ${r.aspect} |`);
}
lines.push('');
lines.push('## 提示词');
lines.push('');
for (const [key, e] of byKey) {
  lines.push(`### ${key}`);
  lines.push('');
  lines.push(`- 模型：${e.model ?? 'NARWHAL'}，media id：\`${e.media}\`，生成日期：${new Date().toISOString().slice(0, 10)}`);
  lines.push(`- prompt：${e.prompt}`);
  lines.push('');
}
lines.push('## 派生');
lines.push('');
lines.push('`scripts/derive-art.mjs` 用 Playwright Chromium 把原图缩放/转码为上表文件（WebP/PNG）；Android 图标、前景层与启动图、Electron 图标、favicon 均由同一批产物派生。未采用的废稿不入库。');
mkdirSync(path.join(ROOT, 'docs'), { recursive: true });
writeFileSync(path.join(ROOT, 'docs/ART_ASSETS.md'), lines.join('\n') + '\n');
console.log(`写入 ${produced.length} 个资源与 docs/ART_ASSETS.md`);
