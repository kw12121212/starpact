#!/usr/bin/env node
// 程序化生成 8 张占位位图：星变 4 张（spirit-gather / bounty / time-extend / star-mantle）与星匣 4 张（orbit / oracle / mutation / joker）。
//
// 背景：2026-12-25 这 8 张原计划用 gflow 生成，第 29 张（spirit-gather）提交时被 WAF 拦截（未扣费）；
// 当日按老板指示不再调用 gflow，改为程序生成占位，次日另批用 gflow 生成同批图替换，届时删除本脚本与占位图。
//
// 本脚本只用 Canvas 2D 矢量绘制（深靛夜空 + 黄铜金 + 星光米白，与既有 gflow 图同一套配色），
// 不调用任何外部服务、模型或第三方素材；图上无文字、无水印。同一 key 每次输出一致（确定性伪随机）。
//
// 用法：node scripts/gen-placeholder-art.mjs
//         → public/assets/gen/consumables/<key>.webp、public/assets/gen/caskets/<key>.webp（256×256，WebP）
//       node scripts/gen-placeholder-art.mjs --sheet <本机目录>
//         → 另把 1024×1024 PNG 原图存到该目录（不入库），供读图核对
// 依赖 Playwright Chromium 做像素编码（与 derive-art.mjs 一致，不引入原生图像库）。
import { chromium } from '@playwright/test';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const SHEET_DIR = args.includes('--sheet') ? args[args.indexOf('--sheet') + 1] : undefined;

const GROUPS = {
  consumables: ['spirit-gather', 'bounty', 'time-extend', 'star-mantle'],
  caskets: ['orbit', 'oracle', 'mutation', 'joker'],
};

/**
 * 在页面里画一张 1024×1024 原图并缩成 256×256。
 * 只能用入参与浏览器全局（Playwright 按源码序列化，不能引用 Node 侧变量）。
 * @param {string} key
 */
