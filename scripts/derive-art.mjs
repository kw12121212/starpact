#!/usr/bin/env node
// 把 gflow 生成的原图派生成仓库内使用的资源（缩放 / 转码 / 裁切），并生成 docs/ART_ASSETS.md 清单。
// 原图与 mapping.json 留在本机（不入库）；本脚本只把最终采用图写进仓库。
//
// 用法：node scripts/derive-art.mjs --mapping /path/mapping.json --src-root <原图目录> [--android] [--electron] [--no-manifest] [--rows-json <path>]
//   mapping.json: { key: { media, sourceFile, prompt, aspect, model, creditsBefore, creditsAfter } }
// 依赖 Playwright Chromium 做像素处理（不引入原生图像库）。
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync, existsSync, statSync, rmSync } from 'node:fs';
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
// 原图目录必须显式给出（不把本机路径写进公开仓库）
const SRC_ROOT = arg('--src-root');
if (!SRC_ROOT) {
  console.error('用法：node scripts/derive-art.mjs --mapping <mapping.json> --src-root <原图目录> [--android] [--electron]');
  process.exit(1);
}
const WANT_ANDROID = args.includes('--android');
const WANT_ELECTRON = args.includes('--electron');
// --no-manifest：只派生资源，不重写 docs/ART_ASSETS.md（增量批次用）；--rows-json <path> 把本批清单行导出供手工并入清单
const NO_MANIFEST = args.includes('--no-manifest');
const ROWS_JSON = arg('--rows-json');

const mapping = JSON.parse(readFileSync(MAPPING, 'utf8'));

/** 每个键的派生目标：[相对仓库路径, 宽, 高, 格式, 质量] */
const JOKER_KEYS = [
  'stardust', 'gravel', 'twin-star', 'tri-glow', 'prism', 'afterglow', 'stockpile', 'spatter', 'ember-heart', 'dusk-blade',
  'gilt', 'root-cudgel', 'even-cadence', 'odd-cadence', 'guise', 'grin', 'coffer', 'echo', 'night-veil', 'fourfold',
  'byway', 'mayhem', 'hoard', 'nine-sky', 'flower-vase', 'minstrel', 'corona', 'eclipse', 'crown', 'reprise',
  'polish', 'inscription', 'short-chapter', 'dawn-dew', 'star-weave', 'lone-stake', 'star-interest', 'resonance',
];
const BOSS_KEYS = [
  'grapple', 'flame-sever', 'dim-gold', 'withered-vine', 'black-thorn', 'mind-read', 'shackle', 'old-scar', 'rampart',
  'silver-pin', 'crystal-etch', 'sun-fruit', 'shadow-frond', 'amethyst-colossus', 'scarlet-core', 'blue-chime',
  'dark-lamp', 'star-leak', 'mute-rite', 'silent-echo',
];
/** v0.2 星仪：12 星轨 + 12 星谕 + 8 星变 */
const CONSUMABLE_KEYS = [
  'lone-star', 'twin-birth', 'co-shine', 'tri-star', 'flow-order', 'even-glow', 'full-hall', 'four-signs', 'silver-river',
  'five-lights', 'canopy', 'sky-vault',
  'forge-star', 'spark-flame', 'melt-form', 'night-watch', 'gather-gold', 'split-crystal', 'frost-etch', 'flame-etch',
  'rainbow-etch', 'star-fall', 'guide-star', 'mirror-shade',
  'myriad-form', 'star-cluster', 'void-return', 'quench-star', 'spirit-gather', 'bounty', 'time-extend', 'star-mantle',
];
/** 星匣：三档共用类型图（v0.2 四类 + v0.3 牌面匣） */
const CASKET_KEYS = ['orbit', 'oracle', 'mutation', 'joker', 'standard'];

/** v0.3 星券：8 张永久优惠券（两端带缺口的票券） */
const VOUCHER_KEYS = ['lingering-interest', 'light-shake', 'merchant-pact', 'broad-pact', 'instrument-voucher', 'full-hand', 'returning-spin', 'extended-battle'];
/** v0.3 星签：6 种（垂挂的牌匾） */
const TAG_KEYS = ['glean', 'daybreak', 'orbit-trace', 'oracle-heed', 'mutation-drift', 'whet-card'];

