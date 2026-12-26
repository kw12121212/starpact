#!/usr/bin/env node
// 程序化生成 v0.3 的 27 张占位位图：契符 8 张（润色/铭印/短章/朝露/织星/孤注/星利/共鸣）、星蚀 4 张（暗灯/漏星/封仪/绝响）、
// 星券 8 张、星签 6 张、牌面匣 1 张。
//
// 背景：老板规定 2026-12-25 不调用 gflow；v0.3 新增位图先用程序生成占位并如实标注「待 gflow 替换」，gflow 恢复后另批替换，
// 届时删除本脚本与这 27 个文件并更新 docs/ART_ASSETS.md。本脚本只生成 v0.3 的 27 张占位，不触碰其它位图（v0.2 的 8 张已于 2026-12-26 替换为 gflow 原图）。
//
// 本脚本只用 Canvas 2D 矢量绘制（深靛夜空 + 黄铜金 + 星光米白，与既有 gflow 图同一套配色），
// 不调用任何外部服务、模型或第三方素材；图上无文字、无水印。同一 key 每次输出一致（确定性伪随机）。
//
// 用法：node scripts/gen-placeholder-art-v03.mjs
//         → public/assets/gen/{jokers,bosses,vouchers,tags,caskets}/<key>.webp（256×256，WebP）
//       node scripts/gen-placeholder-art-v03.mjs --sheet <本机目录>
//         → 另把 1024×1024 PNG 原图存到该目录（不入库），供读图核对
// 依赖 Playwright Chromium 做像素编码（与 derive-art.mjs 一致，不引入原生图像库）。
import { chromium } from '@playwright/test';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const SHEET_DIR = args.includes('--sheet') ? args[args.indexOf('--sheet') + 1] : undefined;

