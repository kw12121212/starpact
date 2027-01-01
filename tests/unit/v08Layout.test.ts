// [req:player-experience#v08-mobile-layout-and-controls]
// v0.8 任务 1：手机端布局与按钮修复的样式 / 结构守卫（V8-02…V8-34 中纯样式或组件结构项）。
// 单测环境没有布局引擎，这里断言的是「让实测问题消失的那条规则 / 结构确实存在且口径正确」；
// 真实几何（宽高、溢出、遮挡）由 tests/e2e/v08-layout.spec.ts 在 360 / 390 / 1280 下测量。
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MOBILE, composite, contrastRatio, declsOf, findRules, hexToRgb, parseRgba, rootVars, stripComments } from './cssParse';
import { screenScrollKey } from '../../src/ui/screenScroll';
import { softHyphens, stripSoftHyphens } from '../../src/ui/displayText';

const css = readFileSync('src/ui/styles/global.css', 'utf8');
const src = (p: string) => readFileSync(`src/${p}`, 'utf8');

describe('V8-02 帮助示例的花色图标：尺寸与颜色规则覆盖示例正文，四种花色在深色底上对比 ≥4.5:1', () => {
  it('.help-ex .suit-glyph 有 12px 的宽高（规则原先只写了 .help-example，示例正文 .help-ex-body 没被覆盖 → 252–624px 巨图）', () => {
    const size = declsOf(css, '.help-ex .suit-glyph');
    expect(size, '需要与 .help-example .suit-glyph 同组的 .help-ex .suit-glyph 规则').toBeDefined();
    expect(size!['width']).toBe('12px');
    expect(size!['height']).toBe('12px');
    // 与旧容器同一条规则（选择器列表同时含两者），避免两处口径漂移
    const rules = findRules(css, { selector: '.help-example .suit-glyph' });
    expect(rules.some((r) => r.selector.split(',').map((s) => s.trim()).includes('.help-ex .suit-glyph'))).toBe(true);
  });

  it('四种花色在 .help-ex 的深色示例底上对比度都 ≥4.5:1（黑桃不再取牌面墨色 --card-ink）', () => {
    const vars = rootVars(css);
    const holder = findRules(css, { selector: '.help-example' }).find((r) => '--club' in r.decls);
    expect(holder, '找不到定义 --club 的深色容器规则').toBeDefined();
    expect(holder!.selector.split(',').map((s) => s.trim()), '深色容器选择器列表须含 .help-ex').toContain('.help-ex');
    for (const [k, v] of Object.entries(holder!.decls)) if (k.startsWith('--')) vars[k] = v;
    const modalBg = hexToRgb(vars['--ink-2']!)!;
    // .help-ex 作为 details 块的规则（带 background 的那条；选择器列表里还另有一条深色容器规则）
    const exBlock = findRules(css, { selector: '.help-ex' }).find((r) => 'background' in r.decls);
    expect(exBlock, '找不到 .help-ex 块的背景规则').toBeDefined();
    const exBgRaw = exBlock!.decls['background']!;
    const exBg = composite(parseRgba(exBgRaw)!, modalBg);
    for (const suit of ['spades', 'hearts', 'diamonds', 'clubs']) {
      const color = declsOf(css, `.help-ex .suit-glyph.suit-${suit}`)!.color!;
      const m = /^var\((--[a-z]+)\)$/.exec(color);
      expect(m, `${suit}: ${color}`).not.toBeNull();
      const rgb = hexToRgb(vars[m![1]!]!);
      expect(rgb, `${suit}: 变量 ${m![1]}=${vars[m![1]!]}`).not.toBeNull();
      const ratio = contrastRatio(rgb!, exBg);
      expect(ratio, `${suit} 对比度`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('示例正文确实用 suit-glyph 类渲染花色（选择器能命中）', () => {
    const help = src('ui/components/HelpDialog.tsx');
    expect(help).toMatch(/className=\{`suit-glyph suit-\$\{p\.suit\}`\}/);
    expect(help).toContain('className="help-ex-body"');
  });
});

describe('V8-03 一键取消选中移出底栏：底栏始终是出牌 / 弃牌 / 排序三个等宽按钮', () => {
  it('Round.tsx：clear-selection 在手牌工具行（hand-tools）里、selected-count 之后，不在 .actions 里', () => {
    const round = src('ui/screens/Round.tsx');
    const tools = round.indexOf('className="row hand-tools"');
    const count = round.indexOf('data-testid="selected-count"');
    const clear = round.indexOf('data-testid="clear-selection"');
    const bottom = round.indexOf('<section className="round-bottom">');
    expect(tools).toBeGreaterThan(0);
    expect(clear, 'clear-selection 应在手牌工具行内').toBeGreaterThan(count);
    expect(clear).toBeLessThan(bottom);
    expect(count).toBeGreaterThan(tools);
    // has-clear（为底栏第四个按钮收窄内边距的类）随按钮一起移除
    expect(round).not.toContain('has-clear');
    expect(stripComments(css)).not.toContain('.actions.has-clear');
  });

  it('工具行里的 clear-selection 保持 ≥44×44（.icon-btn 的 --tap）且不收缩', () => {
    expect(declsOf(css, '.icon-btn')!['width']).toBe('var(--tap)');
    expect(declsOf(css, '.clear-selection')!['flex']).toBe('0 0 auto');
  });
});

describe('V8-04 英文设置弹层 BGM / 音效滑杆对齐且不出界', () => {
  it('手机：.audio-row 用固定标签列 + 可收缩控件列的网格；滑杆 min-width:0', () => {
    const row = declsOf(css, '.audio-row', MOBILE);
    expect(row, '需要 @media (max-width: 900px) 下的 .audio-row 规则').toBeDefined();
    expect(row!['display']).toBe('grid');
    expect(row!['grid-template-columns']).toMatch(/^[^ ]+ +minmax\(0, 1fr\)$/);
    expect(declsOf(css, '.audio-range', MOBILE)!['min-width']).toBe('0');
    expect(declsOf(css, '.audio-controls', MOBILE)!['min-width']).toBe('0');
  });
});

describe('V8-05 / V8-06 商店底栏与标题页底部按钮等高、不折行', () => {
  it('V8-05 手机 .shop-actions 拉伸等高、按钮文字不折行', () => {
    expect(declsOf(css, '.shop-actions', MOBILE)!['align-items']).toBe('stretch');
    const btn = declsOf(css, '.shop-actions .btn', MOBILE)!;
    expect(btn['white-space']).toBe('nowrap');
    // v0.9 N-08 / Gate 2：底栏按钮左右内边距 ≥8px（读真正生效的共享规则；原 8px 死规则已删）
    expect(parseInt(btn['padding-left']!, 10), 'padding-left ≥8').toBeGreaterThanOrEqual(8);
    expect(parseInt(btn['padding-right']!, 10), 'padding-right ≥8').toBeGreaterThanOrEqual(8);
  });

  it('V8-06 标题页底部四个入口是等宽等高的 2×2 网格（标题菜单任何视口都是 360px 宽），文字不折行', () => {
    expect(src('ui/screens/Title.tsx')).toMatch(/className="row title-links"/);
    const base = declsOf(css, '.title-links');
    expect(base!['display']).toBe('grid');
    expect(base!['grid-template-columns']).toBe('repeat(2, minmax(0, 1fr))');
    expect(base!['align-items']).toBe('stretch');
    expect(declsOf(css, '.title-links .btn')!['white-space']).toBe('nowrap');
    // 英文 Export Save / Import Save（v0.9 定稿缩短）在 2 列（约 176px）里放得下；4 列（84px）会截断
    expect(base!['grid-template-columns']).not.toContain('repeat(4');
    // v0.9 按钮文字规范：入口按钮内边距 ≥8（原 6px）
    expect(parseInt(declsOf(css, '.title-links .btn')!['padding-left']!, 10)).toBeGreaterThanOrEqual(8);
  });
});

describe('V8-11 离开商店进入选盲页滚回顶部', () => {
  it('切屏滚顶的键：标题页一个键；局内按阶段——阶段不变键不变（出牌 / 演出期间不滚），商店 → 选盲键变化', () => {
    expect(screenScrollKey({ screen: 'title', run: null })).toBe('title');
    const run = (phase: string) => ({ screen: 'game' as const, run: { phase } });
    expect(screenScrollKey(run('shop'))).not.toBe(screenScrollKey(run('blind-select')));
    expect(screenScrollKey(run('round'))).toBe(screenScrollKey(run('round')));
    expect(screenScrollKey(run('blind-select'))).not.toBe(screenScrollKey(run('round')));
    expect(screenScrollKey(run('cashout'))).not.toBe(screenScrollKey(run('shop')));
  });

  it('App 在这个键变化时 window.scrollTo(0, 0)（layout effect，先于引导把目标滚入视口）', () => {
    const app = src('ui/App.tsx');
    expect(app).toContain('screenScrollKey(state)');
    expect(app).toMatch(/useLayoutEffect\(\(\) => \{\s*window\.scrollTo\(0, 0\);/);
  });
});

describe('V8-12 对局工具行与首排手牌间距 ≥12px（选中 / 计分抬起的牌不压按钮）', () => {
  it('手机：手牌行顶部留 12px（放在手牌行而不是工具行：工具行保持 44px 的分带上限）', () => {
    for (const sel of ['.round .hand-row', '.round .hand-row.stacked']) {
      const rules = findRules(css, { selector: sel, parents: MOBILE });
      expect(rules.at(-1)!.decls['padding-top'], sel).toBe('12px');
    }
    // 工具行自身不再额外加内边距
    const tools = findRules(css, { selector: '.round .hand-levels-row', parents: MOBILE });
    for (const r of tools) expect(r.decls['padding'] ?? '0', '工具行 padding').not.toMatch(/12px/);
  });
});

describe('V8-13 / V8-32 星签说明占满宽度、跳过确认在原位', () => {
  it('手机：跳过按钮所在的 confirm-group 独占说明下方整行（说明不再被挤成窄条；确认态按钮不换位）', () => {
    expect(declsOf(css, '.tag-row .confirm-group', MOBILE)!['flex']).toBe('1 0 100%');
  });
});

describe('V8-17 360 宽 11 张手牌两排放下（不再有被底栏挡住的第三排）', () => {
  it('≤360px：11 张时手牌宽 52px（6×52 + 5×4 = 352 ≤ 可用宽），仍 ≥44 可点', () => {
    const narrow = findRules(css, { selector: '.round .hand-row[data-count=\'11\'] .pcard', parents: '@media (max-width: 360px)' });
    expect(narrow, '需要 @media (max-width: 360px) 下的规则').toHaveLength(1);
    expect(narrow[0]!.decls['width']).toBe('52px');
    const base = declsOf(css, '.round .hand-row[data-count=\'11\']', MOBILE)!;
    expect(base['column-gap']).toBe('4px');
  });
});

describe('V8-18 360 英文 Boss 局底注「1 / 8」不竖折', () => {
  it('手机：.blind-info .kv 的取值不换行', () => {
    expect(findRules(css, { selector: '.blind-info .kv dd', parents: MOBILE }).at(-1)!.decls['white-space']).toBe('nowrap');
  });
});

describe('V8-19 / V8-20 手机契符槽同排等宽，360 英文满槽不被裁', () => {
  it('手机：.joker-row 不换行、卡片 / 槽按可用宽度等分（flex: 1 1 0 + min-width: 0），上限 68px', () => {
    expect(declsOf(css, ".joker-row:not([data-slots='6'])", MOBILE)!['flex-wrap']).toBe('nowrap');
    for (const sel of [".joker-row:not([data-slots='6']) .jcard", ".joker-row:not([data-slots='6']) .jslot"]) {
      const d = declsOf(css, sel, MOBILE)!;
      expect(d, sel).toBeDefined();
      expect(d['flex'], sel).toBe('1 1 0');
      expect(d['min-width'], sel).toBe('0');
      expect(d['max-width'], sel).toBe('68px');
    }
    // 6 槽（广契券）不套用：行上带 data-slots（JokerRow 给 limit），CSS 按它排除
    expect(src('ui/components/JokerRow.tsx')).toContain('data-slots={limit}');
  });
});

describe('V8-22 手机计分明细右侧被裁时有渐隐提示', () => {
  it('明细外包一层 breakdown-wrap，手机在右侧压一条渐隐（不挡点击）', () => {
    const round = src('ui/screens/Round.tsx');
    expect(round).toMatch(/<div className="breakdown-wrap">\s*<div className="breakdown hand-eval-breakdown"/);
    const fade = findRules(css, { selector: '.breakdown-wrap::after', parents: MOBILE })[0];
    expect(fade, '需要手机 @media 下的 .breakdown-wrap::after 渐隐').toBeDefined();
    expect(fade!.decls['background-image']).toMatch(/linear-gradient\(to right, transparent,/);
    expect(fade!.decls['pointer-events']).toBe('none');
    expect(declsOf(css, '.breakdown-wrap')!['position']).toBe('relative');
  });
});

describe('V8-23 Lv 标签不被长牌型名拉宽', () => {
  it('手机：.round .hand-eval-row .hand-level 不随网格列拉伸', () => {
    expect(findRules(css, { selector: '.round .hand-eval-row .hand-level', parents: MOBILE }).at(-1)!.decls['justify-self']).toBe('start');
  });
});

describe('V8-26 帮助「示例 / Example」标签不竖断', () => {
  it('.help-example-label 不换行、不收缩', () => {
    const d = declsOf(css, '.help-example-label')!;
    expect(d['white-space']).toBe('nowrap');
    expect(d['flex']).toBe('none');
  });
});

describe('V8-28 商店去掉压卡片顶边的「已售出」浮标（只留按钮状态）', () => {
  it('Shop.tsx 不再渲染 .sold-tag，data-sold 与按钮禁用态保留', () => {
    const shop = src('ui/screens/Shop.tsx');
    expect(shop).not.toContain('sold-tag');
    expect(shop).toContain("data-sold={item.sold ? 'true' : 'false'}");
    expect(shop).toContain("data-sold={casket.sold ? 'true' : 'false'}");
    expect(shop).toContain("? t('sold')");
    expect(stripComments(css)).not.toContain('.sold-tag');
  });
});

describe('V8-31 手机选盲预览统计压成一行', () => {
  it('手机：#round-preview 的 kv 三组 dt/dd 同排', () => {
    const d = declsOf(css, "[data-testid='round-preview'] .kv", MOBILE);
    expect(d, '需要手机 @media 下的 round-preview .kv 规则').toBeDefined();
    expect(d!['grid-template-columns']).toBe('auto 1fr auto 1fr auto 1fr');
    expect(declsOf(css, "[data-testid='round-preview'] .kv dd", MOBILE)!['white-space']).toBe('nowrap');
  });
});

describe('V8-34 360 英文工具行「Deck 44 / 52」不折行', () => {
  it('手牌 / 牌堆计数各自不换行，工具行可换行到下一行而不是把计数挤成三行', () => {
    expect(declsOf(css, '.hand-meta > span')!['white-space']).toBe('nowrap');
    expect(findRules(css, { selector: '.hand-levels-row' }).at(-1)!.decls['flex-wrap']).toBe('wrap');
    // 手机：两个计数上下各占一行（整组保持一行高），工具按钮收紧内边距，390 英文选牌后仍是一行
    // （fix-v08-r01-hand-shift 进一步收到 4px / 13px，让 360 / 375 英文含「×」也放得下；见下方 R-01 守卫）
    const meta = declsOf(css, '.hand-meta', MOBILE)!;
    expect(meta['flex-direction']).toBe('column');
    // v0.9 按钮文字规范（B-11）：工具行文字按钮内边距 ≥8（原 4px），配合牌型等级按钮文案 Levels 仍放得下
    expect(parseInt(declsOf(css, '.hand-tools .btn:not(.icon-btn)', MOBILE)!['padding-left']!, 10), '工具行文字按钮内边距 ≥8').toBeGreaterThanOrEqual(8);
  });
});

// [req:player-experience#v08-mobile-layout-and-controls] [req:player-experience#v08-help-onboarding-and-feedback]
// fix-v08-reverify：铁匠 v0.8.0 RC 玩家视角复验（qa/starpact-v08-player-reverify/REVERIFY-REPORT.md）N-02 / N-03 / N-05 / N-06 的样式与结构守卫。
// 单测环境没有布局引擎：这里守「让实测问题消失的那条规则 / 结构确实存在」；真实几何见 tests/e2e/v08-layout.spec.ts 的 fix-v08-reverify 用例。
describe('fix-v08-reverify · 铁匠复验的样式 / 结构修复', () => {
  it('N-02 手机：终局页 .run-end-jokers 宽度 100%，契符按可用宽度等分、不再随内容收缩挤成竖条；桌面不变', () => {
    const rules = findRules(css, { selector: '.run-end-jokers', parents: MOBILE });
    expect(rules, '需要手机 @media 下的 .run-end-jokers 规则').toHaveLength(1);
    expect(rules[0]!.decls['width']).toBe('100%');
    const desktop = declsOf(css, '.run-end-jokers');
    expect(desktop, '桌面规则保留').toBeDefined();
    expect(desktop!['width'], '桌面不改宽度').toBeUndefined();
  });

  it('N-03 / N-04：没出过牌时明细提示行始终占一行高（占位文字隐藏也不塌陷）；首次提示是该行里不可点的文字', () => {
    const round = src('ui/screens/Round.tsx');
    expect(round).toMatch(/\{!last && \(\s*<span className="small muted hand-eval-slot"/);
    expect(round, '隐藏占位文字时用不换行空格保留行高').toContain("'\\u00a0'");
    const tip = declsOf(css, '.first-hand-tip');
    expect(tip, '需要 .first-hand-tip 规则').toBeDefined();
    expect(tip!['position'], '不再是固定浮层').toBeUndefined();
    expect(tip!['pointer-events']).toBe('none');
    // 读心少选态（390×844 英文满配本就贴着一屏）从块间距 / 牌型区内边距 / 工具行上边距里把保留的这一行让出来
    const few = ".round[data-mind-read='few']";
    expect(declsOf(css, few, MOBILE)!['gap']).toBe('4px');
    expect(declsOf(css, `${few} .hand-eval`, MOBILE)!['padding-top']).toBe('2px');
    expect(declsOf(css, `${few} .hand-levels-row`, MOBILE)!['margin-top']).toBe('2px');
  });

  it('N-05 帮助弹层去掉顶部内边距：吸顶的标题条贴住弹层顶边，上方不再露缝', () => {
    expect(declsOf(css, '.help-overlay .modal')!['padding-top']).toBe('0');
    const head = declsOf(css, '.help-overlay .modal > .modal-head')!;
    expect(head['position']).toBe('sticky');
    expect(head['top']).toBe('0');
    expect(head['margin'], '顶部负外边距去掉，随弹层顶部内边距一起归零').toMatch(/^0 /);
    expect(head['padding'], '标题条自带 16px 顶部内边距').toBe('16px 16px 8px');  });

  it('N-06：「Cadence」有软连字符断点——360 英文窄卡里可在词内合法断行，不超出卡片；宽屏不可见、文本比对仍是全名', () => {
    expect(softHyphens('Even Cadence')).toBe(`Even Cad\u00ADence`);
    expect(softHyphens('Odd Cadence')).toBe(`Odd Cad\u00ADence`);
    expect(stripSoftHyphens(softHyphens('Even Cadence'))).toBe('Even Cadence');
  });
});

// [req:player-experience#v08-mobile-layout-and-controls]
// fix-v08-r01-hand-shift：铁匠 v0.8.0 RC2 复验 R-01（qa/starpact-v08-player-rereverify/REVERIFY-REPORT.md §7）——
// 360 / 375 英文选第一张牌后工具组多出「×」放不下，.hand-levels-row 整组换行（44 → 78px），手牌下移 34px（v0.7.0 为 0，v0.8 回归）。
// 单测环境没有布局引擎：这里守「让含「×」的工具组在 360 英文（行宽 344px）放得下的那几条收紧规则确实存在且口径一致」；
// 真实几何（选牌前后工具行单行、手牌顶边位移、满契符二排不被底栏遮）见 tests/e2e/v08-layout.spec.ts 的 R-01 用例。
describe('fix-v08-r01-hand-shift · 选牌前后工具行都是单行', () => {
  it('手机：列间距 / 工具组间隙 4px、文字按钮内边距 ≥8px（v0.9 B-11 回到 8px）、字号 13px；牌型等级按钮用 handLevelsButton（英文 Levels）——含「×」≈331px ≤ 344px，手牌位移仍为 0', () => {
    const row = findRules(css, { selector: '.hand-levels-row', parents: MOBILE });
    expect(row, '需要手机 @media 下的 .hand-levels-row 规则').toHaveLength(1);
    expect(row[0]!.decls['column-gap'], '手牌 / 牌堆计数与工具组之间的列间距（.row-between 默认 8px）').toBe('4px');
    expect(declsOf(css, '.hand-tools', MOBILE)!.gap, '工具组内间隙').toBe('4px');
    const btn = declsOf(css, '.hand-tools .btn:not(.icon-btn)', MOBILE)!;
    // v0.9 按钮文字规范（v09-button-text-layout B-11）：内边距从 4px 回到 8px（≥8 是硬约束），
    // 预算由牌型等级按钮文案 Levels（原 Hand Levels，约省 30px）补回：HandLevels.tsx 按钮用 handLevelsButton、弹层标题 / aria 仍用 handLevels
    expect(parseInt(btn['padding-left']!, 10), '工具行文字按钮左内边距 ≥8').toBeGreaterThanOrEqual(8);
    expect(parseInt(btn['padding-right']!, 10), '工具行文字按钮右内边距 ≥8').toBeGreaterThanOrEqual(8);
    expect(btn['font-size'], '文字按钮 13px（.small 的 12px 之上，可读性门槛 12px）').toBe('13px');
    const handLevels = readFileSync('src/ui/components/HandLevels.tsx', 'utf8');
    expect(handLevels, '牌型等级按钮文案用 handLevelsButton（v0.9 定稿 Levels）').toMatch(/data-testid="hand-levels-open" aria-label=\{t\('handLevels'\)\}>\s*\{t\('handLevelsButton'\)\}/);
    expect(handLevels, '弹层标题仍用 handLevels（Hand Levels）').toContain("<Modal title={t('handLevels')}");
  });

  it('「×」不随文字按钮一起压缩：仍是 --tap 见方的图标按钮、最小宽 44；未选牌不渲染（ux-polish-p2 count=0 契约不变）', () => {
    const icon = declsOf(css, '.icon-btn')!;
    expect(icon.width).toBe('var(--tap)');
    expect(icon.height).toBe('var(--tap)');
    expect(rootVars(css)['--tap']).toBe('44px');
    expect(declsOf(css, '.clear-selection')!['min-width']).toBe('44px');
    expect(parseInt(declsOf(css, '.hand-tools .btn:not(.icon-btn)', MOBILE)!['padding-left']!, 10), '收紧只作用于文字按钮，选择器排除 .icon-btn（v0.9 B-11：内边距 ≥8）').toBeGreaterThanOrEqual(8);
    const round = src('ui/screens/Round.tsx');
    expect(round, '「×」仍以 hasClear 为条件渲染').toMatch(/\{hasClear && \(\s*<button/);
    expect(round).toContain('data-testid="clear-selection"');
  });
});
