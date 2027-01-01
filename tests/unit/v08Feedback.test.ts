// [req:player-experience#v08-help-onboarding-and-feedback] [req:player-experience#v05-ux-polish-p2-polish]
// [req:player-experience#v05-ux-polish-settlement-recap] [req:player-experience#star-casket-open-screen]
// [req:player-experience#v05-ux-polish-help-and-onboarding] [req:player-experience#v05-in-run-menu]
// v0.8 任务 2：帮助 / 引导 / 菜单 / 反馈语义守卫（V8-07/08/09/10/15/16/21/24/25/27/32/33）。
// 纯逻辑用假时间直接验证；组件行为以「源码结构 + 纯函数被真实调用」守卫，真实交互见 tests/e2e/v08-feedback.spec.ts。
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createTwoStepConfirm, type ConfirmTimers } from '../../src/ui/confirmStep';
import { cashoutPrimaryAction } from '../../src/ui/cashoutView';
import { NO_INSETS, SCROLL_SETTLE_MS, onboardingPanelTop, onboardingScrollDelta, onboardingTopEdge, unionSpan } from '../../src/ui/onboardingLayout';
import { runMenuSaveActive } from '../../src/ui/runMenuView';
import { LIMIT_HINT_MS, limitHintVisible, showsSelectCardsPlaceholder } from '../../src/ui/selectionHint';
import { MOBILE, declsOf, findRules } from './cssParse';
import { UI_TEXTS } from '../../src/i18n/uiTexts';

const css = readFileSync('src/ui/styles/global.css', 'utf8');
const src = (p: string) => readFileSync(`src/${p}`, 'utf8');