/** @type {Record<string, Array<[string, number, number, 'webp'|'png', number?, object?]>>} */
const TARGETS = {
  logo: [['public/assets/gen/logo.webp', 512, 512, 'webp', 0.9]],
  'card-back': [['public/assets/gen/card-back.webp', 320, 480, 'webp', 0.85]],
  'card-face': [['public/assets/gen/card-face.webp', 256, 384, 'webp', 0.85]],
  // 桌面底图居中放大，裁掉四周画框
  'table-bg': [['public/assets/gen/table-bg.webp', 1600, 900, 'webp', 0.6, { crop: 0.07 }]],
  // 应用图标：裁掉白边，圆角外透明；favicon 同源（小尺寸下比 Logo 更易辨认）
  'app-icon': [
    ['build/icon.png', 512, 512, 'png', undefined, { crop: 0.09, roundRect: 0.22 }],
    ['public/favicon.png', 64, 64, 'png', undefined, { crop: 0.09, roundRect: 0.22 }],
  ],
};
for (const k of JOKER_KEYS) TARGETS[k] = [[`public/assets/gen/jokers/${k}.webp`, 256, 256, 'webp', 0.85]];
for (const k of BOSS_KEYS) TARGETS[k] = [[`public/assets/gen/bosses/${k}.webp`, 256, 256, 'webp', 0.85]];
for (const k of CONSUMABLE_KEYS) TARGETS[k] = [[`public/assets/gen/consumables/${k}.webp`, 256, 256, 'webp', 0.85]];
for (const k of CASKET_KEYS) TARGETS[k] = [[`public/assets/gen/caskets/${k}.webp`, 256, 256, 'webp', 0.85]];
for (const k of VOUCHER_KEYS) TARGETS[k] = [[`public/assets/gen/vouchers/${k}.webp`, 256, 256, 'webp', 0.85]];
for (const k of TAG_KEYS) TARGETS[k] = [[`public/assets/gen/tags/${k}.webp`, 256, 256, 'webp', 0.85]];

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
  for (const dir of ['shared', 'jokers', 'bosses', 'consumables', 'caskets', 'vouchers', 'tags']) candidates.push(`${SRC_ROOT}/${dir}/${entry.media}_1.jpg`);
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
      // canvas 只认 image/jpeg；写成 image/jpg 会悄悄退回 PNG
      const mime = format === 'jpg' ? 'image/jpeg' : `image/${format}`;
      return canvas.toDataURL(mime, quality);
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
/** 派生文件（Android / Electron / favicon）：清单里逐个列出，带来源 key */
const derived = [];
if (WANT_ELECTRON && mapping['app-icon']) {
  mkdirSync(path.join(ROOT, 'build'), { recursive: true });
  writeDataUrl(await render(resolveSource(mapping['app-icon']), 512, 512, 'png', undefined, { crop: 0.09, roundRect: 0.22 }), 'build/icon.png');
  derived.push({ rel: 'build/icon.png', key: 'app-icon', purpose: 'Electron 应用图标（electron-builder）' });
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
        derived.push({ rel: `android/app/src/main/res/mipmap-${density}/ic_launcher.png`, key: 'app-icon', purpose: `Android 启动器图标 ${size}×${size}` });
        derived.push({ rel: `android/app/src/main/res/mipmap-${density}/ic_launcher_round.png`, key: 'app-icon', purpose: `Android 圆形启动器图标 ${size}×${size}` });
      }
      for (const [density, size] of Object.entries(FOREGROUND)) {
        writeDataUrl(await render(logo, size, size, 'png', undefined, { inset: 0.62 }), `android/app/src/main/res/mipmap-${density}/ic_launcher_foreground.png`);
        derived.push({ rel: `android/app/src/main/res/mipmap-${density}/ic_launcher_foreground.png`, key: 'logo', purpose: `Android 自适应图标前景 ${size}×${size}（Logo 居中留安全区）` });
      }
      writeFileSync(
        path.join(androidRes, 'values', 'ic_launcher_background.xml'),
        '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#12123A</color>\n</resources>\n',
      );
      derived.push({ rel: 'android/app/src/main/res/values/ic_launcher_background.xml', key: 'app-icon', purpose: 'Android 自适应图标背景色（取自图标的深靛底色，色值常量）' });
    }
    if (splash) {
      for (const [dir, [w, h]] of Object.entries(SPLASH)) {
        mkdirSync(path.join(androidRes, dir), { recursive: true });
        // 启动图不需要透明：用 JPG（星空渐变用 PNG 体积会大数倍）
        writeDataUrl(await render(splash, w, h, 'jpg', 0.82), `android/app/src/main/res/${dir}/splash.jpg`);
        derived.push({ rel: `android/app/src/main/res/${dir}/splash.jpg`, key: 'splash', purpose: `Android 启动图 ${w}×${h}` });
        const stale = path.join(androidRes, dir, 'splash.png');
        if (existsSync(stale)) rmSync(stale);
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
    if (rel.startsWith('public/assets/gen/')) rows.push({ key, rel, size, ...e });
    else derived.push({ rel, key, purpose: rel === 'public/favicon.png' ? '网站 favicon 64×64' : 'Electron 应用图标（electron-builder）' });
  }
}
const byKey = new Map();
// 全部原图（含没有 web 文件的 splash），按实际调用顺序（mapping 的键插入顺序）
const spentOf = (e) => Math.max(0, (e.creditsBefore ?? 0) - (e.creditsAfter ?? 0));
const calls = Object.entries(mapping).map(([key, e]) => ({ key, ...e }));
for (const c of calls) byKey.set(c.key, c);
const totalSpent = calls.reduce((s, c) => s + spentOf(c), 0);
// 同一文件只登记一次
const DERIVED = [...new Map(derived.map((d) => [d.rel, d])).values()];
const androidCount = DERIVED.filter((d) => d.rel.startsWith('android/')).length;