export const V03_GROUPS = {
  jokers: ['polish', 'inscription', 'short-chapter', 'dawn-dew', 'star-weave', 'lone-stake', 'star-interest', 'resonance'],
  bosses: ['dark-lamp', 'star-leak', 'mute-rite', 'silent-echo'],
  vouchers: ['lingering-interest', 'light-shake', 'merchant-pact', 'broad-pact', 'instrument-voucher', 'full-hand', 'returning-spin', 'extended-battle'],
  tags: ['glean', 'daybreak', 'orbit-trace', 'oracle-heed', 'mutation-drift', 'whet-card'],
  caskets: ['standard'],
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
    grey: '#6b688f',
    green: '#7fc7a3',
  };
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
  const rrect = (x, y, w, h, r) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  };
  /** 一张竖放的牌（契符/牌面通用），返回后调用方自己 fill/stroke */
  const card = (w, h, r) => rrect(-w / 2, -h / 2, w, h, r);
  const coin = (x, y, r) => {
    circle(x, y, r, C.brass, C.brassDark, 6);
    circle(x, y, r * 0.66, null, C.brassLight, 5);
    star(x, y, r * 0.4, C.brassLight);
  };
  /** 花色符号（公有领域扑克花色，矢量绘制） */
  const suit = (kind, x, y, s, fill) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.beginPath();
    if (kind === 'heart') {
      ctx.moveTo(0, 40);
      ctx.bezierCurveTo(-60, -10, -40, -60, 0, -30);
      ctx.bezierCurveTo(40, -60, 60, -10, 0, 40);
    } else if (kind === 'spade') {
      ctx.moveTo(0, -50);
      ctx.bezierCurveTo(50, -10, 50, 30, 10, 30);
      ctx.lineTo(24, 56);
      ctx.lineTo(-24, 56);
      ctx.lineTo(-10, 30);
      ctx.bezierCurveTo(-50, 30, -50, -10, 0, -50);
    } else if (kind === 'diamond') {
      ctx.moveTo(0, -55);
      ctx.lineTo(42, 0);
      ctx.lineTo(0, 55);
      ctx.lineTo(-42, 0);
      ctx.closePath();
    } else {
      circle(-24, 8, 26, fill);
      circle(24, 8, 26, fill);
      circle(0, -18, 26, fill);
      ctx.fillRect(-8, 10, 16, 46);
    }
    if (kind !== 'club') {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.restore();
  };
  /** 星券票券：黄铜边、两端各一个半圆缺口，正面交由 emblem 绘制 */
  const ticket = (emblem) => {
    ctx.save();
    ctx.translate(512, 512);
    shade();
    const g = ctx.createLinearGradient(0, -170, 0, 170);
    g.addColorStop(0, C.lid0);
    g.addColorStop(1, C.lid1);
    rrect(-300, -170, 600, 340, 26);
    ctx.fillStyle = g;
    ctx.fill();
    unshade();
    ctx.lineWidth = 9;
    ctx.strokeStyle = C.brassDark;
    ctx.stroke();
    // 两端缺口
    for (const sx of [-300, 300]) {
      circle(sx, 0, 44, C.bg1, C.brassDark, 7);
      circle(sx, 0, 44, C.bg1);
    }
    // 虚线分隔
    ctx.setLineDash([14, 18]);
    ctx.beginPath();
    ctx.moveTo(-206, -130);
    ctx.lineTo(-206, 130);
    ctx.moveTo(206, -130);
    ctx.lineTo(206, 130);
    ctx.strokeStyle = rgba(C.brassLight, 0.8);
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.setLineDash([]);
    star(-252, -100, 16, C.brassLight);
    star(252, 100, 16, C.brassLight);
    emblem();
    ctx.restore();
  };
  /** 星签：垂挂的牌匾（黄铜环 + 深靛牌面） */
  const plaque = (emblem) => {
    ctx.save();
    ctx.translate(512, 512);
    // 挂绳与环
    ctx.beginPath();
    ctx.moveTo(-150, -300);
    ctx.quadraticCurveTo(0, -380, 150, -300);
    ctx.strokeStyle = C.brass;
    ctx.lineWidth = 10;
    ctx.stroke();
    circle(0, -300, 26, null, C.brassLight, 9);
    shade();
    const g = ctx.createLinearGradient(0, -240, 0, 260);
    g.addColorStop(0, C.lid0);
    g.addColorStop(1, C.lid1);
    rrect(-220, -240, 440, 480, [30, 30, 110, 110]);
    ctx.fillStyle = g;
    ctx.fill();
    unshade();
    ctx.lineWidth = 9;
    ctx.strokeStyle = C.brassDark;
    ctx.stroke();
    rrect(-186, -206, 372, 412, [20, 20, 84, 84]);
    ctx.strokeStyle = rgba(C.brassLight, 0.7);
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.save();
    ctx.translate(0, 20);
    emblem();
    ctx.restore();
    ctx.restore();
  };
  /** 星匣盒体（与 v0.2 四张星匣同框） */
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

  // 公共画框：深靛径向渐变 + 外圈星点带 + 黄铜双环（27 张同框，读起来是一套）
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

  /** 带黄铜边的牌，可带花色符号 */
  const faceCard = (w, h, fill, stroke, suitKind, suitFill, dx = 0, dy = 0, rot = 0) => {
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(rot);
    shade();
    card(w, h, 18);
    ctx.fillStyle = fill;
    ctx.fill();
    unshade();
    ctx.lineWidth = 8;
    ctx.strokeStyle = stroke;
    ctx.stroke();
    if (suitKind) suit(suitKind, 0, 0, w / 150, suitFill);
    ctx.restore();
  };
  const arc = (x, y, r, a0, a1, color, lw) => {
    ctx.beginPath();
    ctx.arc(x, y, r, a0, a1);
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.stroke();
  };
  const arrowHead = (x, y, ang, size, color) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(size, 0);
    ctx.lineTo(-size * 0.6, -size * 0.7);
    ctx.lineTo(-size * 0.6, size * 0.7);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  };

  /** 各图主体（含义来自内容表；图上不出任何文字） */
  const MOTIFS = {
    // —— 契符 ——
    // 润色（每张带附魔的计分牌 +20 筹码）：牌面被擦得发亮，一道高光扫过，三颗小星
    polish() {
      ctx.save();
      ctx.translate(512, 520);
      faceCard(340, 470, '#1d1849', C.brass, 'diamond', C.brassLight);
      ctx.save();
      card(340, 470, 18);
      ctx.clip();
      const sheen = ctx.createLinearGradient(-200, -260, 220, 260);
      sheen.addColorStop(0, rgba(C.cream, 0));
      sheen.addColorStop(0.5, rgba(C.cream, 0.55));
      sheen.addColorStop(1, rgba(C.cream, 0));
      ctx.fillStyle = sheen;
      ctx.fillRect(-200, -300, 400, 600);
      ctx.restore();
      for (const [x, y] of [[-230, -200], [230, -120], [-190, 190]]) star(x, y, 22, C.cream);
      ctx.restore();
    },
    // 铭印（每张带星印的计分牌 +4 倍率）：牌面压着一枚黄铜星印封蜡
    inscription() {
      ctx.save();
      ctx.translate(512, 520);
      faceCard(340, 470, '#1d1849', C.brass, null);
      shade();
      circle(0, 0, 120, C.brass, C.brassDark, 8);
      unshade();
      circle(0, 0, 92, null, C.brassLight, 5);
      star(0, 0, 56, C.ink);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        star(150 * Math.cos(a), 150 * Math.sin(a), 12, C.cream);
      }
      ctx.restore();
    },
    // 短章（打出的牌不超过 2 张时 +60 筹码）：两张小牌叠放，一枚黄铜书签
    'short-chapter'() {
      ctx.save();
      ctx.translate(512, 520);
      faceCard(300, 410, C.lid1, C.brass, 'heart', C.flame, -70, -10, -0.22);
      faceCard(300, 410, '#1d1849', C.brassLight, 'spade', C.cream, 70, 10, 0.12);
      // 书签
      ctx.save();
      ctx.translate(70, 10);
      ctx.rotate(0.12);
      ctx.beginPath();
      ctx.moveTo(-40, -205);
      ctx.lineTo(40, -205);
      ctx.lineTo(40, -40);
      ctx.lineTo(0, -80);
      ctx.lineTo(-40, -40);
      ctx.closePath();
      ctx.fillStyle = C.brass;
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = C.brassDark;
      ctx.stroke();
      ctx.restore();
      ctx.restore();
    },
    // 朝露（本回合首次有效计分出牌 +10 倍率）：黎明的地平线上一颗垂着露珠的叶尖，露珠里映着一颗星
    'dawn-dew'() {
      ctx.save();
      ctx.translate(512, 540);
      glow(0, 60, 330, C.brassLight);
      // 地平线
      ctx.beginPath();
      ctx.arc(0, 560, 330, Math.PI, 0);
      ctx.fillStyle = rgba(C.flame, 0.35);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-340, 120);
      ctx.lineTo(340, 120);
      ctx.strokeStyle = C.brass;
      ctx.lineWidth = 10;
      ctx.stroke();
      // 叶
      ctx.beginPath();
      ctx.moveTo(-260, 120);
      ctx.quadraticCurveTo(-60, -140, 140, 100);
      ctx.quadraticCurveTo(-40, 170, -260, 120);
      ctx.closePath();
      ctx.fillStyle = C.green;
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = C.brassDark;
      ctx.stroke();
      // 露珠
      shade();
      ctx.beginPath();
      ctx.moveTo(-60, -60);
      ctx.bezierCurveTo(-20, -10, -10, 30, -60, 40);
      ctx.bezierCurveTo(-110, 30, -100, -10, -60, -60);
      ctx.fillStyle = rgba(C.ice, 0.9);
      ctx.fill();
      unshade();
      ctx.lineWidth = 5;
      ctx.strokeStyle = C.cream;
      ctx.stroke();
      star(-60, -12, 14, C.cream);
      ctx.restore();
    },
    // 织星（本回合此前已打出至少 2 种不同牌型时 ×2）：两组星座被两条金线交织
    'star-weave'() {
      ctx.save();
      ctx.translate(512, 512);
      const a = [[-250, -150], [-120, -220], [-40, -90], [-170, 0]];
      const b = [[60, 60], [190, -20], [260, 130], [110, 230]];
      const line = (pts, color) => {
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.strokeStyle = color;
        ctx.lineWidth = 9;
        ctx.stroke();
      };
      line(a, C.brass);
      line(b, C.brass);
      // 交织：两组之间两条弧线
      ctx.beginPath();
      ctx.moveTo(-40, -90);
      ctx.quadraticCurveTo(60, -40, 190, -20);
      ctx.moveTo(-170, 0);
      ctx.quadraticCurveTo(-40, 160, 110, 230);
      ctx.strokeStyle = C.brassLight;
      ctx.lineWidth = 7;
      ctx.stroke();
      for (const [x, y] of [...a, ...b]) {
        glow(x, y, 60, C.cream);
        circle(x, y, 18, C.cream);
      }
      star(60, 60, 30, C.brassLight, C.brassDark, 5);
      ctx.restore();
    },
    // 孤注（打出的牌恰好 1 张时 ×4）：一张牌独自立在黄铜支架上，四周空旷
    'lone-stake'() {
      ctx.save();
      ctx.translate(512, 540);
      // 支架
      ctx.beginPath();
      ctx.moveTo(-140, 230);
      ctx.lineTo(140, 230);
      ctx.lineTo(0, 120);
      ctx.closePath();
      ctx.fillStyle = C.brass;
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = C.brassDark;
      ctx.stroke();
      faceCard(320, 440, '#1d1849', C.brassLight, 'spade', C.cream, 0, -60);
      glow(0, -60, 280, C.cream);
      ctx.restore();
    },
    // 星利（进入结算时持币至少 $10 获得 $2）：一摞星币上冒出一颗小星苗
    'star-interest'() {
      ctx.save();
      ctx.translate(512, 560);
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(0, 170 - i * 44, 190, 54, 0, 0, Math.PI * 2);
        ctx.fillStyle = i % 2 ? C.brass : C.brassLight;
        ctx.fill();
        ctx.lineWidth = 6;
        ctx.strokeStyle = C.brassDark;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(0, -20);
      ctx.lineTo(0, 20);
      ctx.strokeStyle = C.green;
      ctx.lineWidth = 12;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(-40, 10, 34, 16, -0.6, 0, Math.PI * 2);
      ctx.fillStyle = C.green;
      ctx.fill();
      glow(0, -80, 120, C.cream);
      star(0, -80, 54, C.cream, C.brassDark, 6);
      ctx.restore();
    },
    // 共鸣（本次牌型当前等级至少 3 时 ×3）：星形音叉发出的三圈共鸣环
    resonance() {
      ctx.save();
      ctx.translate(512, 560);
      for (const [r, a] of [[150, 0.9], [240, 0.6], [330, 0.35]]) circle(0, -60, r, null, rgba(C.brassLight, a), 12);
      shade();
      ctx.beginPath();
      ctx.roundRect(-110, -300, 220, 300, [60, 60, 20, 20]);
      ctx.fillStyle = C.brass;
      ctx.fill();
      unshade();
      ctx.lineWidth = 7;
      ctx.strokeStyle = C.brassDark;
      ctx.stroke();
      ctx.fillRect(-24, -40, 48, 180);
      ctx.beginPath();
      ctx.roundRect(-60, 130, 120, 60, 14);
      ctx.fillStyle = C.brassDark;
      ctx.fill();
      star(0, -180, 60, C.ink);
      ctx.restore();
    },
    // —— 星蚀 ——
    // 暗灯（所有 J/Q/K 禁用）：一盏幽暗的灯，灯里一顶灰暗的王冠，三张灰牌绕在旁边
    'dark-lamp'() {
      ctx.save();
      ctx.translate(512, 512);
      for (const [x, y, rot] of [[-230, -120, -0.35], [230, -120, 0.35], [0, 230, 0]]) {
        faceCard(150, 210, C.grey, '#4a4670', 'spade', '#3b3860', x, y, rot);
      }
      glow(0, 0, 260, C.violet);
      shade();
      ctx.beginPath();
      ctx.roundRect(-130, -170, 260, 340, [40, 40, 50, 50]);
      ctx.fillStyle = rgba(C.ink, 0.92);
      ctx.fill();
      unshade();
      ctx.lineWidth = 10;
      ctx.strokeStyle = C.brassDark;
      ctx.stroke();
      ctx.fillRect(-150, -200, 300, 36);
      ctx.fillRect(-150, 160, 300, 36);
      // 灰暗王冠
      ctx.beginPath();
      ctx.moveTo(-80, 60);
      ctx.lineTo(-90, -40);
      ctx.lineTo(-40, 0);
      ctx.lineTo(0, -60);
      ctx.lineTo(40, 0);
      ctx.lineTo(90, -40);
      ctx.lineTo(80, 60);
      ctx.closePath();
      ctx.fillStyle = C.grey;
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#3b3860';
      ctx.stroke();
      ctx.restore();
    },
    // 漏星（每次出牌后若星币 > 0 立即失去 $1）：裂开的星币罐，星币正一枚枚漏出
    'star-leak'() {
      ctx.save();
      ctx.translate(512, 480);
      shade();
      ctx.beginPath();
      ctx.moveTo(-170, -200);
      ctx.quadraticCurveTo(-230, 60, -120, 200);
      ctx.lineTo(120, 200);
      ctx.quadraticCurveTo(230, 60, 170, -200);
      ctx.closePath();
      ctx.fillStyle = C.lid0;
      ctx.fill();
      unshade();
      ctx.lineWidth = 9;
      ctx.strokeStyle = C.brassDark;
      ctx.stroke();
      // 裂缝
      ctx.beginPath();
      ctx.moveTo(40, -200);
      ctx.lineTo(10, -80);
      ctx.lineTo(60, -10);
      ctx.lineTo(20, 90);
      ctx.lineTo(50, 200);
      ctx.strokeStyle = C.bg1;
      ctx.lineWidth = 14;
      ctx.stroke();
      for (let i = 0; i < 5; i++) coin(10 + (i % 2 ? 30 : -10), 230 + i * 34, 24);
      star(0, -120, 44, C.cream, C.brassDark, 5);
      ctx.restore();
    },
    // 封仪（对局阶段不能使用星仪）：贴着黄铜封条的卷轴，封条上一把锁
    'mute-rite'() {
      ctx.save();
      ctx.translate(512, 512);
      shade();
      ctx.beginPath();
      ctx.roundRect(-120, -250, 240, 500, 60);
      ctx.fillStyle = C.cream;
      ctx.fill();
      unshade();
      ctx.lineWidth = 7;
      ctx.strokeStyle = C.brassDark;
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(-190, 40, 380, 90, 20);
      ctx.fillStyle = C.brass;
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.stroke();
      // 封条上的锁
      ctx.beginPath();
      ctx.roundRect(-40, 50, 80, 66, 12);
      ctx.fillStyle = C.brassLight;
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = C.brassDark;
      ctx.stroke();
      arc(0, 50, 24, Math.PI, 0, C.brassDark, 8);
      star(0, -120, 54, C.violet, C.brassDark, 6);
      ctx.restore();
    },
    // 绝响（本轮弃牌次数固定为 0）：一口裂开的钟，没有声波
    'silent-echo'() {
      ctx.save();
      ctx.translate(512, 520);
      shade();
      ctx.beginPath();
      ctx.moveTo(-190, 120);
      ctx.quadraticCurveTo(-170, -200, 0, -220);
      ctx.quadraticCurveTo(170, -200, 190, 120);
      ctx.closePath();
      ctx.fillStyle = C.brass;
      ctx.fill();
      unshade();
      ctx.lineWidth = 9;
      ctx.strokeStyle = C.brassDark;
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(-220, 120, 440, 50, 14);
      ctx.fillStyle = C.brassDark;
      ctx.fill();
      circle(0, 200, 34, C.brassLight, C.brassDark, 6);
      // 裂缝
      ctx.beginPath();
      ctx.moveTo(20, -220);
      ctx.lineTo(-30, -100);
      ctx.lineTo(40, -40);
      ctx.lineTo(-20, 60);
      ctx.lineTo(10, 120);
      ctx.strokeStyle = C.bg1;
      ctx.lineWidth = 12;
      ctx.stroke();
      // 禁止斜线
      ctx.beginPath();
      ctx.moveTo(-230, -230);
      ctx.lineTo(230, 230);
      ctx.strokeStyle = rgba(C.flame, 0.9);
      ctx.lineWidth = 18;
      ctx.stroke();
      ctx.restore();
    },
    // —— 星券（票券） ——
    // 余息券（利息上限 $7）：一弯新月悬在一摞星币上
    'lingering-interest'() {
      ticket(() => {
        ctx.beginPath();
        ctx.arc(0, -70, 70, 0.5, Math.PI * 2 - 0.5);
        ctx.arc(24, -70, 56, Math.PI * 2 - 0.6, 0.6, true);
        ctx.closePath();
        ctx.fillStyle = C.brassLight;
        ctx.fill();
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.ellipse(0, 60 + i * 30, 110, 30, 0, 0, Math.PI * 2);
          ctx.fillStyle = i % 2 ? C.brass : C.brassLight;
          ctx.fill();
          ctx.lineWidth = 5;
          ctx.strokeStyle = C.brassDark;
          ctx.stroke();
        }
      });
    },
    // 轻摇券（重摇基础价 $3）：一颗星在两支环形箭头里被摇动
    'light-shake'() {
      ticket(() => {
        arc(0, 0, 120, -0.4, Math.PI - 0.4, C.brass, 16);
        arc(0, 0, 120, Math.PI - 0.4 + 0.9, Math.PI * 2 - 0.4 + 0.9, C.brass, 16);
        arrowHead(120 * Math.cos(Math.PI - 0.4), 120 * Math.sin(Math.PI - 0.4), Math.PI - 0.4 + Math.PI / 2, 26, C.brass);
        arrowHead(120 * Math.cos(-0.4 + 0.9), 120 * Math.sin(-0.4 + 0.9), -0.4 + 0.9 + Math.PI / 2, 26, C.brass);
        glow(0, 0, 110, C.cream);
        star(0, 0, 64, C.cream, C.brassDark, 6);
      });
    },
    // 商约券（商品与星匣各减 $1）：一杆黄铜天平，一端是牌一端是星币
    'merchant-pact'() {
      ticket(() => {
        ctx.fillRect(-6, -120, 12, 220);
        ctx.beginPath();
        ctx.moveTo(-130, -100);
        ctx.lineTo(130, -100);
        ctx.strokeStyle = C.brass;
        ctx.lineWidth = 12;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-130, -100);
        ctx.lineTo(-130, 20);
        ctx.moveTo(130, -100);
        ctx.lineTo(130, 20);
        ctx.strokeStyle = C.brass;
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-130, 30, 50, 0, Math.PI);
        ctx.fillStyle = C.brassLight;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(130, 30, 50, 0, Math.PI);
        ctx.fillStyle = C.brassLight;
        ctx.fill();
        coin(130, -10, 26);
        star(-130, -20, 26, C.cream);
        circle(0, -120, 14, C.brassDark);
      });
    },
    // 广契券（契符槽上限 6）：一排六个牌槽，中间两个亮着
    'broad-pact'() {
      ticket(() => {
        for (let i = 0; i < 6; i++) {
          const x = -175 + i * 70;
          ctx.beginPath();
          ctx.roundRect(x - 28, -90, 56, 180, 10);
          ctx.fillStyle = i === 2 || i === 3 ? C.lid0 : rgba(C.ink, 0.6);
          ctx.fill();
          ctx.lineWidth = 5;
          ctx.strokeStyle = C.brass;
          ctx.stroke();
          if (i === 2) star(x, 0, 18, C.cream);
          if (i === 3) suit('heart', x, 0, 0.3, C.flame);
        }
      });
    },
    // 星仪券（星仪槽上限 3）：三个轨道槽，各托一颗星
    'instrument-voucher'() {
      ticket(() => {
        for (let i = 0; i < 3; i++) {
          const x = -150 + i * 150;
          ctx.beginPath();
          ctx.ellipse(x, 20, 62, 26, 0, 0, Math.PI * 2);
          ctx.strokeStyle = C.brass;
          ctx.lineWidth = 10;
          ctx.stroke();
          glow(x, -20, 50, C.cream);
          star(x, -20, 28, C.cream, C.brassDark, 5);
        }
      });
    },
    // 盈手券（手牌上限 +1）：一把九张扇开的牌，最右边一张被点亮
    'full-hand'() {
      ticket(() => {
        for (let i = 0; i < 9; i++) {
          ctx.save();
          ctx.translate(0, 120);
          ctx.rotate(-0.7 + i * 0.175);
          ctx.translate(0, -150);
          rrect(-34, -110, 68, 200, 12);
          ctx.fillStyle = i === 8 ? C.brassLight : C.lid0;
          ctx.fill();
          ctx.lineWidth = 5;
          ctx.strokeStyle = i === 8 ? C.brassDark : C.brass;
          ctx.stroke();
          ctx.restore();
        }
        glow(170, -90, 60, C.cream);
      });
    },
    // 回旋券（弃牌次数 +1）：一张牌沿回旋箭头飞出去又回来
    'returning-spin'() {
      ticket(() => {
        ctx.beginPath();
        ctx.moveTo(-120, 80);
        ctx.bezierCurveTo(-180, -120, 60, -170, 150, -40);
        ctx.bezierCurveTo(210, 60, 60, 150, -30, 110);
        ctx.strokeStyle = C.brass;
        ctx.lineWidth = 14;
        ctx.stroke();
        arrowHead(-30, 110, Math.PI * 0.85, 28, C.brass);
        ctx.save();
        ctx.translate(40, -40);
        ctx.rotate(0.5);
        rrect(-40, -56, 80, 112, 10);
        ctx.fillStyle = C.lid0;
        ctx.fill();
        ctx.lineWidth = 6;
        ctx.strokeStyle = C.brassLight;
        ctx.stroke();
        suit('club', 0, 0, 0.28, C.cream);
        ctx.restore();
      });
    },
    // 续战券（出牌次数 +1）：沙漏旁一枚加号星徽
    'extended-battle'() {
      ticket(() => {
        ctx.save();
        ctx.translate(-60, 0);
        ctx.beginPath();
        ctx.moveTo(-90, -130);
        ctx.lineTo(90, -130);
        ctx.bezierCurveTo(90, -60, 20, -20, 10, 0);
        ctx.bezierCurveTo(20, 20, 90, 60, 90, 130);
        ctx.lineTo(-90, 130);
        ctx.bezierCurveTo(-90, 60, -20, 20, -10, 0);
        ctx.bezierCurveTo(-20, -20, -90, -60, -90, -130);
        ctx.closePath();
        ctx.fillStyle = rgba(C.cream, 0.18);
        ctx.fill();
        ctx.lineWidth = 8;
        ctx.strokeStyle = C.cream;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-70, 100);
        ctx.quadraticCurveTo(0, 60, 70, 100);
        ctx.lineTo(70, 125);
        ctx.lineTo(-70, 125);
        ctx.closePath();
        ctx.fillStyle = C.brassLight;
        ctx.fill();
        ctx.fillRect(-6, -10, 12, 110);
        ctx.restore();
        circle(130, -60, 56, C.brass, C.brassDark, 6);
        ctx.beginPath();
        ctx.moveTo(130, -92);
        ctx.lineTo(130, -28);
        ctx.moveTo(98, -60);
        ctx.lineTo(162, -60);
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = 12;
        ctx.stroke();
      });
    },
    // —— 星签（牌匾） ——
    // 拾遗签（获得 $4）：一只装满星币的小袋
    glean() {
      plaque(() => {
        ctx.beginPath();
        ctx.moveTo(-40, -120);
        ctx.quadraticCurveTo(-180, 40, -110, 150);
        ctx.quadraticCurveTo(0, 200, 110, 150);
        ctx.quadraticCurveTo(180, 40, 40, -120);
        ctx.closePath();
        ctx.fillStyle = C.lid0;
        ctx.fill();
        ctx.lineWidth = 8;
        ctx.strokeStyle = C.brassDark;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-50, -120);
        ctx.lineTo(50, -120);
        ctx.lineTo(30, -160);
        ctx.lineTo(-30, -160);
        ctx.closePath();
        ctx.fillStyle = C.brass;
        ctx.fill();
        for (const [x, y] of [[-50, 60], [30, 30], [70, 90], [-10, 110]]) coin(x, y, 28);
      });
    },
    // 启明签（随机牌型等级 +1）：地平线上升起的星，带向上箭头
    daybreak() {
      plaque(() => {
        glow(0, 40, 200, C.brassLight);
        ctx.beginPath();
        ctx.arc(0, 320, 300, Math.PI, 0);
        ctx.fillStyle = rgba(C.flame, 0.6);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-200, 20);
        ctx.lineTo(200, 20);
        ctx.strokeStyle = C.brass;
        ctx.lineWidth = 10;
        ctx.stroke();
        star(0, 20, 60, C.cream, C.brassDark, 6);
        ctx.beginPath();
        ctx.moveTo(0, -40);
        ctx.lineTo(0, -140);
        ctx.strokeStyle = C.brassLight;
        ctx.lineWidth = 14;
        ctx.stroke();
        arrowHead(0, -140, -Math.PI / 2, 30, C.brassLight);
      });
    },
    // 循轨签（获得随机星轨）：交错轨道环托一颗星
    'orbit-trace'() {
      plaque(() => {
        for (const rot of [-0.6, 0.6]) {
          ctx.save();
          ctx.rotate(rot);
          ctx.beginPath();
          ctx.ellipse(0, 0, 150, 56, 0, 0, Math.PI * 2);
          ctx.strokeStyle = C.brass;
          ctx.lineWidth = 12;
          ctx.stroke();
          circle(150 * Math.cos(0.5), 56 * Math.sin(0.5), 14, C.brassLight);
          ctx.restore();
        }
        star(0, 0, 60, C.cream, C.brassDark, 6);
      });
    },
    // 聆谕签（获得随机星谕）：一只聆听的耳形弧线围着一颗发光星
    'oracle-heed'() {
      plaque(() => {
        ctx.beginPath();
        ctx.arc(0, -10, 120, -Math.PI * 0.9, Math.PI * 0.5);
        ctx.strokeStyle = C.brass;
        ctx.lineWidth = 18;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -10, 70, -Math.PI * 0.6, Math.PI * 0.3);
        ctx.strokeStyle = C.brassLight;
        ctx.lineWidth = 10;
        ctx.stroke();
        glow(0, 0, 110, C.cream);
        star(0, 0, 44, C.cream, C.brassDark, 5);
        for (const r of [180, 220]) circle(0, -10, r, null, rgba(C.cream, 0.35), 6);
      });
    },
    // 异变签（获得随机星变）：紫金相间的螺旋风车
    'mutation-drift'() {
      plaque(() => {
        for (let i = 0; i < 6; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI) / 3);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(40, -110, 150, -96);
          ctx.quadraticCurveTo(90, -30, 0, 0);
          ctx.closePath();
          ctx.fillStyle = i % 2 ? C.brassLight : C.violet;
          ctx.fill();
          ctx.strokeStyle = rgba(C.ink, 0.4);
          ctx.lineWidth = 5;
          ctx.stroke();
          ctx.restore();
        }
        circle(0, 0, 50, C.cream, C.brassDark, 7);
        star(0, 0, 26, C.brass);
      });
    },
    // 砺牌签（随机 1 张无附魔牌获得附魔）：一块黄铜磨石，磨出星火的牌边
    'whet-card'() {
      plaque(() => {
        ctx.save();
        ctx.rotate(-0.3);
        rrect(-170, 40, 340, 90, 30);
        ctx.fillStyle = C.grey;
        ctx.fill();
        ctx.lineWidth = 7;
        ctx.strokeStyle = C.brassDark;
        ctx.stroke();
        ctx.restore();
        ctx.save();
        ctx.translate(20, -40);
        ctx.rotate(0.5);
        rrect(-70, -110, 140, 220, 16);
        ctx.fillStyle = '#1d1849';
        ctx.fill();
        ctx.lineWidth = 8;
        ctx.strokeStyle = C.brass;
        ctx.stroke();
        suit('diamond', 0, 0, 0.4, C.brassLight);
        ctx.restore();
        for (const [x, y] of [[-90, 10], [-20, -10], [60, -20]]) {
          glow(x, y, 40, C.flame);
          star(x, y, 14, C.flame);
        }
      });
    },
    // —— 星匣 ——
    // 牌面匣：同款星匣，正面扇开的三张牌面（红桃 / 黑桃 / 方片）
    standard() {
      casket(() => {
        faceCard(110, 160, '#f3ead6', C.brassDark, 'heart', C.flame, -80, 0, -0.35);
        faceCard(110, 160, '#f3ead6', C.brassDark, 'diamond', C.flame, 80, 0, 0.35);
        faceCard(110, 160, '#f3ead6', C.brassDark, 'spade', C.ink, 0, -20, 0);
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

for (const [group, keys] of Object.entries(V03_GROUPS)) {
  for (const key of keys) {
    const { webp, png } = await page.evaluate(render, key);
    const rel = `public/assets/gen/${group}/${key}.webp`;
    const abs = path.join(ROOT, rel);
    mkdirSync(path.dirname(abs), { recursive: true });
    writeFileSync(abs, Buffer.from(webp.split(',')[1], 'base64'));
    console.log(`${rel}  ${statSync(abs).size} bytes`);
    if (SHEET_DIR) {
      mkdirSync(SHEET_DIR, { recursive: true });
      writeFileSync(path.join(SHEET_DIR, `${group}-${key}.png`), Buffer.from(png.split(',')[1], 'base64'));
    }
  }
}
if (SHEET_DIR) console.log(`1024 原图已存到 ${SHEET_DIR}（不入库）`);
await browser.close();
