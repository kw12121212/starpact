// [req:player-experience#v09-button-text-layout]
// v0.9 按钮文字规范：CSS 基础规则守卫（单测环境没有布局引擎，这里守「让几何断言成立的那几条规则确实存在且口径一致」；
// 真实几何见 tests/e2e/v09-button-text-layout.spec.ts）。任务⑦变异「去掉 .btn nowrap」在 E2E 里抓不到（文案已缩短、各容器有自己的 nowrap），
// 由这里的基类守卫兜底。
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MOBILE, declsOf, findRules } from './cssParse';

const css = readFileSync('src/ui/styles/global.css', 'utf8');
const src = (p: string) => readFileSync(`src/${p}`, 'utf8');

describe('v09 按钮文字规范 · CSS 基础规则', () => {
  it('.btn 基类：单行（nowrap）、居中、不用省略号；.option-btn 是唯一写死 normal / left 的例外；.icon-btn 不收缩', () => {
    const btn = declsOf(css, '.btn')!;
    expect(btn['white-space'], '按钮文案单行').toBe('nowrap');
    expect(btn['text-align'], '按钮文案居中').toBe('center');
    expect(btn['text-overflow'] ?? 'clip', '不用省略号').not.toBe('ellipsis');
    const opt = declsOf(css, '.option-btn')!;
    expect(opt['white-space'], '新局选项卡片例外：说明可换行').toBe('normal');
    expect(opt['text-align'], '新局选项卡片例外：左对齐').toBe('left');
    expect(declsOf(css, '.icon-btn')!['flex-shrink'], '弹层标题 1.3× 变长时 × 不被压到 <44').toBe('0');
    // 没有任何按钮规则用省略号（图鉴统计标签 .alm-stats dt 的省略号不在按钮范围）
    const rules = css.split('}');
    const ellipsisOnBtn = rules.filter((r) => /\.btn|button/.test(r) && /text-overflow: ellipsis/.test(r)); // 字面量匹配（扫描的盘符正则会误判「冒号+反斜杠」序列）
    expect(ellipsisOnBtn, '按钮不用省略号裁切').toEqual([]);
  });

  it('对局底栏（B-01 / B-02）：手机三按钮 flex-basis 0 均分 + min-width max-content（放大字体按内容分宽）；工具行内边距 ≥8', () => {
    const bar = declsOf(css, '.round .actions .btn', MOBILE)!;
    expect(bar['flex']).toBe('1 1 0');
    expect(bar['min-width'], '放大字体时不被压到比文字窄').toBe('max-content');
    expect(findRules(css, { selector: '.round .actions .btn', parents: MOBILE }).some((r) => r.decls['white-space'] === 'nowrap'), '底栏按钮单行').toBe(true);
    const tools = declsOf(css, '.hand-tools .btn:not(.icon-btn)', MOBILE)!;
    expect(parseInt(tools['padding-left']!, 10)).toBeGreaterThanOrEqual(8);
  });

  it('星签行确认组（B-03 / B-16）：.tag-row 可换行、确认组独占整行；确认态确认 2 / 取消 1、提示另起一行', () => {
    expect(declsOf(css, '.tag-row')!['flex-wrap'], '桌面也允许换行').toBe('wrap');
    expect(declsOf(css, '.tag-row .confirm-group')!['flex'], '确认组独占说明下方整行').toBe('1 0 100%');
    const pending = findRules(css, { selector: ".tag-row .confirm-group[data-pending='true'] .btn" });
    expect(pending.at(-1)!.decls['flex'], '确认态确认按钮 2 份').toBe('2 1 0');
    expect(findRules(css, { selector: ".tag-row .confirm-group[data-pending='true'] .btn:not(.confirm-active)" }).at(-1)!.decls['flex'], '取消 1 份').toBe('1 1 0');
    expect(findRules(css, { selector: '.tag-row .confirm-group .confirm-hint' }).at(-1)!.decls['order'], '提示另起一行').toBe('3');
    // Gate 2 MUST-1（偏心点击回归）：手机两态跳过 / 确认按钮都固定 (行宽 − 8px) × 2/3，取消占 1/3 且内边距收到 8（1.3 倍「Cancel」才放得下）
    const twoThirds = '0 0 calc((100% - 8px) * 2 / 3)';
    expect(findRules(css, { selector: '.tag-row .confirm-group .btn', parents: MOBILE }).at(-1)!.decls['flex'], '手机点前跳过按钮固定 2/3（不再占满整行）').toBe(twoThirds);
    expect(findRules(css, { selector: ".tag-row .confirm-group[data-pending='true'] .btn.confirm-active", parents: MOBILE }).at(-1)!.decls['flex'], '手机确认态确认按钮同样 2/3（原位）').toBe(twoThirds);
    expect(findRules(css, { selector: ".tag-row .confirm-group[data-pending='true'] .btn:not(.confirm-active)", parents: MOBILE }).at(-1)!.decls['padding-inline'], '手机取消在 1/3 行宽里内边距 8').toBe('8px');
  });

  it('设置 / 帮助（B-04 / B-05 / B-06）：更新开关与目录按钮居中；目录按钮 ::after 指示随 aria-expanded；目录项 keep-all 且 pill 不收缩', () => {
    expect(declsOf(css, '.update-toggle')!['text-align'], 'B-04 自动检查更新按钮居中').toBe('center');
    const nav = declsOf(css, '.help-nav-toggle')!;
    expect(nav['text-align'], 'B-05 目录按钮居中').toBe('center');
    expect(nav['position'], '箭头绝对定位的锚点').toBe('relative');
    expect(css, 'B-05 展开指示').toMatch(/\.help-nav-toggle::after\s*\{[^}]*position: absolute/);
    expect(css, 'B-05 aria-expanded 切换指示').toMatch(/\.help-nav-toggle\[aria-expanded='true'\]::after/);
    const link = declsOf(css, '.help-nav-link')!;
    expect(link['text-align'], '目录项左对齐例外').toBe('left');
    expect(link['word-break'], '目录项不词内断行').toBe('keep-all');
    expect(declsOf(css, '.help-nav-link', MOBILE)!['flex'], 'pill 整颗换行、不被 shrink').toBe('0 0 auto');
    const help = src('ui/components/HelpDialog.tsx');
    expect(help, '目录项不是 .btn（不在通用契约里）').not.toMatch(/className="btn help-nav-link"/);
    expect(help, '目录项用 navLabel（B-06 新 key）').toContain("s.navLabel ? s.navLabel : s.label");
  });

  it('非按钮标签（B-07 / B-08 / B-09）：胶囊不收缩 + nowrap；空槽 height auto / min-height 36 / keep-all；读心提示条无 max-height / overflow hidden', () => {
    const pill = declsOf(css, '.blind-progress > li')!;
    expect(pill['flex'], '胶囊整颗换行').toBe('0 0 auto');
    expect(pill['white-space'], '胶囊内不断词').toBe('nowrap');
    expect(declsOf(css, '.blind-progress', MOBILE)!['flex-wrap'], '手机只在胶囊边界换行').toBe('wrap');
    const slot = declsOf(css, '.joker-row.empty .jslot')!;
    expect(slot['height'], '空槽随字体增高').toBe('auto');
    expect(slot['min-height'], '空槽最小高 36').toBe('36px');
    expect(slot['word-break'], '空槽不词内断行').toBe('keep-all');
    const warn = declsOf(css, '.round .actions .mind-read-warning', MOBILE)!;
    expect(warn['max-height'], '读心提示条不再写死 max-height').toBe('none');
    expect(warn['overflow'], '读心提示条不再裁切').toBe('visible');
  });

  it('终局 / 确认组 / 焦点 / 开关（B-12 ~ B-15）：次级组两列网格；导入 / 选目标按钮组间距与撑满；焦点环 box-shadow（含 .confirm-active）；声音开关同宽', () => {
    const sec = declsOf(css, '.run-end-secondary', MOBILE)!;
    expect(sec['display'], 'B-12 两列网格').toBe('grid');
    expect(sec['grid-template-columns']).toBe('repeat(2, minmax(0, 1fr))');
    expect(findRules(css, { selector: "[data-testid='import-overwrite-confirm'] > .row.wrap", parents: MOBILE }).at(-1)!.decls['margin-top'], 'B-13 与上方内容间距').toBe('8px');
    expect(findRules(css, { selector: "[data-testid='target-picker'] > .row.wrap .btn", parents: MOBILE }).at(-1)!.decls['flex'], 'B-13 撑满一行').toBe('1 1 0');
    const focus = findRules(css, { selector: '.btn:focus-visible' }).at(-1)!.decls;
    expect(focus['outline'], 'Gate 2 NIT-1：B-14 焦点 outline 是 3px 透明兜底（高对比度模式去掉 box-shadow 时焦点仍可见），可见焦点环仍是 box-shadow').toBe('3px solid transparent');
    expect(focus['box-shadow'], 'B-14 随圆角的 box-shadow 焦点环').toMatch(/0 0 0 2px var\(--ink\),\s*0 0 0 5px var\(--brass-2\)/);
    expect(declsOf(css, '.confirm-active')!['outline'], 'B-14 确认态不再用直角 outline').toBe('none');
    expect(declsOf(css, '.btn.confirm-active:focus-visible')!['box-shadow'], 'B-14 确认态聚焦再套 3px 浅金（不只 2px）').toMatch(/0 0 0 7px var\(--brass-2\)/);
    const snd = findRules(css, { selector: '.audio-settings .audio-row > .btn' }).at(-1)!.decls;
    expect(snd['width'], 'B-15 声音开关同宽（64 会把 360 英文滑杆挤到 76 < 80）').toBe('56px');
    expect(findRules(css, { selector: '.audio-settings .audio-row + .audio-row' }).at(-1)!.decls['margin-top'], 'B-15 行距 ≥8').toBe('8px');
  });
});