const USE = {
  logo: '标题页主视觉（LogoMark 占位已替换）、Android 自适应图标前景',
  'app-icon': 'Electron 构建图标 build/icon.png、favicon、Android 启动器图标',
  splash: 'Android 启动图（各密度 splash.jpg）',
  'card-back': '曜果盲注中翻面契符的牌背',
  'card-face': '手牌牌面底图（叠加点数与花色）',
  'table-bg': '全站页面背景',
};
const USE_KIND = {
  consumable: '星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情）',
  casket: '星匣图形（商店星匣位、开匣界面；三档共用类型图）',
  voucher: '星券图形（商店待售星券与已拥有星券列表）',
  tag: '星签图形（选盲界面星签与跳过按钮）',
};
const useOf = (k) =>
  USE[k] ??
  (JOKER_KEYS.includes(k)
    ? '契符图形（对局契符栏、商店货架、契符详情）'
    : BOSS_KEYS.includes(k)
      ? '星蚀图形（选盲/对局页星蚀面板）'
      : CONSUMABLE_KEYS.includes(k)
        ? USE_KIND.consumable
        : CASKET_KEYS.includes(k)
          ? USE_KIND.casket
          : VOUCHER_KEYS.includes(k)
            ? USE_KIND.voucher
            : TAG_KEYS.includes(k)
              ? USE_KIND.tag
              : '图形');