describe('V8-16 选满 5 张不提示，第 6 张才轻提示且约 1.5 秒消失', () => {
  it('limitHintVisible：选满时没有尝试动作不提示；尝试后提示；没选满不提示；显示时长 1.5 秒（到时由定时器清掉尝试时刻）', () => {
    expect(limitHintVisible(5, 5, null)).toBe(false);
    expect(limitHintVisible(5, 5, 1000)).toBe(true);
    expect(limitHintVisible(4, 5, 1000)).toBe(false);
    expect(limitHintVisible(0, 5, null)).toBe(false);
    expect(LIMIT_HINT_MS).toBe(1500);
  });

  it('Round.tsx：选满提示不再按「已选 ≥ 上限」常驻，而是记下尝试时刻、用 limitHintVisible 判断，LIMIT_HINT_MS 后由定时器清掉', () => {
    const round = src('ui/screens/Round.tsx');
    expect(round).not.toMatch(/selection\.length >= MAX_PLAY && \(/);
    expect(round).toMatch(/limitHintVisible\(selection\.length, MAX_PLAY, limitHintAt\)/);
    expect(round).toMatch(/window\.setTimeout\(\(\) => setLimitHintAt\(null\), LIMIT_HINT_MS\)/);
  });

  it('Round.tsx：点第 6 张只在状态更新器之外给无效音与尝试时刻，不响选中音、不改选择（更新器保持纯净）', () => {
    const round = src('ui/screens/Round.tsx');
    const body = round.slice(round.indexOf('const toggle = (uid: number) =>'), round.indexOf('const selection ='));
    expect(body, '需要能定位 toggle').toContain('const toggle');
    expect(body).toMatch(/sfx\('invalid'\);\s*setLimitHintAt\(Date\.now\(\)\);\s*return;/);
    const updater = body.slice(body.indexOf('setSelected('));
    expect(updater, '更新器里不再有音效 / 其它 setState 副作用').not.toMatch(/sfx\(|setLimitHintAt\(/);
    expect(body.match(/sfx\('select'\)/g), '选中音只在未满员 / 取消选择的路径上响一次').toHaveLength(1);
  });
});

describe('V8-25 已选牌后操作区提示更新 / 隐藏', () => {
  it('showsSelectCardsPlaceholder：只在没出过牌且一张没选时显示「点击手牌选择」', () => {
    expect(showsSelectCardsPlaceholder(0, false)).toBe(true);
    expect(showsSelectCardsPlaceholder(1, false)).toBe(false);
    expect(showsSelectCardsPlaceholder(5, false)).toBe(false);
    expect(showsSelectCardsPlaceholder(0, true)).toBe(false);
  });

  it('Round.tsx 用它决定占位提示', () => {
    // fix-v08-reverify N-03 后占位文字在常驻的提示行里按三元切换（选牌后换成不换行空格保留行高）
    expect(src('ui/screens/Round.tsx')).toMatch(/showsSelectCardsPlaceholder\(selection\.length, !!last\) \?/);
  });
});

describe('V8-15 开匣：「选择」主按钮、「跳过」次要且需二次确认', () => {
  it('两段确认：第一次点跳过只进入待确认，再点才执行（纯逻辑复用 confirmStep）', () => {
    let now = 0;
    let pending: boolean | null = null;
    const timers: ConfirmTimers = {
      setTimeout: (fn, ms) => {
        timersQueue.push({ fn, at: now + ms });
        return timersQueue.length;
      },
      clear: () => undefined,
    };
    const timersQueue: Array<{ fn: () => void; at: number }> = [];
    const ctrl = createTwoStepConfirm((p) => (pending = p), timers);
    expect(ctrl.request()).toBe(false);
    expect(pending).toBe(true);
    expect(ctrl.request()).toBe(true);
    expect(pending).toBe(false);
  });

  it('Shop.tsx：三个「选择」是 btn-primary，跳过是次要按钮并经 useTwoStepConfirm，待确认时有取消', () => {
    const shop = src('ui/screens/Shop.tsx');
    expect(shop.match(/className="btn btn-primary btn-small" onClick=\{\(\) => actions\.pickPackOption\(i\)\}/g)).toHaveLength(3);
    expect(shop).toMatch(/if \(packSkip\.confirm\(\)\) actions\.skipPack\(\);[\s\S]{0,120}data-testid="pack-skip"/);
    expect(shop).toContain("' btn-danger confirm-active'");
    expect(shop).toContain('data-testid="pack-skip-cancel"');
    expect(shop).not.toContain('className="btn btn-primary" onClick={() => actions.skipPack()}');
  });
});

describe('V8-10 失败停留：局内菜单不再显示已保存提示、不提供空白导出', () => {
  it('runMenuSaveActive：失败（存档已清）为 false，进行中与胜利停留为 true', () => {
    expect(runMenuSaveActive('defeat')).toBe(false);
    for (const p of ['blind-select', 'round', 'cashout', 'shop', 'pack', 'victory']) expect(runMenuSaveActive(p), p).toBe(true);
  });

  it('RunMenu.tsx：无活动存档时导出禁用并说明、提示文案换成本局已结束、返回标题不再落盘；App 按阶段传入', () => {
    const menu = src('ui/components/RunMenu.tsx');
    expect(menu).toContain('saveActive: boolean');
    expect(menu).toContain('disabled={!saveActive}');
    expect(menu).toContain("t('exportSaveEnded')");
    expect(menu).toContain("t('menuEndedHint')");
    expect(menu).toMatch(/if \(saveActive\) actions\.saveNow\(\);/);
    expect(src('ui/App.tsx')).toContain('saveActive={state.run?.phase !== \'defeat\'}');
  });

  it('RunMenu.tsx：返回按钮文案随 saveActive 切换——失败停留是「返回标题」（不含保存类文案），其余仍是「保存并返回标题」', () => {
    const menu = src('ui/components/RunMenu.tsx');
    expect(menu).toMatch(/data-testid="run-menu-back-title"[\s\S]{0,80}\{saveActive \? t\('menuBackTitle'\) : t\('backToTitle'\)\}/);
    expect(menu, '返回按钮不再写死保存类文案').not.toMatch(/\n\s*\{t\('menuBackTitle'\)\}/);
    for (const locale of ['zh-CN', 'en'] as const) {
      expect(UI_TEXTS[locale].backToTitle, `${locale} backToTitle`).not.toMatch(/保存|Save/);
      expect(UI_TEXTS[locale].menuBackTitle, `${locale} menuBackTitle`).toMatch(/保存|Save/);
      expect(UI_TEXTS[locale].menuEndedHint, `${locale} menuEndedHint`).not.toMatch(/已保存|自动保存|saved/);
      expect(UI_TEXTS[locale].exportSaveEnded, `${locale} exportSaveEnded`).not.toMatch(/已保存|自动保存|saved/);
    }
    expect(UI_TEXTS['zh-CN'].backToTitle).toBe('返回标题');
    expect(UI_TEXTS.en.backToTitle).toBe('Back to Title');
  });
});

describe('V8-09 引导中点「?」不结束引导；帮助提供「重看引导」', () => {
  it('OnboardingGuide.tsx：帮助入口的按下与帮助打开期间的按下 / Esc 都不算跳过', () => {
    const guide = src('ui/components/OnboardingGuide.tsx');
    expect(guide).toContain("closest('[data-help-trigger]')");
    expect(guide).toContain(".help-overlay");
    expect(guide).toMatch(/if \(e\.key === 'Escape' && !modalOpen\(\)\) finish\(\);/);
    expect(src('ui/App.tsx')).toMatch(/data-testid="help-top"\s+data-help-trigger/);
  });

  it('重看引导：任何页面都无条件 replayOnboarding()（布置到下一次选盲页），非选盲页再给短提示；只在选盲页调用会让引导永远不再弹', () => {
    const help = src('ui/components/HelpDialog.tsx');
    expect(help).toContain('data-testid="help-replay-onboarding"');
    expect(help).toContain("patchSettings({ onboardingSeen: false })");
    const fn = help.slice(help.indexOf('const replayOnboardingFromHelp'), help.indexOf('const jump'));
    expect(fn, '需要能定位 replayOnboardingFromHelp').toContain('replayOnboarding()');
    // 布置必须先于「是否在选盲页」的判断、且不在它的分支里：否则在别处点重看后 armed 仍是 none，之后进选盲页 eligible 恒为 false
    const call = fn.indexOf('replayOnboarding();');
    expect(call).toBeGreaterThan(fn.indexOf('onClose();'));
    expect(call).toBeLessThan(fn.indexOf("'blind-select'"));
    expect(help).not.toMatch(/'blind-select'\) replayOnboarding\(\)/);
    expect(fn).toContain("actions.showNotice('onboarding.reset-later')");
    // 布置后的消费：eligible（含 replay 布置）时把 armed 读一次即清；重看发生时引导已开着也要消费，不留到下一次选盲页
    const guide = src('ui/components/OnboardingGuide.tsx');
    expect(guide).toContain('export function replayOnboarding()');
    expect(guide).toMatch(/if \(!eligible\) return;\s*armed = 'none';[\s\S]{0,200}if \(loadSettings\(\)\.onboardingSeen\)/);
    expect(guide).toMatch(/\}, \[eligible, replayTick\]\);/);
  });
});

