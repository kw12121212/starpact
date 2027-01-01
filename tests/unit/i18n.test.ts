// i18n 核心（任务 add-i18n-core-and-settings）：
// 字典完整性（两种语言键集合、非空译文、占位符一致、英文无中文残留与禁用词）、系统语言解析、
// 语言持久化（增量合并、损坏回退）、订阅通知与插值、默认 zh-CN 下既有文案不变。
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { createI18n, detectSystemLanguage, formatText, placeholdersOf, resolveLocale, UPDATE_ERROR_TEXTS, UI_TEXTS } from '../../src/i18n';
import { formatTimeMs } from '../../src/i18n/format';
import type { ContentKind, Locale, UiKey } from '../../src/i18n';
import { LOCALE_LABEL, LOCALES, isLocale } from '../../src/i18n/types';
import { UI_ZH } from '../../src/i18n/uiTexts.zh-CN';
import { UI_EN } from '../../src/i18n/uiTexts.en';
import { MESSAGE_ZH, type MessageKey } from '../../src/i18n/messageTexts.zh-CN';
import { MESSAGE_EN } from '../../src/i18n/messageTexts.en';
import { contributionLabel, isDebuffedContribution, renderMessage } from '../../src/i18n/message';
import { cardRef, contentRef, isMessage, labelRef, msg } from '../../src/i18n/messageCore';
import { SETTINGS_KEY, loadSettings, patchSettings, type SettingsBackend } from '../../src/platform/settings';
import { createStorage } from '../../src/platform/storage';
import { UPDATE_ERROR_CODES } from '../../src/platform/updateCheck';
import { contentLabel, contentText } from '../../src/i18n/content';
import type { JokerId } from '../../src/engine/types';
import { ENHANCEMENTS, EDITIONS } from '../../src/engine/cardMods';
import { HANDS } from '../../src/content/hands';
import { SUITS } from '../../src/engine/cards';
import { JOKERS } from '../../src/content/jokers';
import { CONSUMABLES } from '../../src/content/consumables';
import { BOSSES } from '../../src/content/bosses';
import { VOUCHERS } from '../../src/content/vouchers';
import { SKIP_TAGS } from '../../src/content/skipTags';
import { DECKS, STAKES } from '../../src/content/decks';
import { buyShopItem, newRun, playCards, selectBlind, selectionError } from '../../src/engine/run';
import { itemPriceFor, rollShop } from '../../src/engine/shop';
import { Rng } from '../../src/engine/rng';
import { createActions } from '../../src/state/actions';
import { createStore } from '../../src/state/store';

function memory(initial?: Record<string, unknown>): SettingsBackend & { map: Map<string, string>; removeItem(key: string): void } {
  const map = new Map<string, string>();
  if (initial) map.set(SETTINGS_KEY, JSON.stringify(initial));
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

/** 面向玩家的英文禁用词（对标原版专名 / 回声）；对标原版名称用拆分字符类写，不写出原名 */
const FORBIDDEN_EN = [/\bjok(er|ers)\b/i, /\btarot\b/i, /\bplanet(s)?\b/i, /\bspectral\b/i, /\bvoucher(s)?\b/i, /\bbooster\b/i, /\bglass\b/i, /\bpolychrome\b/i, /\bholographic\b/i, /\bfoil\b/i, /\bskip tag\b/i, /\bwild\b/i, /\bsteel\b/i, /\bmega\b/i, /balat[r]o/i, /小丑[牌]/];
const CJK = /[\u4e00-\u9fff]/;

describe('系统语言解析', () => {
  it('以 zh 开头用简体中文，其余用 English；检测不到时回退默认 zh-CN', () => {
    for (const zh of ['zh-CN', 'zh', 'zh-Hans', 'zh-TW', 'zh-HK', 'zh-Hant-TW', 'ZH-cn']) expect(resolveLocale(zh), zh).toBe('zh-CN');
    for (const other of ['en-US', 'en', 'en-GB', 'fr-FR', 'ja', 'de-DE']) expect(resolveLocale(other), other).toBe('en');
    expect(resolveLocale(null)).toBe('zh-CN');
    expect(resolveLocale(undefined)).toBe('zh-CN');
    expect(resolveLocale('')).toBe('zh-CN');
  });

  it('isLocale 只接受两种语言；语言标签用各自语言书写', () => {
    expect(isLocale('zh-CN')).toBe(true);
    expect(isLocale('en')).toBe(true);
    for (const bad of ['zh', 'en-US', '', null, 1]) expect(isLocale(bad)).toBe(false);
    expect(LOCALE_LABEL['zh-CN']).toBe('简体中文');
    expect(LOCALE_LABEL.en).toBe('English');
    expect([...LOCALES]).toEqual(['zh-CN', 'en']);
  });

  it('Web / Android 的系统语言取自 navigator.language；没有 navigator（或没有 language）时为 null', () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    Object.defineProperty(globalThis, 'navigator', { value: { language: 'zh-Hans-CN' }, configurable: true });
    expect(detectSystemLanguage()).toBe('zh-Hans-CN');
    Object.defineProperty(globalThis, 'navigator', { value: undefined, configurable: true });
    expect(detectSystemLanguage()).toBeNull();
    Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true });
    expect(detectSystemLanguage()).toBeNull();
    if (original) Object.defineProperty(globalThis, 'navigator', original);
    else delete (globalThis as { navigator?: unknown }).navigator;
  });
});

