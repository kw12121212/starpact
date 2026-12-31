#!/usr/bin/env node
// v0.9 内容扩充（change v09-content-expansion）的 28 张开发期占位图：16 契符 / 4 星蚀 / 8 星仪。
// 占位图只用来让内容表 / 单测 / 帮助 / 商店在 gflow 原图出图前先跑起来；图上明确写「占位 PLACEHOLDER · 待 gflow 替换」，
// 不冒充成品。发布前由 content-v09-art-gflow 任务用 gflow 原图（模型 NARWHAL，256×256 WebP）全部替换，并删除本脚本与占位记录。
// 用 Playwright Chromium 的 canvas 编码 WebP（与 scripts/derive-art.mjs 同口径，不引入原生图像库）。
// 用法：node scripts/gen-placeholder-art-v09.mjs
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** v0.9 新增的 28 项（与 src/content 内容表、design 定稿 id 一致） */
const V9 = {
  jokers: ['ebb-tide', 'cinder-keep', 'star-etch', 'shimmer', 'one-hue', 'zenith', 'afternote', 'lampkeeper', 'twin-reflection', 'linked-pearls', 'abiding-light', 'nurture', 'all-adorned', 'celestial-pivot', 'starcrown', 'nightfall'],
  bosses: ['ink-eclipse', 'even-eclipse', 'brief-day', 'severed-flow'],
  consumables: ['gilded-frost', 'iron-flame', 'glass-frost', 'flamehue', 'flow-weave', 'star-offering', 'iron-weave', 'glassflame'],
};
const KIND_LABEL = { jokers: '契符 SIGIL', bosses: '星蚀 ECLIPSE', consumables: '星仪 INSTRUMENT' };
const SIZE = 256;

const browser = await chromium.launch();
const page = await browser.newPage();
let written = 0;
for (const [group, ids] of Object.entries(V9)) {
  for (const id of ids) {
    const dataUrl = await page.evaluate(
      ({ id, kind, size }) => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        // 浅灰底：与成品的深靛 / 黄铜风格明显不同，一眼可辨是临时图
        ctx.fillStyle = '#d7dbe2';
        ctx.fillRect(0, 0, size, size);
        // 橙色警示斜带
        ctx.save();
        ctx.translate(size / 2, size / 2);
        ctx.rotate(-Math.PI / 4);
        ctx.fillStyle = '#e07a2f';
        ctx.fillRect(-size, -28, size * 2, 56);
        ctx.fillStyle = '#1d2430';
        ctx.font = 'bold 30px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('PLACEHOLDER', 0, 1);
        ctx.restore();
        // 类别与 id
        ctx.fillStyle = '#1d2430';
        ctx.textAlign = 'center';
        ctx.font = 'bold 22px sans-serif';
        ctx.fillText(kind, size / 2, 46);
        ctx.font = 'bold 17px monospace';
        ctx.fillText(id, size / 2, 212);
        ctx.font = '15px sans-serif';
        ctx.fillText('占位 · 待 gflow 替换', size / 2, 238);
        // 虚线边框
        ctx.strokeStyle = '#1d2430';
        ctx.setLineDash([8, 6]);
        ctx.lineWidth = 3;
        ctx.strokeRect(6, 6, size - 12, size - 12);
        return canvas.toDataURL('image/webp', 0.85);
      },
      { id, kind: KIND_LABEL[group], size: SIZE },
    );
    const out = path.join(ROOT, 'public', 'assets', 'gen', group, `${id}.webp`);
    mkdirSync(path.dirname(out), { recursive: true });
    writeFileSync(out, Buffer.from(dataUrl.split(',')[1], 'base64'));
    written += 1;
    console.log(`占位图 ${group}/${id}.webp`);
  }
}
await browser.close();
console.log(`共写入 ${written} 张占位图（${SIZE}×${SIZE} WebP）。发布前必须用 gflow 原图全部替换并删除本脚本。`);
