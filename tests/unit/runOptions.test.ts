// [req:player-experience#v07-run-options-ui] [req:platform-and-save#v07-save-compat-and-endless-state]
// 牌组 / 难度界面（可单测部分）：标题选择写入新局与存档；继续按存档恢复；旧档显示 base/standard；
// i18n 内容字典 deck/stake 双语齐全；标题进度摘要含牌组 / 难度。
import { describe, expect, it } from 'vitest';
import { createActions } from '../../src/state/actions';
import { createStore, type Store } from '../../src/state/store';
import { createStorage, SAVE_KEY, type StorageLike } from '../../src/platform/storage';
import { parseSave, toEnvelope } from '../../src/engine/save';
import { encodeSaveCode } from '../../src/platform/saveCode';
import { contentText } from '../../src/i18n/content';
import { DECKS, STAKES } from '../../src/content/decks';
import { BOSS_TEXT_EN } from '../../src/i18n/content.en';
import { DECK_TEXT_EN, STAKE_TEXT_EN } from '../../src/i18n/content.en';
import { newRun } from '../../src/engine/run';
import { DEFAULT_RUN_OPTIONS, runSummaryLine } from '../../src/ui/runOptions';
import { readFileSync } from 'node:fs';
import { UI_TEXTS } from '../../src/i18n/uiTexts';

function memory(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
}
function setup() {
  const mem = memory();
  const store = createStore();
  const actions = createActions(store, createStorage(mem));
  actions.init();
  return { mem, store, actions };
}
const run = (s: Store) => s.getState().run!;

describe('新局选择牌组 / 难度 [req:player-experience#v07-run-options-ui]', () => {
  it('requestNewGame(seed, {deckId, stakeId}) 写入对局并存档；继续后恢复所选', () => {
    const { mem, store, actions } = setup();
    actions.requestNewGame('PICK', { deckId: 'headstart', stakeId: 'long-night' });
    expect([run(store).deckId, run(store).stakeId, run(store).money, run(store).discardsLeft]).toEqual(['headstart', 'long-night', 8, 2]);
    const saved = parseSave(mem.map.get(SAVE_KEY) ?? '');
    expect(saved.ok && [saved.value.run.deckId, saved.value.run.stakeId]).toEqual(['headstart', 'long-night']);
    // 继续恢复
    const store2 = createStore();
    const actions2 = createActions(store2, createStorage(mem));
    actions2.init();
    actions2.continueGame();
    expect([run(store2).deckId, run(store2).stakeId]).toEqual(['headstart', 'long-night']);
  });

  it('不传选项默认 base / standard；有活动存档时仍走覆盖确认，确认后带选项开新局', () => {
    const { store, actions } = setup();
    actions.requestNewGame('D1');
    expect([run(store).deckId, run(store).stakeId]).toEqual(['base', 'standard']);
    actions.requestNewGame('D2', { deckId: 'loop', stakeId: 'headwind' });
    expect(store.getState().pendingNewGame).not.toBeNull();
    expect(store.getState().pendingNewGame).toMatchObject({ seed: 'D2', options: { deckId: 'loop', stakeId: 'headwind' } });
    expect(run(store).seed).toBe('D1');
    actions.confirmNewGame();
    expect([run(store).seed, run(store).deckId, run(store).stakeId]).toEqual(['D2', 'loop', 'headwind']);
  });

  it('旧档（无字段）继续后显示 base / standard', () => {
    const { mem, store, actions } = setup();
    actions.requestNewGame('OLD');
    const { deckId: _d, stakeId: _s, ...old } = run(store);
    actions.importSaveCode(encodeSaveCode(toEnvelope(old as never)));
    const store2 = createStore();
    const actions2 = createActions(store2, createStorage(mem));
    actions2.init();
    actions2.continueGame();
    expect([run(store2).deckId, run(store2).stakeId]).toEqual(['base', 'standard']);
  });
});

describe('i18n：牌组 / 难度名称与说明双语齐全 [req:player-experience#v07-run-options-ui] [req:player-experience#v04-localization]', () => {
  it('contentText(deck|stake) 在 zh-CN 与 en 下都有非空 name/desc；英文 id 与 design 一致', () => {
    for (const d of DECKS) {
      expect(contentText('zh-CN', 'deck', d.id).name.length).toBeGreaterThan(0);
      const en = contentText('en', 'deck', d.id);
      expect(en.name.length && en.desc.length).toBeGreaterThan(0);
    }
    for (const s of STAKES) {
      expect(contentText('zh-CN', 'stake', s.id).name.length).toBeGreaterThan(0);
      const en = contentText('en', 'stake', s.id);
      expect(en.name.length && en.desc.length).toBeGreaterThan(0);
    }
    expect(Object.keys(DECK_TEXT_EN).sort()).toEqual(['base', 'headstart', 'loop', 'margin']);
    expect(Object.keys(STAKE_TEXT_EN).sort()).toEqual(['headwind', 'long-night', 'standard']);
    expect(DECK_TEXT_EN.headstart.name).toBe('Headstart');
    expect(STAKE_TEXT_EN['long-night'].name).toBe('Long Night');
  });

  it('界面字典：牌组 / 难度选择区标签与分组标题键双语一致', () => {
    for (const key of ['deckSection', 'stakeSection', 'deckPickAria', 'stakePickAria'] as const) {
      expect(UI_TEXTS['zh-CN'][key].length).toBeGreaterThan(0);
      expect(UI_TEXTS.en[key].length).toBeGreaterThan(0);
    }
  });
});