describe('界面字典完整性', () => {
  const keys = Object.keys(UI_ZH) as UiKey[];

  it('zh-CN 与 en 的键集合完全一致，且两种语言的译文都非空', () => {
    expect(Object.keys(UI_EN).sort()).toEqual([...keys].sort());
    for (const key of keys) {
      expect(UI_TEXTS['zh-CN'][key].trim(), key).not.toBe('');
      expect(UI_TEXTS.en[key].trim(), key).not.toBe('');
    }
  });

  it('同一键在两种语言里的占位符集合一致', () => {
    for (const key of keys) {
      expect(placeholdersOf(UI_TEXTS.en[key]).sort(), key).toEqual(placeholdersOf(UI_TEXTS['zh-CN'][key]).sort());
    }
  });

  it('英文译文无中文残留、无禁用词与对标原版名称；中文无对标原版名称', () => {
    for (const key of keys) {
      expect(CJK.test(UI_TEXTS.en[key]), `${key}: ${UI_TEXTS.en[key]}`).toBe(false);
      for (const re of FORBIDDEN_EN) expect(re.test(UI_TEXTS.en[key]), `${key} / ${re}: ${UI_TEXTS.en[key]}`).toBe(false);
      expect(/balat[r]o/i.test(UI_TEXTS['zh-CN'][key]), key).toBe(false);
      expect(/小丑[牌]/.test(UI_TEXTS['zh-CN'][key]), key).toBe(false);
    }
  });

  it('原文案没有遗漏：旧 strings.ts / updateTexts.ts 的键都仍在字典里，zh-CN 文本保持不变（抽样）', () => {
    for (const key of ['gameTitle', 'continue', 'newGame', 'ante', 'playHand', 'cashout', 'shop', 'victory', 'defeat', 'settingsEntry', 'checkNow', 'installUpdate', 'androidDownloadInstall']) {
      expect(keys, key).toContain(key);
    }
    expect(UI_TEXTS['zh-CN'].gameTitle).toBe('星契牌局');
    expect(UI_TEXTS['zh-CN'].tagline).toBe('在星蚀降临前，用一手好牌兑现契约。');
    expect(UI_TEXTS['zh-CN'].confirmCashout).toBe('确认并进入商店');
    expect(UI_TEXTS['zh-CN'].shopHint).toContain('不可出售');
    expect(UI_TEXTS.en.gameTitle).toBe('Starpact');
  });

  // [req:player-experience#v09-button-text-layout]
  it('v0.9 按钮文字规范：文案定稿（弃牌用尽 / None left、Play、Levels、Start New、Export Save、Go to the Shop、Need more coins、Slots full、Same Seed、Auto update check）', () => {
    expect(UI_TEXTS['zh-CN'].discardsExhausted).toBe('弃牌用尽');
    expect(UI_TEXTS.en.discardsExhausted).toBe('None left');
    expect(UI_TEXTS.en.playHand).toBe('Play');
    expect(UI_TEXTS.en.handLevelsButton, '工具行按钮 Levels（新 key）').toBe('Levels');
    expect(UI_TEXTS.en.handLevels, '弹层标题 / aria 仍 Hand Levels').toBe('Hand Levels');
    expect(UI_TEXTS['zh-CN'].handLevelsButton).toBe('牌型等级');
    expect(UI_TEXTS.en.startNew).toBe('Start New');
    expect(UI_TEXTS.en.exportSave).toBe('Export Save');
    expect(UI_TEXTS.en.importSave).toBe('Import Save');
    expect(UI_TEXTS.en.exportSaveEnded).toBe('Export Save (run over)');
    expect(UI_TEXTS.en.confirmCashout).toBe('Go to the Shop');
    expect(UI_TEXTS.en.notEnoughMoney).toBe('Need more coins');
    expect(UI_TEXTS.en.instrumentSlotsFull).toBe('Slots full');
    expect(UI_TEXTS.en.slotsFull).toBe('Sigil slots full');
    expect(UI_TEXTS.en.restartSeed).toBe('Same Seed');
    expect(UI_TEXTS.en.autoCheckOn).toBe('Auto update check: on');
    expect(UI_TEXTS.en.autoCheckOff).toBe('Auto update check: off');
    expect(UI_TEXTS.en.firstHandTip, '提示文案跟随按钮名').toContain('tap Play');
  });

  it('v0.9 按钮文字规范（B-10 字典守卫）：按钮文案不以全角标点结尾；出售 / 确认出售用 priceParen（半角括号），paren 仍供 aria / 卡面使用', () => {
    const tail = /[\u3000-\u303f\uff00-\uffef]$/;
    const buttonKeys: UiKey[] = [
      'playHand', 'discard', 'discardsExhausted', 'playScoresZero', 'handLevelsButton', 'hintToggle', 'deckView', 'clearSelection',
      'startNew', 'exportSave', 'importSave', 'exportSaveEnded', 'confirmCashout', 'cashoutConfirmFinal', 'notEnoughMoney', 'slotsFull',
      'instrumentSlotsFull', 'sold', 'buy', 'reroll', 'leaveShop', 'cancel', 'sell', 'confirmSell', 'importOverwriteConfirm', 'restartSeed',
      'copySeed', 'playAgain', 'backToTitle', 'endRun', 'autoCheckOn', 'autoCheckOff', 'checkNow', 'skipBlind',
      'onboardingBack', 'onboardingNext', 'onboardingSkip', 'confirmSkip',
    ];
    for (const locale of LOCALES) {
      for (const key of buttonKeys) expect(UI_TEXTS[locale][key], `${locale} ${key}`).not.toMatch(tail);
      for (const action of ['sell', 'confirmSell'] as const) {
        const price = formatText(UI_TEXTS[locale].price, { n: 2 });
        const text = UI_TEXTS[locale][action] + formatText(UI_TEXTS[locale].priceParen, { text: price });
        expect(text, `${locale} ${action} 按钮文案不以全角标点结尾（${text}）`).not.toMatch(tail);
        expect(text, `${locale} ${action} 按钮文案含价格`).toContain(price);
      }
    }
    expect(UI_TEXTS['zh-CN'].paren, 'paren 仍是全角括号（aria / 卡面）').toBe('（{text}）');
    expect(UI_TEXTS['zh-CN'].priceParen, '中文出售按钮用半角括号').toBe(' ({text})');
    // 出售 / 确认出售按钮不再用 paren（JokerDetail / InstrumentDetail）；paren 的其它使用处（Card / Shop aria）保留
    const joker = readFileSync('src/ui/components/JokerDetail.tsx', 'utf8');
    const inst = readFileSync('src/ui/components/InstrumentDetail.tsx', 'utf8');
    expect(joker).toContain("t('priceParen'");
    expect(inst).toContain("t('priceParen'");
    expect(joker).not.toContain("t('paren'");
    expect(inst).not.toContain("t('paren'");
    expect(readFileSync('src/ui/components/Card.tsx', 'utf8')).toContain("t('paren'");
  });

  it('枚举型名称（牌型 / 花色 / 附魔 / 星印）两种语言齐全，英文无禁用词', () => {
    for (const h of HANDS) {
      expect(contentLabel('zh-CN', 'hand', h.id)).toBe(h.name);
      expect(contentLabel('en', 'hand', h.id)).toMatch(/^[A-Za-z ]+$/);
    }
    for (const suit of SUITS) expect(contentLabel('en', 'suit', suit)).toMatch(/^(Spades|Hearts|Clubs|Diamonds)$/);
    expect(contentLabel('en', 'enhancement', 'glass')).toBe('Crystal');
    expect(contentLabel('zh-CN', 'enhancement', 'glass')).toBe('琉璃');
    expect(ENHANCEMENTS.every((e) => contentLabel('en', 'enhancement', e) && !CJK.test(contentLabel('en', 'enhancement', e)))).toBe(true);
    expect(EDITIONS.every((e) => contentLabel('en', 'edition', e) && !CJK.test(contentLabel('en', 'edition', e)))).toBe(true);
    for (const map of ['casketType', 'casketSize', 'rarity', 'consumableKind', 'blind'] as const) {
      const sample = map === 'casketSize' ? 'mega' : map === 'blind' ? 'boss' : map === 'rarity' ? 'rare' : map === 'consumableKind' ? 'orbit' : 'standard';
      expect(CJK.test(contentLabel('en', map, sample)), `${map}`).toBe(false);
    }
    expect(contentLabel('en', 'casketSize', 'mega')).toBe('Grand');
    expect(contentLabel('en', 'casketType', 'joker')).toBe('Sigil Casket');
  });

  it('更新错误码在两种语言下都有文案；中文以句号结尾、英文无中文', () => {
    for (const code of UPDATE_ERROR_CODES) {
      expect(UPDATE_ERROR_TEXTS['zh-CN'][code], code).toMatch(/。$/);
      expect(UPDATE_ERROR_TEXTS.en[code], code).toMatch(/[.!]$/);
      expect(CJK.test(UPDATE_ERROR_TEXTS.en[code]), code).toBe(false);
    }
  });
});