// 逐图读图结论（v0.1.0 于 2026-12-24、v0.2 前 28 张于 2026-12-25、v0.2 替换批 8 张与 v0.3 换图批 27 张于 2026-12-26 用 read_image 逐张看过；全部采用，无废稿）
const REVIEW = {
  logo: '双星交扣于黄铜环内，星轨为衬；无文字，缩到 120px 仍可辨',
  'card-back': '黄铜八角星印 + 轨道环，米白星点铺底，对称，无文字',
  'table-bg': '深靛绒面 + 淡金星座连线；原图四周有画框，派生时居中裁掉 7%',
  'app-icon': '靛底圆角方，黄铜环内金色大星叠米白星；原图有白边，派生时裁 9% 并圆角',
  splash: '黄铜星盘 + 虚线轨道，下方大片深靛留白，适合做启动图',
  'card-face': '米白羊皮纸底 + 极淡星图纹 + 细黄铜内框，无点数字母，够浅可叠深色字',
  stardust: '金色螺旋星云',
  gravel: '金色矿石堆',
  'twin-star': '双星以轨道相连',
  'tri-glow': '三星三角排列',
  prism: '棱镜折光',
  afterglow: '星空下的余晖地平线',
  stockpile: '黄铜封条的米白牌垛',
  spatter: '米白飞溅',
  'ember-heart': '燃烧的红心',
  'even-cadence': '黄铜天平',
  'odd-cadence': '三块刻星符石',
  'root-cudgel': '缠藤木杖',
  byway: '星轨弯道',
  'night-veil': '半透明夜纱',
  fourfold: '四向星芒罗盘',
  'flower-vase': '星花瓶',
  'nine-sky': '层叠云阶',
  hoard: '金币碗',
  minstrel: '山丘上的鲁特琴',
  crown: '黄铜王冠',
  corona: '黑日金冕',
  eclipse: '黑日食环（稀有契符，与星蚀主题呼应）',
  'dusk-blade': '蓝刃短剑',
  grin: '月牙笑面',
  guise: '瓷面具',
  echo: '同心圆环',
  reprise: '双环交扣',
  mayhem: '散乱星群',
  coffer: '星辉宝箱',
  gilt: '黄铜吊坠',
  'amethyst-colossus': '紫晶巨人',
  'black-thorn': '黑棘团',
  'blue-chime': '蓝钟',
  'crystal-etch': '晶体蚀刻',
  'dim-gold': '暗金方牌',
  'flame-sever': '断焰',
  grapple: '黑日钩爪',
  'mind-read': '火环之眼',
  'old-scar': '龟裂石板',
  rampart: '黄铜城门',
  'scarlet-core': '绯红晶心',
  shackle: '双镣黑日',
  'shadow-frond': '银羽',
  'silver-pin': '银针刺牌',
  'sun-fruit': '黑日果',
  'withered-vine': '枯藤缠绕',
  'spirit-gather': '黄铜杯居中，三缕米白灵光沿螺旋轨道汇入杯中；轨道环上有极小占星符号，256px 下几乎不可见',
  bounty: '黄铜丰饶角满溢米白星与星形金币，星座连线铺底；角身有极小刻纹',
  'time-extend': '黄铜沙漏，金色星沙自上腔流入下腔，腰间一圈星座环；环上有极小星座符号',
  'star-mantle': '缀满星辰的深靛斗篷，领口黄铜圆扣，整体展开',
  orbit: '靛底黄铜包边星匣，盖面交错轨道环托一颗米白星',
  oracle: '同款星匣，盖面黄铜星徽向八方放光；侧面有极小星盘刻纹',
  mutation: '同款星匣，盖面紫金相间的六瓣风车',
  joker: '同款星匣，盖面扇开的两张黄铜牌，前牌带星',
  polish: '深靛牌面居中，抛光的黄铜方片与四颗小星芒，右下角搭着米白擦布；无文字',
  inscription: '深靛牌面正中一枚黄铜封蜡压着五角星，外圈一圈米白小星；无文字',
  'short-chapter': '两张深靛小牌叠放（米白红桃 / 黄铜梅花），黄铜书签缎带绕过两牌；缎带上有细小的符号状纹样，256px 下只是装饰点线（已裁定接受）',
  'dawn-dew': '绿叶横过黄铜地平线，叶上露珠内含发光的米白小星，下方桃色黎明天光；无文字',
  'star-weave': '左右两组星座被多股黄铜金线交织，交点处皆为亮星；无文字',
  'lone-stake': '一张深靛牌面（大号黄铜黑桃）独自立在黄铜小画架上，四周空旷星空；无文字',
  'star-interest': '黄铜大星币中央长出米白星苗与两片绿叶，币缘一圈星座符号装饰；无文字',
  resonance: '黄铜音叉顶端一颗米白星，三圈米白共鸣环；无文字',
  'dark-lamp': '珊瑚色日蚀与暗影之眼，三张灰旧的人头牌倚立，一盏将熄的铁油灯；牌面无字母',
  'star-leak': '倾倒开裂的深靛星币罐，黄铜星币从裂缝漏入黑水；无文字',
  'mute-rite': '星图卷轴被黄铜封条与挂锁锁住，背后日蚀与黑烟；无文字',
  'silent-echo': '开裂的黄铜号角被珊瑚红斜线划过，无声波环；无文字',
  'lingering-interest': '两端带缺口的黄铜票券，新月拖着余辉，下方三枚小币；无文字',
  'light-shake': '票券上一颗米白星被两支环形箭头摇动，带动势线；无文字',
  'merchant-pact': '票券上的黄铜天平，一端深靛小牌、一端叠起的金币；无文字',
  'broad-pact': '票券上六个牌槽，中间两个亮起；无文字',
  'instrument-voucher': '票券上三条弧形轨道各托一颗米白星；无文字',
  'full-hand': '票券上扇开的空白深靛牌，最右一张发亮；无文字',
  'returning-spin': '票券上一张深靛牌沿回旋箭头绕回起点；无文字',
  'extended-battle': '票券上一排淡牌影，末端多出一张发亮的牌，券角四个花色徽记；无文字',
  glean: '垂挂牌匾前一只系黄铜绳的米白钱袋，下方几小堆金币；无文字',
  daybreak: '牌匾上晨星升过黄铜地平线，一支米白箭头上扬；无文字',
  'orbit-trace': '牌匾上一颗星沿金色椭圆轨道拖出光点轨迹；无文字',
  'oracle-heed': '牌匾上米白八角星被一道黄铜聆听弧（耳形卷尾）环抱；无文字',
  'mutation-drift': '牌匾上紫色晶茧裂开，飞出星翼蛾；无文字',
  'whet-card': '牌匾下方灰色磨石磨着深靛牌的牌边，火星四溅；牌面与匾上为星座轮；无文字',
  standard: '黄铜与深靛星匣，匣盖扇开三张米白牌（红桃 / 黑桃 / 方片金徽），与既有 4 类星匣同族；无文字',
};