describe('标题进度摘要 [req:player-experience#v07-run-options-ui]', () => {
  it('runSummaryLine 含底注、阶段、星币、牌组名、难度名（按当前语言）', () => {
    const { store, actions } = setup();
    actions.requestNewGame('SUM', { deckId: 'margin', stakeId: 'headwind' });
    const line = runSummaryLine(run(store), 'zh-CN');
    expect(line).toContain('1');
    expect(line).toContain('余裕');
    expect(line).toContain('逆风');
    expect(line).toContain('$ 4');
    const en = runSummaryLine(run(store), 'en');
    expect(en).toContain('Margin');
    expect(en).toContain('Headwind');
  });
});

// 顺带守住 v0.7 内容的英文字典键（内容任务会补齐 6 契符；此处先保证 Boss 3 条已有）
describe('英文内容字典键集合与类型联合一致 [req:player-experience#v04-localization]', () => {
  it('BOSS_TEXT_EN 覆盖 27 个 BossId（v0.9 新增墨蚀 / 偶蚀 / 短昼 / 断流）', () => {
    expect(Object.keys(BOSS_TEXT_EN)).toHaveLength(27);
  });
});

// fix-v07-release-checks：标题「继续」摘要的选盲阶段必须显示盲注名（与 SaveCodeDialog.runStageLabel / blindName 同口径），
// 不得显示「选择盲注 / Choose a Blind」；其余阶段与底注 / 星币 / 牌组 / 难度后缀不变。
describe('标题进度摘要 · 选盲阶段显示盲注名 [req:player-experience#v07-run-options-ui]', () => {
  const base = () => ({ ...newRun('SUMBLIND'), phase: 'blind-select' as const, deckId: 'base' as const, stakeId: 'standard' as const });

  it('小盲注 / 大盲注 / 星蚀 · 名称（zh-CN），且不含「选择盲注」', () => {
    expect(runSummaryLine({ ...base(), blindIndex: 0 }, 'zh-CN')).toBe('底注 1 · 小盲注 · $ 4 · 基础 · 标准');
    expect(runSummaryLine({ ...base(), blindIndex: 1 }, 'zh-CN')).toBe('底注 1 · 大盲注 · $ 4 · 基础 · 标准');
    const eclipse = runSummaryLine({ ...base(), blindIndex: 2, bossId: 'red-eclipse' }, 'zh-CN');
    expect(eclipse).toBe('底注 1 · 星蚀 · 红蚀 · $ 4 · 基础 · 标准');
    for (const line of [runSummaryLine({ ...base(), blindIndex: 0 }, 'zh-CN'), eclipse]) expect(line).not.toContain('选择盲注');
  });

  it('Small Blind / Big Blind / Eclipse · <name>（en），且不含 "Choose a Blind"', () => {
    expect(runSummaryLine({ ...base(), blindIndex: 0 }, 'en')).toBe('Ante 1 · Small Blind · $4 · Base · Standard');
    expect(runSummaryLine({ ...base(), blindIndex: 1 }, 'en')).toBe('Ante 1 · Big Blind · $4 · Base · Standard');
    const eclipse = runSummaryLine({ ...base(), blindIndex: 2, bossId: 'red-eclipse' }, 'en');
    expect(eclipse).toBe('Ante 1 · Eclipse · Red Eclipse · $4 · Base · Standard');
    for (const line of [runSummaryLine({ ...base(), blindIndex: 0 }, 'en'), eclipse]) expect(line).not.toContain('Choose a Blind');
  });

  it('其它阶段不变：对局 / 结算 / 商店 / 开匣 / 胜利 / 失败 用阶段名（中英对照）', () => {
    const zh = ['round', 'cashout', 'shop', 'pack', 'victory', 'defeat'].map((phase) => runSummaryLine({ ...base(), phase: phase as never }, 'zh-CN'));
    expect(zh.every((l) => l.startsWith('底注 1 · ') && l.endsWith(' · $ 4 · 基础 · 标准'))).toBe(true);
    expect(zh[2]).toBe('底注 1 · 星契商店 · $ 4 · 基础 · 标准');
    const en = ['round', 'cashout', 'shop', 'pack', 'victory', 'defeat'].map((phase) => runSummaryLine({ ...base(), phase: phase as never }, 'en'));
    expect(en.every((l) => l.startsWith('Ante 1 · ') && l.endsWith(' · $4 · Base · Standard'))).toBe(true);
  });

  it('与 SaveCodeDialog.runStageLabel 的阶段文案共用同一纯函数（不再各写一份）', async () => {
    const mod = await import('../../src/ui/runOptions');
    expect(typeof mod.stageName).toBe('function');
    expect(mod.stageName({ ...base(), blindIndex: 0 }, mod.stageNameSource('zh-CN'))).toBe('小盲注');
    expect(mod.stageName({ ...base(), blindIndex: 2, bossId: 'red-eclipse' }, mod.stageNameSource('en'))).toBe('Eclipse · Red Eclipse');
    expect(mod.stageName({ ...base(), phase: 'shop' }, mod.stageNameSource('zh-CN'))).toBe('星契商店');
    // 存档码弹层的 runStageLabel 与标题摘要共用同一函数：同一存档两者文案一致
    const { runStageLabel } = await import('../../src/ui/components/SaveCodeDialog');
    const { UI_TEXTS } = await import('../../src/i18n/uiTexts');
    const { contentText, contentLabel } = await import('../../src/i18n/content');
    const t = ((k: string) => UI_TEXTS['zh-CN'][k as keyof typeof UI_TEXTS['zh-CN']]) as never;
    const ct = { name: (_k: string, id: string) => contentText('zh-CN', 'boss', id as never).name, label: (_m: string, kind: string) => contentLabel('zh-CN', 'blind', kind) } as never;
    for (const b of [0, 1, 2] as const) {
      const run = { ...base(), blindIndex: b, bossId: 'red-eclipse' as const };
      expect(runSummaryLine(run, 'zh-CN')).toContain(runStageLabel(run as never, t, ct));
    }
  });
});

