// i18n 核心（任务 add-i18n-core-and-settings）：
// 字典完整性（两种语言键集合、非空译文、占位符一致、英文无中文残留与禁用词）、系统语言解析、
// 语言持久化（增量合并、损坏回退）、订阅通知与插值、默认 zh-CN 下既有文案不变。
import { describe, expect, it } from 'vitest';
import { createI18n, detectSystemLanguage, formatText, placeholdersOf, resolveLocale, UPDATE_ERROR_TEXTS, UI_TEXTS } from '../../src/i18n';
import type { Locale, UiKey } from '../../src/i18n';
import { LOCALE_LABEL, LOCALES, isLocale } from '../../src/i18n/types';
import { UI_ZH } from '../../src/i18n/uiTexts.zh-CN';
import { UI_EN } from '../../src/i18n/uiTexts.en';
import { SETTINGS_KEY, loadSettings, patchSettings, type SettingsBackend } from '../../src/platform/settings';
import { UPDATE_ERROR_CODES } from '../../src/platform/updateCheck';
import { contentLabel } from '../../src/i18n/content';
import { ENHANCEMENTS, EDITIONS } from '../../src/engine/cardMods';
import { HANDS } from '../../src/content/hands';
import { SUITS } from '../../src/engine/cards';
import { JOKERS } from '../../src/content/jokers';

function memory(initial?: Record<string, unknown>): SettingsBackend & { map: Map<string, string> } {
  const map = new Map<string, string>();
  if (initial) map.set(SETTINGS_KEY, JSON.stringify(initial));
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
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

  it('默认 zh-CN 下既有关键文案与原界面逐字一致', () => {
    const i18n = createI18n({ backend: memory(), systemLanguage: 'zh-CN' });
    expect(i18n.t('slotsFull')).toBe('契符槽已满');
    expect(i18n.t('notEnoughMoney')).toBe('星币不足');
    expect(i18n.t('timesSuffix', { n: 4 })).toBe('4 次');
    expect(i18n.t('buyFor', { price: '$5' })).toBe('购买 $5');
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

describe('内容英文占位（任务 2 补全前的结构检查）', () => {
  it('契符内容表 id 稳定（38 张），英文表按 id 索引、不改变内容表', () => {
    expect(JOKERS).toHaveLength(38);
    expect(new Set(JOKERS.map((j) => j.id)).size).toBe(38);
  });
});