describe('V8-24 结算主按钮始终是「确认」文案，第一下只补完动画', () => {
  it('cashoutPrimaryAction：未显示完 → reveal（只补完），显示完 → claim（入账）', () => {
    expect(cashoutPrimaryAction(0, 4)).toBe('reveal');
    expect(cashoutPrimaryAction(3, 4)).toBe('reveal');
    expect(cashoutPrimaryAction(4, 4)).toBe('claim');
  });

  it('CashOut.tsx：按钮文案不再出现「快进」，点击按 cashoutPrimaryAction 分流', () => {
    const cash = src('ui/screens/CashOut.tsx');
    expect(cash).not.toMatch(/\? t\('cashoutSkip'\)/);
    expect(cash).toContain('cashoutPrimaryAction(shown, rows.length)');
    expect(cash).toMatch(/if \(action === 'claim'\) actions\.claimCashout\(\);\s*else skip\(\);/);
  });
});

describe('V8-21 提示面板内显示当前分 / 目标 / 还差 N 分', () => {
  it('Round.tsx 提示面板首行是分差（含 targetScore）', () => {
    const round = src('ui/screens/Round.tsx');
    expect(round).toMatch(/data-testid="hint-score-gap"[\s\S]{0,200}t\('hintScoreGap', \{ score: run\.roundScore, target: targetScore\(run\), diff:/);
    const i = round.indexOf('data-testid="hint-panel"');
    const j = round.indexOf('data-testid="hint-score-gap"');
    expect(j).toBeGreaterThan(i);
    expect(j - i).toBeLessThan(400);
  });
});

describe('V8-27 引导步骤与正文间隔；首次对局轻提示（会话内存）', () => {
  it('引导面板：步骤与正文之间有空格 / 间距', () => {
    const guide = src('ui/components/OnboardingGuide.tsx');
    expect(guide).toMatch(/<\/span>\s*\{' '\}\s*<span className="ob-long">/);
    expect(declsOf(css, '.ob-step')!['margin-right']).toBe('6px');
  });

  it('Round.tsx：首次对局提示只在会话内出现一次、首次出牌后消失、不写存档 / 设置', () => {
    const round = src('ui/screens/Round.tsx');
    expect(round).toContain("data-testid=\"first-hand-tip\"");
    expect(round).toMatch(/let firstHandTipDone = false;/);
    expect(round).toMatch(/if \(run\.stats\.handsPlayed > 0 \|\| presForTip\) \{\s*firstHandTipDone = true;/);
    expect(round).not.toMatch(/patchSettings|storage\./);
  });
});

describe('V8-07 帮助弹层标题 / 关闭键吸顶（≥44×44）', () => {
  it('Modal 头部有 modal-head 类；帮助弹层里它 sticky 且铺满弹层宽度、带底色', () => {
    expect(src('ui/components/Modal.tsx')).toContain('className="row-between modal-head"');
    const head = declsOf(css, '.help-overlay .modal > .modal-head');
    expect(head, '需要 .help-overlay .modal > .modal-head 规则').toBeDefined();
    expect(head!['position']).toBe('sticky');
    expect(head!['top']).toBe('0');
    expect(head!['z-index']).toBe('2');
    expect(head!['background']).toBe('var(--ink-2)');
    expect(declsOf(css, '.icon-btn')!['width']).toBe('var(--tap)');
  });
});

describe('V8-08 引导面板避让高亮目标并滚入视口', () => {
  it('onboardingPanelTop（手机）：目标会被贴顶面板挡住 → 面板放到目标正下方；放不下仍贴顶；不被挡住 → 贴顶', () => {
    // 顶栏下 56px 起贴顶，面板 100 高：占 56–156。目标 60–120 被挡 → 放到 120 + 8 = 128
    expect(onboardingPanelTop({ top: 60, bottom: 120 }, 100, 800, 56)).toEqual({ pos: 'below', top: 128 });
    // 目标在下方 300–360，不被挡 → 贴顶
    expect(onboardingPanelTop({ top: 300, bottom: 360 }, 100, 800, 56)).toEqual({ pos: 'top', top: 56 });
    // 目标很高（60–760）：正下方放不下（768 + 100 > 788）→ 仍贴顶，交给滚动
    expect(onboardingPanelTop({ top: 60, bottom: 760 }, 100, 800, 56)).toEqual({ pos: 'top', top: 56 });
    // 被挡且刚好放得下：目标 100–680 → 正下方 688 + 100 = 788 ≤ 800 − 12
    expect(onboardingPanelTop({ top: 100, bottom: 680 }, 100, 800, 56)).toEqual({ pos: 'below', top: 688 });
  });

  it('onboardingScrollDelta：可见且不与面板相交 → 0；被面板挡住 → 滚到空出区域居中；出视口 → 滚到屏幕居中', () => {
    expect(onboardingScrollDelta({ top: 300, bottom: 360 }, { top: 0, bottom: 100 }, 800)).toBe(0);
    // 面板在顶部 0–100，目标 40–100 被挡：空出区域 100–800，目标 60 高 → 期望 top = 100 + (700-60)/2 = 420 → delta = 40 - 420 = -380
    expect(onboardingScrollDelta({ top: 40, bottom: 100 }, { top: 0, bottom: 100 }, 800)).toBe(-380);
    // 面板在底部 700–800，目标 690–750 被挡：空出区域 0–700 → 期望 top = (700-60)/2 = 320 → delta = 690 - 320 = 370
    expect(onboardingScrollDelta({ top: 690, bottom: 750 }, { top: 700, bottom: 800 }, 800)).toBe(370);
    // 出视口（底部 900 > 800）：无面板 → 滚到居中：期望 top = (800-60)/2 = 370 → delta = 840 - 370 = 470
    expect(onboardingScrollDelta({ top: 840, bottom: 900 }, null, 800)).toBe(470);
    expect(onboardingScrollDelta({ top: 300, bottom: 360 }, null, 800)).toBe(0);
  });

  it('OnboardingGuide.tsx：手机每步按目标位置给面板内联 top（贴顶或目标正下方）并滚动；手机不再有「放到底部」的样式', () => {
    const guide = src('ui/components/OnboardingGuide.tsx');
    expect(guide).toContain('onboardingPanelTop(');
    expect(guide).toContain('onboardingScrollDelta(');
    expect(guide).toContain("style={placement ? { top: placement.top, bottom: 'auto' } : undefined}");
    expect(findRules(css, { selector: ".onboarding-panel[data-pos='bottom']", parents: MOBILE }), '手机不放底部（那里是「开始对局」）').toHaveLength(0);
    expect(declsOf(css, ".onboarding-panel[data-pos='top']")!['top']).toBe('12px');
    expect(declsOf(css, '.onboarding-panel[data-pos=\'top\']')!['top']).toBe('12px');
  });
});

describe('v0.9 R-02 引导：多目标并集避让 + 滚动停稳后重测 [req:player-experience#v09-mobile-polish]', () => {
  it('unionSpan：多个目标取并集（min top / max bottom）；空列表为 null；单个目标原样', () => {
    expect(unionSpan([])).toBeNull();
    expect(unionSpan([{ top: 300, bottom: 360 }])).toEqual({ top: 300, bottom: 360 });
    // 第 3 步：契符区 300–372、星仪区 380–452 → 并集 300–452（两个区域都要不被压）
    expect(unionSpan([{ top: 300, bottom: 372 }, { top: 380, bottom: 452 }])).toEqual({ top: 300, bottom: 452 });
    // 顺序无关
    expect(unionSpan([{ top: 380, bottom: 452 }, { top: 300, bottom: 372 }])).toEqual({ top: 300, bottom: 452 });
  });

  it('按并集算定位 / 滚动：只算第一个目标会漏掉被底栏盖住的星仪区，并集会把它让开', () => {
    const jokers = { top: 640, bottom: 712 };
    const instruments = { top: 720, bottom: 792 };
    const vh = 844;
    const insets = { top: 0, bottom: 60 }; // 吸底「开始对局」占 784–844
    // 只算契符（旧实现 els[0]）：640–712 完整、不在底栏 → delta 0，星仪区 720–792 被底栏盖住 8px 也没人管
    expect(onboardingScrollDelta(jokers, null, vh, insets)).toBe(0);
    // 并集 640–792 > 视口可用底 784 → 要向下滚（内容上移）把两个区域都让进可用区
    const span = unionSpan([jokers, instruments])!;
    const delta = onboardingScrollDelta(span, null, vh, insets);
    expect(delta).toBeGreaterThan(0);
    // 滚动后并集整体在可用区域内
    expect(span.top - delta).toBeGreaterThanOrEqual(insets.top);
    expect(span.bottom - delta).toBeLessThanOrEqual(vh - insets.bottom);
  });

  it('并集与面板定位：并集被贴顶面板挡住时放到并集正下方，与任一目标都不相交', () => {
    // 并集 60–452 被贴顶面板（56–156）挡住 → 放到 452 + 8 = 460；面板 460–560 与两个目标（60–100、412–452）都不相交
    const span = unionSpan([{ top: 60, bottom: 100 }, { top: 412, bottom: 452 }])!;
    const p = onboardingPanelTop(span, 100, 844, 56);
    expect(p).toEqual({ pos: 'below', top: 460 });
    expect(460 >= 100).toBe(true);
    expect(560 <= 412).toBe(false);
    // 单独看每个目标：都没有与面板 460–560 相交
    for (const t of [{ top: 60, bottom: 100 }, { top: 412, bottom: 452 }]) expect(t.bottom <= 460 || t.top >= 560).toBe(true);
  });

  it('OnboardingGuide.tsx：多目标用并集、滚动停稳后重测（scrollend + 定长兜底）、轮数上限、清理监听 / 定时器', () => {
    const guide = src('ui/components/OnboardingGuide.tsx');
    expect(guide).toContain('unionSpan(');
    expect(guide).not.toMatch(/const target = els\[0\]/);
    // Gate 2 SHOULD-2：组件必须把当前步骤的全部目标传给并集（两处：首测 + 面板渲染后复测）；只传第一个目标时红
    expect(guide.match(/unionSpan\(els\.map\(/g)?.length ?? 0, 'unionSpan(els.map( 出现次数（首测 + 复测）').toBeGreaterThanOrEqual(2);
    expect(guide).not.toMatch(/unionSpan\(\[els\[0\]/);
    expect(guide).toContain("addEventListener('scrollend'");
    expect(guide).toContain("removeEventListener('scrollend'");
    expect(guide).toContain('SCROLL_SETTLE_MS');
    // Gate 2 SHOULD-1：无 scrollend 时的定长兜底必须真的存在（删掉定时器只靠 scrollend 时红）
    expect(guide).toMatch(/settleTimer = window\.setTimeout\(/);
    expect(guide).toContain('rounds < 3');
    expect(guide).toContain('clearTimeout(settleTimer)');
    expect(SCROLL_SETTLE_MS).toBeGreaterThanOrEqual(300);
    expect(SCROLL_SETTLE_MS).toBeLessThanOrEqual(800);
  });
});

describe('V8-33 胜利页按钮按主次分组', () => {
  it('RunEnd.tsx：继续无尽（主按钮）与结束本局在前；再来一局 / 同种子重开 / 返回标题 / 复制种子归入次级组', () => {
    const end = src('ui/screens/RunEnd.tsx');
    const endless = end.indexOf('data-testid="run-end-endless"');
    const secondary = end.indexOf('data-testid="run-end-secondary"');
    expect(endless).toBeGreaterThan(0);
    expect(secondary).toBeGreaterThan(endless);
    const group = end.slice(secondary, end.indexOf('</div>', end.indexOf('data-testid="back-title"')));
    for (const id of ['play-again', 'run-end-restart-seed', 'back-title', 'run-end-copy-seed']) expect(group, id).toContain(`data-testid="${id}"`);
    expect(end).toMatch(/className="btn btn-primary" onClick=\{\(\) => actions\.continueEndless\(\)\} data-testid="run-end-continue-endless"/);
  });
});

// [req:player-experience#v05-ux-polish-help-and-onboarding] [req:player-experience#v08-help-onboarding-and-feedback]
// [req:player-experience#v05-in-run-menu] [req:player-experience#v05-ux-polish-p2-polish]
// fix-v08-reverify：铁匠 v0.8.0 RC 玩家视角复验（qa/starpact-v08-player-reverify/REVERIFY-REPORT.md）N-01 / N-04 / N-07 的纯逻辑与结构守卫。
describe('fix-v08-reverify · N-01 手机引导面板不出视口，目标不被吸底操作栏盖住', () => {
  it('onboardingTopEdge：顶栏已滚出屏幕（底边为负）时面板顶部起点取 0，不为负', () => {
    expect(onboardingTopEdge(-103)).toBe(0);
    expect(onboardingTopEdge(-246)).toBe(0);
    expect(onboardingTopEdge(0)).toBe(0);
    expect(onboardingTopEdge(56.4)).toBe(56);
    expect(onboardingTopEdge(72)).toBe(72);
  });

  it('onboardingScrollDelta：目标压在吸底操作栏下面时也要滚上来（扣掉底栏后在可用区域居中）', () => {
    const insets = { top: 0, bottom: 120 };
    // 目标 690–750 在 800 高的视口内、却落在 120 高的吸底栏下：可用区 0–680 → 期望 top = (680 − 60) / 2 = 310 → 向下滚 380
    expect(onboardingScrollDelta({ top: 690, bottom: 750 }, null, 800, insets)).toBe(380);
    expect(onboardingScrollDelta({ top: 690, bottom: 750 }, null, 800), '不扣底栏就看不出被盖住').toBe(0);
    // 面板贴顶 0–100、目标 40–100 被面板挡：可用区 100–680 → 期望 top = 100 + (580 − 60) / 2 = 360 → 向上滚 320
    expect(onboardingScrollDelta({ top: 40, bottom: 100 }, { top: 0, bottom: 100 }, 800, insets)).toBe(-320);
    // 目标完整落在可用区内 → 0；顶部有吸顶元素时同理
    expect(onboardingScrollDelta({ top: 300, bottom: 360 }, null, 800, insets)).toBe(0);
    // 目标 40–100 钻到 56 高的吸顶元素下面：可用区 56–800 → 期望 top = 56 + (744 − 60) / 2 = 398 → 向上滚 358
    expect(onboardingScrollDelta({ top: 40, bottom: 100 }, null, 800, { top: 56, bottom: 0 }), '目标钻到顶栏下面 → 滚下来').toBe(-358);
  });

  it('onboardingPanelTop：放到目标正下方时不能落进吸底操作栏占掉的底部区域', () => {
    const insets = { top: 0, bottom: 120 };
    // 目标 100–680 被贴顶面板挡住，正下方 688 + 100 = 788 > 800 − 120 − 12 = 668 → 仍贴顶，交给滚动
    expect(onboardingPanelTop({ top: 100, bottom: 680 }, 100, 800, 56, insets)).toEqual({ pos: 'top', top: 56 });
    // 没有吸底栏时放得下（既有行为不变）
    expect(onboardingPanelTop({ top: 100, bottom: 680 }, 100, 800, 56)).toEqual({ pos: 'below', top: 688 });
    expect(onboardingPanelTop({ top: 100, bottom: 680 }, 100, 800, 56, NO_INSETS)).toEqual({ pos: 'below', top: 688 });
    // 顶部有吸顶元素：面板不放到它上面
    expect(onboardingPanelTop({ top: 300, bottom: 360 }, 100, 800, 8, { top: 56, bottom: 0 })).toEqual({ pos: 'top', top: 56 });
  });

  it('OnboardingGuide.tsx：面板顶部起点经 onboardingTopEdge（不为负）；每步把吸底操作栏占的高度传给定位与滚动修正；目标自己在底栏里时不扣', () => {
    const guide = src('ui/components/OnboardingGuide.tsx');
    expect(guide).toContain('onboardingTopEdge(');
    expect(guide, '顶栏底边不再直接当面板起点').not.toMatch(/const barBottom = document\.querySelector\('\.top-bar'\)/);
    // v0.9 R-02：定位 / 滚动改按当前步骤全部目标的并集（span / now），不再只取 els[0]；传参与意图不变
    expect(guide).toMatch(/onboardingPanelTop\(span, panelHeight, vh, barBottom \+ PANEL_GAP, insets\)/);
    expect(guide).toMatch(/onboardingScrollDelta\(now, panelSpan, vh, insets\)/);
    expect(guide).toMatch(/const inBar = els\.some\(\(el\) => el\.closest\('\.blind-actions'\)\)/);
    expect(guide).toMatch(/const insets: ViewportInsets = inBar \? NO_INSETS :/);
    // 只对 fixed / sticky 的底栏计入：桌面在文档流里的 .blind-actions 不算
    expect(guide).toMatch(/pos !== 'fixed' && pos !== 'sticky'/);
  });
});

describe('fix-v08-reverify · N-04 首次对局提示 / N-07 失败停留菜单', () => {
  it('N-04 Round.tsx：首次提示放在手牌上方的明细提示行里（不再是压手牌的固定浮层），选牌后即隐藏', () => {
    const round = src('ui/screens/Round.tsx');
    expect(round).toMatch(/data-testid="breakdown"[\s\S]{0,1600}data-testid="first-hand-tip"/);
    expect(round).toMatch(/firstTip && selection\.length === 0/);
    expect(round, '主栏之外的固定浮层已移除').not.toMatch(/\{firstTip && !pres && \(/);
    const tip = declsOf(css, '.first-hand-tip');
    expect(tip, '需要 .first-hand-tip 规则').toBeDefined();
    expect(tip!['position'], '不再是固定浮层').toBeUndefined();
    expect(tip!['pointer-events']).toBe('none');
  });

  it('N-07 RunMenu.tsx：失败停留（无活动存档）不渲染「放弃本局」，进行中 / 胜利停留保留', () => {
    const menu = src('ui/components/RunMenu.tsx');
    expect(menu).toMatch(/\{saveActive && \(\s*<button[\s\S]{0,240}data-testid="run-menu-abandon"/);
  });
});