// 批次（按调用顺序切分）：每批前后各查一次余额
const BATCHES = [
  { name: '公共图', keys: ['logo', 'card-back', 'table-bg', 'app-icon', 'splash'] },
  { name: '契符（v0.1.0）', keys: JOKER_KEYS.slice(0, 30) },
  { name: '星蚀（v0.1.0）', keys: BOSS_KEYS.slice(0, 16) },
  { name: '牌面底图', keys: ['card-face'] },
  { name: '星轨', keys: CONSUMABLE_KEYS.slice(0, 12) },
  { name: '星谕', keys: CONSUMABLE_KEYS.slice(12, 24) },
  { name: '星变（v0.2，前 4 张）', keys: CONSUMABLE_KEYS.slice(24, 28) },
  { name: '星变（v0.2 替换）', keys: CONSUMABLE_KEYS.slice(28) },
  { name: '星匣（v0.2 替换）', keys: CASKET_KEYS.slice(0, 4) },
  { name: '契符（v0.3）', keys: JOKER_KEYS.slice(30) },
  { name: '星蚀（v0.3）', keys: BOSS_KEYS.slice(16) },
  { name: '星券（v0.3）', keys: VOUCHER_KEYS },
  { name: '星签（v0.3）', keys: TAG_KEYS },
  { name: '牌面匣（v0.3）', keys: ['standard'] },
];