function render(key) {
  const BIG = 1024;
  const SMALL = 256;
  const C = {
    bg0: '#2d2866',
    bg1: '#15123a',
    brass: '#c69430',
    brassLight: '#efcf82',
    brassDark: '#8a6320',
    cream: '#f6eedc',
    ink: '#1b1746',
    violet: '#9277dc',
    ice: '#9ccbef',
    flame: '#e9773d',
    rose: '#e27aa3',
    box0: '#403a88',
    box1: '#262159',
    lid0: '#4d479c',
    lid1: '#332d72',
  };
  // 确定性伪随机（mulberry32）：星点位置每次一致
  let seed = 0;
  for (const ch of key) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const big = document.createElement('canvas');
  big.width = BIG;
  big.height = BIG;
  const ctx = big.getContext('2d');
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const rgba = (hex, a) => {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  };
  const circle = (x, y, r, fill, stroke, lw = 1) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.lineWidth = lw;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  };
  const starPath = (x, y, ro, ri, n, rot) => {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const r = i % 2 ? ri : ro;
      const a = rot + (i * Math.PI) / n;
      const px = x + r * Math.cos(a);
      const py = y + r * Math.sin(a);
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.closePath();
  };
  const star = (x, y, r, fill, stroke, lw = 1, n = 5, rot = -Math.PI / 2, ratio = 0.45) => {
    starPath(x, y, r, r * ratio, n, rot);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.lineWidth = lw;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  };
  const glow = (x, y, r, color) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(color, 0.9));
    g.addColorStop(0.4, rgba(color, 0.35));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  // 主体投影：只加在第一个形体上，细节不再叠加
  const shade = () => {
    ctx.shadowColor = 'rgba(0,0,0,0.4)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 12;
  };
  const unshade = () => {
    ctx.shadowColor = 'rgba(0,0,0,0)';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
  };

  // 公共画框：深靛径向渐变 + 外圈星点带 + 黄铜双环（8 张同框，读起来是一套）
  const bg = ctx.createRadialGradient(512, 460, 60, 512, 512, 760);
  bg.addColorStop(0, C.bg0);
  bg.addColorStop(1, C.bg1);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, BIG, BIG);
  for (let i = 0; i < 70; i++) {
    const a = rnd() * Math.PI * 2;
    const d = 398 + rnd() * 46;
    circle(512 + d * Math.cos(a), 512 + d * Math.sin(a), 2 + rnd() * 4, rgba(C.cream, 0.3 + rnd() * 0.55));
  }
  circle(512, 512, 488, null, C.brassDark, 8);
  circle(512, 512, 472, null, C.brass, 12);
  circle(512, 512, 454, null, rgba(C.brassDark, 0.75), 4);

  // 星匣盒体：4 张星匣共用，只有正面纹章不同
  const casket = (emblem) => {
    ctx.save();
    ctx.translate(512, 500);
    shade();
    const body = ctx.createLinearGradient(0, -16, 0, 270);
    body.addColorStop(0, C.box0);
    body.addColorStop(1, C.box1);
    ctx.beginPath();
    ctx.roundRect(-250, -16, 500, 286, [0, 0, 22, 22]);
    ctx.fillStyle = body;
    ctx.fill();
    unshade();
    ctx.lineWidth = 7;
    ctx.strokeStyle = C.brassDark;
    ctx.stroke();
    ctx.fillStyle = C.brass;
    ctx.fillRect(-206, -16, 26, 286);
    ctx.fillRect(180, -16, 26, 286);
    const lid = ctx.createLinearGradient(0, -156, 0, -16);
    lid.addColorStop(0, C.lid0);
    lid.addColorStop(1, C.lid1);
    ctx.beginPath();
    ctx.roundRect(-266, -156, 532, 140, [28, 28, 6, 6]);
    ctx.fillStyle = lid;
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = C.brassDark;
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-266, -34, 532, 30, 8);
    ctx.fillStyle = C.brass;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = C.brassDark;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-240, -25);
    ctx.lineTo(240, -25);
    ctx.strokeStyle = C.brassLight;
    ctx.lineWidth = 4;
    ctx.stroke();
    // 锁牌与锁孔
    shade();
    ctx.beginPath();
    ctx.roundRect(-46, -62, 92, 106, 14);
    ctx.fillStyle = C.brassLight;
    ctx.fill();
    unshade();
    ctx.lineWidth = 6;
    ctx.strokeStyle = C.brassDark;
    ctx.stroke();
    circle(0, -28, 11, C.ink);
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(-9, 6);
    ctx.lineTo(9, 6);
    ctx.closePath();
    ctx.fillStyle = C.ink;
    ctx.fill();
    ctx.save();
    ctx.translate(0, 160);
    emblem();
    ctx.restore();
    ctx.restore();
  };

  /** 各图主体（含义来自星仪 / 星匣内容表；图上不出任何文字） */
  const MOTIFS = {
    // 聚灵（获得 1 张随机星轨放入空槽）：三缕灵光沿星轨螺旋汇入中央的空槽
    'spirit-gather'() {
      ctx.save();
      ctx.translate(512, 512);
      const spiral = () => {
        ctx.beginPath();
        for (let i = 0; i <= 140; i++) {
          const t = i / 140;
          const a = -Math.PI / 2 + t * Math.PI * 2.6;
          const r = 370 - 270 * t;
          const x = r * Math.cos(a);
          const y = r * Math.sin(a);
          if (i) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
      };
      spiral();
      ctx.strokeStyle = C.brass;
      ctx.lineWidth = 18;
      ctx.stroke();
      spiral();
      ctx.strokeStyle = C.brassLight;
      ctx.lineWidth = 5;
      ctx.stroke();
      for (let i = 1; i <= 3; i++) {
        const t = i / 4.2;
        const a = -Math.PI / 2 + t * Math.PI * 2.6;
        const r = 370 - 270 * t;
        const x = r * Math.cos(a);
        const y = r * Math.sin(a);
        glow(x, y, 76, C.cream);
        circle(x, y, 24 - i * 3, C.cream);
      }
      shade();
      circle(0, 0, 96, C.bg1, C.brass, 22);
      unshade();
      circle(0, 0, 66, null, C.brassLight, 5);
      ctx.restore();
    },
    // 丰饶（获得 $6）：黄铜碗盛满星币
    bounty() {
      ctx.save();
      ctx.translate(512, 560);
      const coin = (x, y) => {
        circle(x, y, 46, C.brass, C.brassDark, 6);
        circle(x, y, 31, null, C.brassLight, 5);
        star(x, y, 15, C.brassLight);
      };
      const seal = (x, y) => star(x, y, 42, C.cream, C.brassDark, 6);
      // 冒尖的星币：自上而下、自后而前
      seal(-84, -178);
      coin(0, -172);
      seal(84, -178);
      coin(-125, -112);
      seal(-42, -116);
      coin(42, -116);
      seal(125, -112);
      coin(-165, -40);
      coin(-85, -46);
      coin(0, -50);
      coin(85, -46);
      coin(165, -40);
      shade();
      const bowl = ctx.createLinearGradient(-240, 0, 240, 0);
      bowl.addColorStop(0, C.brassLight);
      bowl.addColorStop(0.5, C.brass);
      bowl.addColorStop(1, C.brassDark);
      ctx.beginPath();
      ctx.moveTo(-240, -20);
      ctx.quadraticCurveTo(-220, 170, 0, 190);
      ctx.quadraticCurveTo(220, 170, 240, -20);
      ctx.closePath();
      ctx.fillStyle = bowl;
      ctx.fill();
      unshade();
      ctx.lineWidth = 8;
      ctx.strokeStyle = C.brassDark;
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(-72, 184, 144, 36, 12);
      ctx.fillStyle = C.brassDark;
      ctx.fill();
      star(0, 96, 44, null, C.brassLight, 7);
      ctx.beginPath();
      ctx.ellipse(0, -20, 240, 46, 0, 0, Math.PI * 2);
      ctx.fillStyle = C.brass;
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = C.brassDark;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, -20, 206, 32, 0, 0, Math.PI * 2);
      ctx.fillStyle = C.brassDark;
      ctx.fill();
      ctx.restore();
    },
    // 续时（本回合剩余出牌次数 +1）：黄铜沙漏，星沙正在下落
    'time-extend'() {
      ctx.save();
      ctx.translate(512, 512);
      const glass = () => {
        ctx.beginPath();
        ctx.moveTo(-150, -232);
        ctx.lineTo(150, -232);
        ctx.bezierCurveTo(150, -120, 44, -44, 14, -8);
        ctx.lineTo(14, 8);
        ctx.bezierCurveTo(44, 44, 150, 120, 150, 232);
        ctx.lineTo(-150, 232);
        ctx.bezierCurveTo(-150, 120, -44, 44, -14, 8);
        ctx.lineTo(-14, -8);
        ctx.bezierCurveTo(-44, -44, -150, -120, -150, -232);
        ctx.closePath();
      };
      shade();
      glass();
      ctx.fillStyle = rgba(C.cream, 0.14);
      ctx.fill();
      unshade();
      ctx.save();
      glass();
      ctx.clip();
      const sand = ctx.createLinearGradient(0, -150, 0, 240);
      sand.addColorStop(0, C.brassLight);
      sand.addColorStop(1, C.brass);
      ctx.fillStyle = sand;
      // 上腔余沙（表面下凹）
      ctx.beginPath();
      ctx.moveTo(-160, -100);
      ctx.quadraticCurveTo(0, -70, 160, -100);
      ctx.lineTo(160, 10);
      ctx.lineTo(-160, 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-7, -10, 14, 186);
      // 下腔沙堆（表面隆起）
      ctx.beginPath();
      ctx.moveTo(-170, 172);
      ctx.quadraticCurveTo(0, 118, 170, 172);
      ctx.lineTo(170, 240);
      ctx.lineTo(-170, 240);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      glass();
      ctx.lineWidth = 9;
      ctx.strokeStyle = rgba(C.cream, 0.85);
      ctx.stroke();
      ctx.fillStyle = C.brass;
      ctx.fillRect(-178, -250, 12, 500);
      ctx.fillRect(166, -250, 12, 500);
      const bar = (y) => {
        ctx.beginPath();
        ctx.roundRect(-198, y, 396, 46, 14);
        ctx.fillStyle = C.brass;
        ctx.fill();
        ctx.lineWidth = 6;
        ctx.strokeStyle = C.brassDark;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-172, y + 11);
        ctx.lineTo(172, y + 11);
        ctx.strokeStyle = C.brassLight;
        ctx.lineWidth = 4;
        ctx.stroke();
        star(0, y + 26, 13, C.brassDark);
      };
      bar(-296);
      bar(250);
      ctx.restore();
    },
    // 星衣（选择 1–3 张手牌各随机获得霜印 / 焰印 / 虹印之一）：缀满星辰的斗篷，胸前三枚印
    'star-mantle'() {
      ctx.save();
      ctx.translate(512, 512);
      shade();
      ctx.beginPath();
      ctx.moveTo(-78, -236);
      ctx.quadraticCurveTo(-200, -214, -236, -96);
      ctx.quadraticCurveTo(-286, 70, -330, 262);
      ctx.quadraticCurveTo(0, 296, 330, 262);
      ctx.quadraticCurveTo(286, 70, 236, -96);
      ctx.quadraticCurveTo(200, -214, 78, -236);
      ctx.quadraticCurveTo(0, -282, -78, -236);
      ctx.closePath();
      const cloak = ctx.createLinearGradient(0, -280, 0, 300);
      cloak.addColorStop(0, '#4c4699');
      cloak.addColorStop(1, '#241f5c');
      ctx.fillStyle = cloak;
      ctx.fill();
      unshade();
      ctx.lineWidth = 8;
      ctx.strokeStyle = C.brassDark;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -206);
      ctx.quadraticCurveTo(-16, 40, 0, 280);
      ctx.strokeStyle = rgba(C.ink, 0.45);
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-322, 260);
      ctx.quadraticCurveTo(0, 292, 322, 260);
      ctx.strokeStyle = C.brass;
      ctx.lineWidth = 14;
      ctx.stroke();
      // 斗篷上的星辰：只落在衣身内
      for (let i = 0; i < 40; i++) {
        const x = (rnd() * 2 - 1) * 300;
        const y = -140 + rnd() * 370;
        if (Math.abs(x) < 236 + 0.26 * (y + 96) - 70) star(x, y, 6 + rnd() * 7, C.cream);
      }
      [
        [-124, 30, C.ice],
        [0, 92, C.flame],
        [124, 30, C.rose],
      ].forEach(([x, y, c]) => {
        circle(x, y, 30, c, C.brass, 7);
        star(x, y, 14, C.cream);
      });
      circle(0, -226, 40, C.brass, C.brassDark, 6);
      star(0, -226, 20, C.bg1);
      ctx.restore();
    },
    // 星轨匣：交错的轨道环与中央星
    orbit() {
      casket(() => {
        for (const rot of [-0.6, 0.6]) {
          ctx.save();
          ctx.rotate(rot);
          ctx.beginPath();
          ctx.ellipse(0, 0, 104, 40, 0, 0, Math.PI * 2);
          ctx.strokeStyle = C.brass;
          ctx.lineWidth = 12;
          ctx.stroke();
          circle(104 * Math.cos(0.5), 40 * Math.sin(0.5), 13, C.brassLight);
          ctx.restore();
        }
        star(0, 0, 50, C.cream, C.brassDark, 6);
      });
    },
    // 星谕匣：菱形星徽与八方光芒
    oracle() {
      casket(() => {
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(92 * Math.cos(a), 92 * Math.sin(a));
          ctx.lineTo(108 * Math.cos(a), 108 * Math.sin(a));
          ctx.strokeStyle = C.brass;
          ctx.lineWidth = 12;
          ctx.stroke();
        }
        ctx.save();
        ctx.rotate(Math.PI / 4);
        ctx.beginPath();
        ctx.roundRect(-58, -58, 116, 116, 16);
        ctx.fillStyle = C.brass;
        ctx.fill();
        ctx.lineWidth = 6;
        ctx.strokeStyle = C.brassDark;
        ctx.stroke();
        ctx.beginPath();
        ctx.roundRect(-42, -42, 84, 84, 10);
        ctx.strokeStyle = C.brassLight;
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.restore();
        star(0, 0, 38, C.cream);
      });
    },
    // 星变匣：六瓣风车（紫与金相间）
    mutation() {
      casket(() => {
        for (let i = 0; i < 6; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI) / 3);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(26, -68, 86, -60);
          ctx.quadraticCurveTo(52, -16, 0, 0);
          ctx.closePath();
          ctx.fillStyle = i % 2 ? C.brassLight : C.violet;
          ctx.fill();
          ctx.strokeStyle = rgba(C.ink, 0.35);
          ctx.lineWidth = 4;
          ctx.stroke();
          ctx.restore();
        }
        circle(0, 0, 34, C.cream, C.brassDark, 6);
        star(0, 0, 18, C.brass);
      });
    },
    // 契符匣：扇开的两张契符牌
    joker() {
      casket(() => {
        const card = (fill, stroke, dx, dy, rot) => {
          ctx.save();
          ctx.translate(dx, dy);
          ctx.rotate(rot);
          ctx.beginPath();
          ctx.roundRect(-48, -84, 96, 168, 12);
          ctx.fillStyle = fill;
          ctx.fill();
          ctx.lineWidth = 7;
          ctx.strokeStyle = stroke;
          ctx.stroke();
          ctx.restore();
        };
        card(C.lid1, C.brass, -22, -6, -0.2);
        card('#1d1849', C.brassLight, 22, 6, 0.2);
        ctx.save();
        ctx.translate(22, 6);
        ctx.rotate(0.2);
        star(0, -8, 34, C.cream, C.brassDark, 5);
        circle(0, 56, 9, C.brass);
        ctx.restore();
      });
    },
  };
  MOTIFS[key]();

  // 1024 → 512 → 256 两步缩放，边缘更干净
  const mid = document.createElement('canvas');
  mid.width = 512;
  mid.height = 512;
  const mctx = mid.getContext('2d');
  mctx.imageSmoothingEnabled = true;
  mctx.imageSmoothingQuality = 'high';
  mctx.drawImage(big, 0, 0, 512, 512);
  const small = document.createElement('canvas');
  small.width = SMALL;
  small.height = SMALL;
  const sctx = small.getContext('2d');
  sctx.imageSmoothingEnabled = true;
  sctx.imageSmoothingQuality = 'high';
  sctx.drawImage(mid, 0, 0, SMALL, SMALL);
  return { webp: small.toDataURL('image/webp', 0.85), png: big.toDataURL('image/png') };
}

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<html><body></body></html>');

for (const [group, keys] of Object.entries(GROUPS)) {
  for (const key of keys) {
    const { webp, png } = await page.evaluate(render, key);
    const rel = `public/assets/gen/${group}/${key}.webp`;
    const abs = path.join(ROOT, rel);
    mkdirSync(path.dirname(abs), { recursive: true });
    writeFileSync(abs, Buffer.from(webp.split(',')[1], 'base64'));
    console.log(`${rel}  ${statSync(abs).size} bytes`);
    if (SHEET_DIR) {
      mkdirSync(SHEET_DIR, { recursive: true });
      writeFileSync(path.join(SHEET_DIR, `${key}.png`), Buffer.from(png.split(',')[1], 'base64'));
    }
  }
}
if (SHEET_DIR) console.log(`1024 原图已存到 ${SHEET_DIR}（不入库）`);
await browser.close();
