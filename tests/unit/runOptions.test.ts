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
import { runSummaryLine } from '../../src/ui/runOptions';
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
  it('BOSS_TEXT_EN 覆盖 23 个 BossId', () => {
    expect(Object.keys(BOSS_TEXT_EN)).toHaveLength(23);
  });
});