describe('formatText 插值', () => {
  it('替换给出的占位符，未给出的原样保留；数字也可', () => {
    expect(formatText('发现新版本 {version}（{count}）', { version: '0.4.0', count: 3 })).toBe('发现新版本 0.4.0（3）');
    expect(formatText('保留 {unknown}', {})).toBe('保留 {unknown}');
    expect(placeholdersOf('{a} {b} {a}')).toEqual(['a', 'b']);
  });
});

describe('createI18n：默认语言、切换与持久化', () => {
  it('没有保存过语言时按系统语言决定', () => {
    expect(createI18n({ backend: memory(), systemLanguage: 'zh-CN' }).getLocale()).toBe('zh-CN');
    expect(createI18n({ backend: memory(), systemLanguage: 'en-US' }).getLocale()).toBe('en');
    expect(createI18n({ backend: memory(), systemLanguage: null }).getLocale()).toBe('zh-CN');
    expect(createI18n({ backend: memory(), systemLanguage: 'en-US' }).isFollowingSystem()).toBe(true);
  });

  it('保存过的语言优先于系统语言', () => {
    const i18n = createI18n({ backend: memory({ locale: 'en', muted: true }), systemLanguage: 'zh-CN' });
    expect(i18n.getLocale()).toBe('en');
    expect(i18n.isFollowingSystem()).toBe(false);
  });

  it('语言值损坏或未知时回退系统语言，且不影响其它设置字段', () => {
    for (const bad of ['zh', 'en-US', 'fr', '', 1]) {
      const backend = memory({ locale: bad, muted: true, autoUpdateCheck: false });
      const i18n = createI18n({ backend, systemLanguage: 'en-GB' });
      expect(i18n.getLocale(), String(bad)).toBe('en');
      expect(i18n.isFollowingSystem()).toBe(true);
      expect(loadSettings(backend)).toMatchObject({ muted: true, autoUpdateCheck: false, locale: null });
    }
  });

  it('setLocale 立即生效、通知订阅者，并增量写入设置（保留静音 / 自动检查 / 未知字段）', () => {
    const backend = memory({ muted: true, autoUpdateCheck: false, lastUpdateCheckAt: 123, futureField: 'keep' });
    const i18n = createI18n({ backend, systemLanguage: 'zh-CN' });
    const seen: Locale[] = [];
    const unsubscribe = i18n.subscribe(() => seen.push(i18n.getLocale()));
    expect(i18n.t('continue')).toBe('继续');
    i18n.setLocale('en');
    expect(i18n.getLocale()).toBe('en');
    expect(i18n.t('continue')).toBe('Continue');
    expect(seen).toEqual(['en']);
    expect(JSON.parse(backend.map.get(SETTINGS_KEY)!)).toEqual({ muted: true, autoUpdateCheck: false, lastUpdateCheckAt: 123, futureField: 'keep', locale: 'en' });
    // 设为同一语言不重复通知；取消订阅后不再通知
    i18n.setLocale('en');
    expect(seen).toEqual(['en']);
    unsubscribe();
    i18n.setLocale('zh-CN');
    expect(seen).toEqual(['en']);
    expect(i18n.t('continue')).toBe('继续');
    expect(JSON.parse(backend.map.get(SETTINGS_KEY)!)).toMatchObject({ muted: true, futureField: 'keep', locale: 'zh-CN' });
  });

  it('系统语言变化只在用户没选过语言时生效', () => {
    const following = createI18n({ backend: memory(), systemLanguage: 'zh-CN' });
    following.setSystemLanguage('en-US');
    expect(following.getLocale()).toBe('en');
    const chosen = createI18n({ backend: memory({ locale: 'zh-CN' }), systemLanguage: 'zh-CN' });
    chosen.setSystemLanguage('en-US');
    expect(chosen.getLocale()).toBe('zh-CN');
  });

  it('语言切换只写设置键，不碰对局存档键；重开应用保持选择', () => {
    const backend = memory();
    backend.map.set('starpact:save:v3', '{"keep":true}');
    const first = createI18n({ backend, systemLanguage: 'en-US' });
    first.setLocale('zh-CN');
    expect([...backend.map.keys()].sort()).toEqual(['starpact:save:v3', SETTINGS_KEY]);
    expect(createI18n({ backend, systemLanguage: 'en-US' }).getLocale()).toBe('zh-CN');
  });

  it('t 按当前语言插值；缺参时占位符原样保留（便于发现漏参）；error 与 formatTime 随语言变化', () => {
    const i18n = createI18n({ backend: memory(), systemLanguage: 'zh-CN' });
    expect(i18n.t('downloading', { percent: 42 })).toBe('下载中 42%');
    expect(i18n.t('downloading')).toBe('下载中 {percent}%');
    expect(i18n.error('TIMEOUT')).toMatch(/超时/);
    expect(i18n.formatTime(Date.UTC(2026, 0, 2, 3, 4, 5))).toMatch(/2026/);
    i18n.setLocale('en');
    expect(i18n.t('downloading', { percent: 42 })).toBe('Downloading 42%');
    expect(i18n.error('TIMEOUT')).toMatch(/timed out/);
    expect(i18n.formatTime(Date.UTC(2026, 0, 2, 3, 4, 5))).toMatch(/2026/);
  });

  it('formatTime 用 0–23 小时制：0 点在两种语言下都显示 00:xx，不出现「24:xx」（旧 ICU 的 hour12:false 怪癖）', () => {
    const midnight = new Date(2026, 0, 2, 0, 19, 49).getTime();
    for (const locale of LOCALES) {
      const text = formatTimeMs(midnight, locale);
      expect(text, locale).toMatch(/(^|[\s,])00:19:49/);
      expect(text, locale).not.toContain('24:');
    }
    expect(formatTimeMs(new Date(2026, 0, 2, 15, 19, 49).getTime(), 'en')).toMatch(/(^|[\s,])15:19:49/);
    expect(formatTimeMs(new Date(2026, 0, 2, 15, 19, 49).getTime(), 'zh-CN')).toMatch(/15:19:49/);
  });

  it('默认 zh-CN 下既有关键文案与原界面逐字一致', () => {
    const i18n = createI18n({ backend: memory(), systemLanguage: 'zh-CN' });
    expect(i18n.t('slotsFull')).toBe('契符槽已满');
    expect(i18n.t('notEnoughMoney')).toBe('星币不足');
    expect(i18n.t('timesSuffix', { n: 4 })).toBe('4 次');
    expect(i18n.t('withReason', { text: '种子', reason: 'ABC' })).toBe('种子：ABC');
    expect(i18n.t('casketChooseOne', { n: 3 })).toBe('3 选 1');
  });

  it('patchSettings 的语言写入与静音开关互不影响', () => {
    const backend = memory({ muted: true });
    patchSettings({ locale: 'en' }, backend);
    patchSettings({ muted: false }, backend);
    expect(loadSettings(backend)).toMatchObject({ muted: false, locale: 'en', autoUpdateCheck: true });
  });
});