describe('V8-14 标题页牌组 / 难度选择流程（方案 B）[req:player-experience#v07-run-options-ui]', () => {
  const title = readFileSync('src/ui/screens/Title.tsx', 'utf8');
  const end = readFileSync('src/ui/screens/RunEnd.tsx', 'utf8');

  it('标题页不再直接铺选项区：run-options 只出现在「新游戏」打开的面板（run-options-dialog）里，面板有取消 / 开始', () => {
    const dialog = title.indexOf('testId="run-options-dialog"');
    const section = title.indexOf('data-testid="run-options"');
    expect(dialog, '需要牌组 + 难度选择面板').toBeGreaterThan(0);
    expect(section).toBeGreaterThan(dialog);
    expect(section, '选项区在面板内').toBeLessThan(title.indexOf('data-testid="run-options-confirm"'));
    expect(title).toContain('data-testid="run-options-cancel"');
    // 标题页菜单（title-menu）里没有选项区
    const menu = title.indexOf('className="title-menu"');
    expect(title.slice(menu, menu + 2600)).not.toContain('data-testid="run-options"');
  });

  it('「新游戏」只打开面板、不直接开局；首局引导只在面板确认开局时、且无活动存档时 arm', () => {
    const newRun_ = title.indexOf('data-testid="new-run"');
    const before = title.lastIndexOf('<button', newRun_);
    expect(title.slice(before, title.indexOf('</button>', newRun_))).toContain('setOptionsOpen(true)');
    expect(title.slice(before, title.indexOf('</button>', newRun_))).not.toContain('requestNewGame');
    expect(title.match(/armOnboarding\(\);/g)).toHaveLength(1);
    const arm = title.indexOf('armOnboarding();');
    const confirm = title.indexOf('data-testid="run-options-confirm"');
    expect(title.lastIndexOf('onClick={startFromOptions}', confirm), '确认按钮走 startFromOptions').toBeGreaterThan(title.lastIndexOf('startFromOptions = () =>', confirm));
    expect(title.slice(title.indexOf('const startFromOptions'), arm)).toContain('if (!state.hasSave)');
  });

  it('有活动存档时覆盖确认取消后回到面板：面板按「打开且没有待确认的覆盖」渲染，取消不改存档不开局', () => {
    expect(title).toContain('{optionsOpen && !state.pendingNewGame && (');
    const { store, actions } = setup();
    actions.requestNewGame('KEEPME');
    actions.selectBlind();
    const before = JSON.stringify(run(store));
    actions.requestNewGame('OTHER', { deckId: 'headstart', stakeId: 'long-night' });
    expect(store.getState().pendingNewGame).toMatchObject({ seed: 'OTHER', options: { deckId: 'headstart', stakeId: 'long-night' } });
    actions.cancelNewGame();
    expect(store.getState().pendingNewGame).toBeNull();
    expect(JSON.stringify(run(store)), '取消：对局与存档不变').toBe(before);
    expect(store.getState().hasSave).toBe(true);
  });

  it('默认基础 + 标准；终局页「再来一局」「同种子重开」直接开局、不弹选择面板', () => {
    expect(DEFAULT_RUN_OPTIONS).toEqual({ deckId: 'base', stakeId: 'standard' });
    expect(end).toContain("onClick={() => actions.requestNewGame('')} data-testid=\"play-again\"");
    expect(end).toContain("actions.requestNewGame(run.seed, { deckId: run.deckId, stakeId: run.stakeId })");
    expect(end).not.toContain('run-options');
  });
});