const lines = [];
lines.push('# 美术资源清单（gflow 生成）');
lines.push('');
lines.push('本游戏的位图全部是 gflow 原图，由 Google Flow（`gflow` CLI，`gflow image t2i`，模型 NARWHAL）按原创提示词生成。无任何第三方游戏素材。');
lines.push('生成日期见各张记录（v0.1.0 为 2026-12-24，v0.2 前 28 张为 2026-12-25，v0.2 替换批 8 张与 v0.3 换图批 27 张为 2026-12-26）。提示词统一风格：星座/占星题材、深靛夜空 + 黄铜金 + 星光米白、扁平插画、无文字无水印。');
lines.push('');
lines.push(`gflow 原图 ${calls.length} 张（公共图 ${calls.filter((c) => ![...JOKER_KEYS, ...BOSS_KEYS, ...CONSUMABLE_KEYS, ...CASKET_KEYS, ...VOUCHER_KEYS, ...TAG_KEYS].includes(c.key)).length}、契符 ${JOKER_KEYS.length}、星蚀 ${BOSS_KEYS.length}、星仪 ${CONSUMABLE_KEYS.length}、星匣 ${CASKET_KEYS.length}、星券 ${VOUCHER_KEYS.length}、星签 ${TAG_KEYS.length}），全部采用、废弃 0 张，每张都经读图确认清晰、无文字、风格统一、贴合概念。`);
lines.push(`仓库入库：web 文件 ${rows.length} 个（public/assets/gen，WebP，全部由 gflow 原图派生）+ 派生文件 ${DERIVED.length} 个（favicon、Electron 图标${androidCount ? `、Android 启动器图标 / 自适应前景 / 启动图 / 背景色 ${androidCount} 个` : ''}）。原图与中间图不入库。`);
lines.push('');
lines.push('## 批次与 credits');
lines.push('');
lines.push('每张单独调用一次 t2i，调用前后各查一次余额；下表按批次汇总（批次内逐张余额见后文「逐张记录」）。');
lines.push('');
lines.push('| 批次 | 张数 | 批前余额 | 批后余额 | 实际消耗 |');
lines.push('|---|---|---|---|---|');
for (const b of BATCHES) {
  const cs = b.keys.map((k) => byKey.get(k)).filter(Boolean);
  const before = cs[0]?.creditsBefore;
  const after = cs[cs.length - 1]?.creditsAfter;
  const spent = cs.reduce((s, c) => s + spentOf(c), 0);
  lines.push(`| ${b.name}（${cs.length} 张） | ${cs.length} | ${before} | ${after} | ${spent} |`);
}
lines.push('');
lines.push(`合计消耗 credits：${totalSpent}（余额 976 → 976）。`);
lines.push('');
lines.push('gflow 传参错误记录（均未扣费、未重试、已改为单条 t2i）：① `gflow image batch … --project` 报 `No such option \'--project\'`（退出码 2）；② `gflow image t2i --prompts-file … --json` 报 `--json is single-prompt only`（`charged: no`）。');
lines.push('');
lines.push('## 逐张记录');
lines.push('');
lines.push('| # | 键 | 模型 | 生成前余额 | 生成后余额 | 本次消耗 |');
lines.push('|---|---|---|---|---|---|');
calls.forEach((c, i) => {
  lines.push(`| ${i + 1} | ${c.key} | ${c.model ?? 'NARWHAL'} | ${c.creditsBefore ?? '-'} | ${c.creditsAfter ?? '-'} | ${spentOf(c)} |`);
});
lines.push('');
lines.push(`## 采用的图（web 文件 ${rows.length} 个）`);
lines.push('');
lines.push('| 文件 | 用途 | 体积 | 模型 | media id | 生成文件名 | 宽高比 | 读图结论 |');
lines.push('|---|---|---|---|---|---|---|---|');
for (const r of rows) {
  lines.push(`| \`${r.rel}\` | ${useOf(r.key)} | ${(r.size / 1024).toFixed(1)} KB | ${r.model ?? 'NARWHAL'} | \`${r.media}\` | \`${r.media}_1.jpg\` | ${r.aspect} | ${REVIEW[r.key] ?? '采用'} |`);
}
lines.push('');
lines.push(`## 派生文件（${DERIVED.length} 个：favicon / Electron / Android）`);
lines.push('');
lines.push('| 文件 | 用途 | 源图 key | 源图 media id | 生成文件名 | 体积 | credits |');
lines.push('|---|---|---|---|---|---|---|');
for (const d of DERIVED) {
  const e = byKey.get(d.key);
  const abs = path.join(ROOT, d.rel);
  const size = existsSync(abs) ? statSync(abs).size : 0;
  lines.push(`| \`${d.rel}\` | ${d.purpose} | ${d.key} | \`${e?.media}\` | \`${e?.media}_1.jpg\` | ${(size / 1024).toFixed(1)} KB | ${spentOf(e ?? {})} |`);
}
lines.push('');
lines.push('派生文件不再消耗 credits（均为已采用原图的缩放 / 裁切 / 转码）。');
lines.push('');
lines.push('## 提示词');
lines.push('');
for (const [key, e] of byKey) {
  lines.push(`### ${key}`);
  lines.push('');
    lines.push(`- 模型：${e.model ?? 'NARWHAL'}，media id：\`${e.media}\`${e.projectId ? `，项目：\`${e.projectId}\`` : ''}，生成日期：${e.date ?? '2026-12-24'}，credits 消耗：${spentOf(e)}`);
  lines.push(`- prompt：${e.prompt}`);
  lines.push('');
}
lines.push('## 派生');
lines.push('');
lines.push('`node scripts/derive-art.mjs --mapping <mapping.json> --src-root <原图目录> --android --electron` 用 Playwright Chromium 把原图缩放/转码为上表文件（WebP/PNG）；Android 启动器图标（mipmap 48–192）、自适应图标前景（108–432，Logo 居中留安全区）、各密度启动图（JPG）、Electron 图标与 favicon 均由同一批产物派生。派生处理：`table-bg` 裁边 7% 去画框；`app-icon` 裁边 9% 去白边并做圆角。');
if (ROWS_JSON) {
  writeFileSync(ROWS_JSON, JSON.stringify({ rows, calls }, null, 2));
  console.log(`清单行已导出 ${ROWS_JSON}`);
}
if (!NO_MANIFEST) {
  mkdirSync(path.join(ROOT, 'docs'), { recursive: true });
  writeFileSync(path.join(ROOT, 'docs/ART_ASSETS.md'), lines.join('\n') + '\n');
  console.log(`写入 ${produced.length} 个资源与 docs/ART_ASSETS.md`);
} else {
  console.log(`写入 ${produced.length} 个资源（--no-manifest：未改 docs/ART_ASSETS.md）`);
}