// [req:player-experience#v04-localization] [req:player-experience#original-presentation]
describe('内容字典完整性（契符 44 / 星仪 38 / 星蚀 23 / 星券 8 / 星签 6 / 牌组 4 / 难度 3）', () => {
  const tables: [ContentKind, readonly { id: string; name: string; desc: string }[]][] = [
    ['joker', JOKERS],
    ['consumable', CONSUMABLES],
    ['boss', BOSSES],
    ['voucher', VOUCHERS],
    ['skipTag', SKIP_TAGS],
    ['deck', DECKS],
    ['stake', STAKES],
  ];

  it('每条内容在 zh-CN 与 en 下都有非空名称与描述；中文取自内容表（id 稳定不变）', () => {
    expect(JOKERS).toHaveLength(60);
    expect(CONSUMABLES).toHaveLength(46);
    expect(BOSSES).toHaveLength(27);
    expect(VOUCHERS).toHaveLength(8);
    expect(SKIP_TAGS).toHaveLength(6);
    for (const [kind, rows] of tables) {
      for (const row of rows) {
        expect(contentText('zh-CN', kind, row.id), `${kind}:${row.id}`).toEqual({ name: row.name, desc: row.desc });
        const en = contentText('en', kind, row.id);
        expect(en.name.trim(), `${kind}:${row.id}`).not.toBe('');
        expect(en.desc.trim(), `${kind}:${row.id}`).not.toBe('');
        expect(en.name, `${kind}:${row.id}`).not.toBe(row.name);
      }
    }
  });

  it('英文内容无中文残留、无禁用词与对标原版名称；中文内容无对标原版名称', () => {
    for (const [kind, rows] of tables) {
      for (const row of rows) {
        const en = contentText('en', kind, row.id);
        for (const text of [en.name, en.desc]) {
          expect(CJK.test(text), `${kind}:${row.id}: ${text}`).toBe(false);
          for (const re of FORBIDDEN_EN) expect(re.test(text), `${kind}:${row.id} / ${re}: ${text}`).toBe(false);
        }
        expect(/balat[r]o/i.test(row.name + row.desc), row.id).toBe(false);
      }
    }
  });
});

describe('结构化消息字典', () => {
  const keys = Object.keys(MESSAGE_ZH) as MessageKey[];

  it('zh-CN 与 en 键集合一致、译文非空、占位符一致、英文无中文与禁用词', () => {
    expect(Object.keys(MESSAGE_EN).sort()).toEqual([...keys].sort());
    for (const key of keys) {
      expect(MESSAGE_ZH[key].trim(), key).not.toBe('');
      expect(MESSAGE_EN[key].trim(), key).not.toBe('');
      expect(placeholdersOf(MESSAGE_EN[key]).sort(), key).toEqual(placeholdersOf(MESSAGE_ZH[key]).sort());
      expect(CJK.test(MESSAGE_EN[key]), `${key}: ${MESSAGE_EN[key]}`).toBe(false);
      for (const re of FORBIDDEN_EN) expect(re.test(MESSAGE_EN[key]), `${key} / ${re}`).toBe(false);
      expect(/balat[r]o/i.test(MESSAGE_ZH[key]), key).toBe(false);
    }
  });

  it('引擎 / 状态 / 存储层只依赖 messageCore（类型与构造器），不依赖渲染与字典', () => {
    const dir = resolve(fileURLToPath(new URL('../../src/engine', import.meta.url)));
    const files = [...readdirSync(dir), '../state/store.ts', '../state/actions.ts', '../platform/storage.ts', '../platform/saveCode.ts'];
    for (const f of files) {
      const source = readFileSync(join(dir, f), 'utf8');
      for (const m of source.matchAll(/from '\.\.\/i18n\/([^']+)'/g)) expect(m[1], `${f} imports i18n/${m[1]}`).toBe('messageCore');
    }
  });

  it('嵌套消息、内容引用、牌名引用按语言渲染；冻结 v1 校验器的中文细节在英文下按表翻译', () => {
    expect(renderMessage('zh-CN', msg('shop.no-money', { cost: 5 }))).toBe('星币不足（需要 $5）');
    expect(renderMessage('en', msg('shop.no-money', { cost: 5 }))).toBe('Not enough Star Coins ($5 needed)');
    expect(renderMessage('zh-CN', msg('save.run-invalid', { detail: msg('valid.seed') }))).toBe('对局数据非法：种子非法');
    expect(renderMessage('en', msg('save.run-invalid', { detail: msg('valid.seed') }))).toBe('Invalid run data: invalid seed');
    expect(renderMessage('zh-CN', msg('save.run-invalid', { detail: msg('valid.not-array', { field: msg('valid.f-deck') }) }))).toBe('对局数据非法：牌组 不是数组');
    expect(renderMessage('en', msg('save.run-invalid', { detail: msg('valid.not-array', { field: msg('valid.f-deck') }) }))).toBe('Invalid run data: Deck is not an array');
    expect(renderMessage('zh-CN', msg('save.run-invalid', { detail: '种子非法' }))).toBe('对局数据非法：种子非法');
    expect(renderMessage('en', msg('save.run-invalid', { detail: '种子非法' }))).toBe('Invalid run data: invalid seed');
    expect(renderMessage('en', msg('save.run-invalid', { detail: '牌组 不是数组' }))).toBe('Invalid run data: Deck is not an array');
    const gain = msg('tag.gain-instrument', { instrument: contentRef('consumable', 'forge-star') });
    expect(renderMessage('zh-CN', gain)).toBe('获得铸星');
    expect(renderMessage('en', gain)).toBe('Gained Forge Star');
    const enh = msg('tag.card-gains-enhancement', { card: cardRef({ rank: 11, suit: 'spades' }), enh: labelRef('enhancement', 'glass') });
    expect(renderMessage('zh-CN', enh)).toBe('黑桃J获得琉璃');
    expect(renderMessage('en', enh)).toBe('Jack of Spades gained Crystal');
    const skip = msg('skip.success', { tag: contentRef('skipTag', 'glean'), message: msg('tag.gain-money', { amount: 4 }) });
    expect(renderMessage('zh-CN', skip)).toBe('跳过成功：拾遗签，获得 $4');
    expect(renderMessage('en', skip)).toBe('Skipped: Glean Omen — Gained $4');
  });

  it('引擎命令返回结构化原因；默认 zh-CN 渲染与原中文逐字一致', () => {
    const run = newRun('I18N-REASON');
    const rolled = rollShop(new Rng(run.rngState), true);
    const shop = { ...rolled, paidRerolls: 0, freeRerollUsed: false, pack: null };
    const inShop = { ...run, phase: 'shop' as const, shop, money: 0 };
    const cost = itemPriceFor(inShop, shop.items[0]!);
    const broke = buyShopItem(inShop, 0);
    expect(broke.ok).toBe(false);
    if (!broke.ok) {
      expect(broke.reason.key).toBe('shop.no-money');
      expect(renderMessage('zh-CN', broke.reason)).toBe(`星币不足（需要 $${cost}）`);
      expect(renderMessage('en', broke.reason)).toBe(`Not enough Star Coins ($${cost} needed)`);
    }
    const wrong = playCards(run, [1, 2]);
    expect(wrong.ok).toBe(false);
    if (!wrong.ok) {
      expect(renderMessage('zh-CN', wrong.reason)).toBe('当前不在对局中');
      expect(renderMessage('en', wrong.reason)).toBe('Not in a round');
    }
    const many = selectionError({ ...run, phase: 'round', hand: run.deck.slice(0, 8) }, [1, 2, 3, 4, 5, 6]);
    expect(renderMessage('zh-CN', many!)).toBe('请选择 1–5 张牌');
    expect(renderMessage('en', many!)).toBe('Select 1\u20135 cards');
  });

  it('计分明细存结构化来源：label 与 v0.3 逐字一致，界面按语言渲染', () => {
    const base = newRun('I18N-SCORE');
    const withJokers = { ...base, jokers: [{ uid: 1, id: 'stardust' as JokerId, disabled: false, faceDown: false }], uidCounter: 1 };
    const round = selectBlind(withJokers);
    expect(round.ok).toBe(true);
    if (!round.ok) return;
    const cards = round.state.hand.slice(0, 1).map((c) => c.uid);
    const played = playCards(round.state, cards);
    expect(played.ok).toBe(true);
    if (!played.ok) return;
    const contributions = played.value.hand.contributions;
    expect(contributions.length).toBeGreaterThan(0);
    for (const c of contributions) {
      expect(c.source, c.label).toBeDefined();
      expect(contributionLabel('zh-CN', c), c.label).toBe(c.label);
      expect(contributionLabel('en', c), c.label).not.toMatch(CJK);
    }
    const hand = contributions.find((c) => c.source?.kind === 'hand');
    const sigil = contributions.find((c) => c.source?.kind === 'joker');
    const card = contributions.find((c) => c.source?.kind === 'card');
    expect(hand && contributionLabel('zh-CN', hand)).toBe('高牌');
    expect(hand && contributionLabel('en', hand)).toBe('High Card');
    expect(sigil && contributionLabel('zh-CN', sigil)).toBe('星屑');
    expect(sigil && contributionLabel('en', sigil)).toBe('Stardust');
    expect(card && contributionLabel('en', card)).toMatch(/of (Spades|Hearts|Clubs|Diamonds)$/);
    expect(contributions.every((c) => isDebuffedContribution(c) === false)).toBe(true);
    // 只有 label 的旧存档条目：原样显示
    expect(contributionLabel('en', { kind: 'chips', label: '黑桃6', value: 1, multAfter: 1, chipsAfter: 1 })).toBe('黑桃6');
    expect(isDebuffedContribution({ kind: 'chips', label: '黑桃6（禁用）', value: 0, multAfter: 1, chipsAfter: 1 })).toBe(true);
  });

  it('store.notice / loadMessage 是结构化消息；切换语言不改变存档码、对局与随机数', () => {
    const mem = memory();
    const storage = createStorage(mem);
    const store = createStore();
    const actions = createActions(store, storage);
    actions.init();
    actions.requestNewGame('I18N-SWITCH');
    actions.selectBlind();
    const before = store.getState().run!;
    const codeBefore = actions.exportSaveCode();
    expect(typeof codeBefore).toBe('string');
    // 引擎拒绝的命令：notice 是消息对象，按语言渲染
    actions.sellJoker(999);
    const notice = store.getState().notice;
    expect(isMessage(notice)).toBe(true);
    expect(renderMessage('zh-CN', notice!)).toBe('没有这张契符');
    expect(renderMessage('en', notice!)).toBe('You do not own that Sigil');
    // 切换语言只写设置键；存档键、存档码、对局状态与 RNG 完全不变
    const saveBefore = mem.map.get('starpact:save:v3');
    patchSettings({ locale: 'en' }, mem);
    patchSettings({ locale: 'zh-CN' }, mem);
    expect(mem.map.get('starpact:save:v3')).toBe(saveBefore);
    expect(actions.exportSaveCode()).toBe(codeBefore);
    expect(store.getState().run).toEqual(before);
    expect(store.getState().run!.rngState).toBe(before.rngState);
    expect(renderMessage('en', notice!)).toBe('You do not own that Sigil');
    expect(renderMessage('zh-CN', notice!)).toBe('没有这张契符');
  });
});
