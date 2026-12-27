// 本地设置：与对局存档完全独立，三端共用同一份 localStorage 键。
// v0.4 起写入改为增量合并：读取现有对象后只更新本次给出的字段，保留 muted 与其它（含未来/未知）字段。
// 读取逐字段校验：损坏或非法值回退默认，永不抛错阻断游戏。
// v0.4 起增加 locale（界面语言）：null 表示用户尚未选择，界面按系统语言决定（见 i18n）。
// v0.5 起增加 handSort（手牌显示顺序）：只影响界面渲染顺序，不进对局存档。
// v0.5 起增加 scoreSpeed（计分演出速度）与 reducedMotion（减少动态效果）。
import { isLocale, type Locale } from '../i18n/types';

export const SETTINGS_KEY = 'starpact:settings:v1';

/** 手牌显示顺序：按点数（默认）/ 按花色 */
export type HandSortMode = 'rank' | 'suit';

/** 计分演出速度：1×（默认，约 220ms/步）、2×、4× */
export type ScoreSpeed = 1 | 2 | 4;

/** 减少动态效果：跟随系统 / 开 / 关 */
export type ReducedMotion = 'system' | 'on' | 'off';

export interface GameSettings {
  muted: boolean;
  /** 界面就绪后是否自动检查更新（默认开启） */
  autoUpdateCheck: boolean;
  /** 上次检查更新的尝试时间（毫秒时间戳，失败也计入）；null 表示从未检查 */
  lastUpdateCheckAt: number | null;
  /** 界面语言；null 表示未保存过选择，按系统语言决定 */
  locale: Locale | null;
  /** 手牌显示顺序（纯界面偏好） */
  handSort: HandSortMode;
  /** 计分演出速度（纯界面偏好） */
  scoreSpeed: ScoreSpeed;
  /** 减少动态效果（纯界面偏好） */
  reducedMotion: ReducedMotion;
  /** v0.5 起：背景音乐与音效分开关 / 音量（0–1）；总静音 muted 仍优先让全部声音静默 */
  bgmOn: boolean;
  bgmVolume: number;
  sfxOn: boolean;
  sfxVolume: number;
  /** v0.5 起：首局引导已完成或跳过（只写设置，不进对局存档） */
  onboardingSeen: boolean;
}

/** 可写入的字段（与 GameSettings 相同；未知字段不会被写入，但读取时保留） */
export type SettingsPatch = Partial<GameSettings>;

export interface SettingsBackend {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const DEFAULT_SETTINGS: Readonly<GameSettings> = Object.freeze({
  muted: false,
  autoUpdateCheck: true,
  lastUpdateCheckAt: null,
  locale: null,
  handSort: 'rank',
  scoreSpeed: 1,
  reducedMotion: 'system',
  bgmOn: true,
  bgmVolume: 0.6,
  sfxOn: true,
  sfxVolume: 0.8,
  onboardingSeen: false,
});

export function isHandSortMode(value: unknown): value is HandSortMode {
  return value === 'rank' || value === 'suit';
}

export function isScoreSpeed(value: unknown): value is ScoreSpeed {
  return value === 1 || value === 2 || value === 4;
}

export function isVolume(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;
}

export function isReducedMotion(value: unknown): value is ReducedMotion {
  return value === 'system' || value === 'on' || value === 'off';
}

function defaultBackend(): SettingsBackend | null {
  return (globalThis as { localStorage?: SettingsBackend }).localStorage ?? null;
}

/** 逐字段校验：任何非法字段回退默认值，不影响其它字段 */
export function parseSettings(raw: unknown): GameSettings {
  const src = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const muted = typeof src.muted === 'boolean' ? src.muted : DEFAULT_SETTINGS.muted;
  const autoUpdateCheck = typeof src.autoUpdateCheck === 'boolean' ? src.autoUpdateCheck : DEFAULT_SETTINGS.autoUpdateCheck;
  const t = src.lastUpdateCheckAt;
  const lastUpdateCheckAt = typeof t === 'number' && Number.isFinite(t) && t >= 0 ? Math.floor(t) : null;
  // 语言：只接受支持的两种；缺失、损坏或未知值一律视为「未选择」（null → 按系统语言），不影响其它字段
  const locale = isLocale(src.locale) ? src.locale : null;
  const handSort = isHandSortMode(src.handSort) ? src.handSort : DEFAULT_SETTINGS.handSort;
  const scoreSpeed = isScoreSpeed(src.scoreSpeed) ? src.scoreSpeed : DEFAULT_SETTINGS.scoreSpeed;
  const reducedMotion = isReducedMotion(src.reducedMotion) ? src.reducedMotion : DEFAULT_SETTINGS.reducedMotion;
  const bgmOn = typeof src.bgmOn === 'boolean' ? src.bgmOn : DEFAULT_SETTINGS.bgmOn;
  const bgmVolume = isVolume(src.bgmVolume) ? src.bgmVolume : DEFAULT_SETTINGS.bgmVolume;
  const sfxOn = typeof src.sfxOn === 'boolean' ? src.sfxOn : DEFAULT_SETTINGS.sfxOn;
  const sfxVolume = isVolume(src.sfxVolume) ? src.sfxVolume : DEFAULT_SETTINGS.sfxVolume;
  const onboardingSeen = typeof src.onboardingSeen === 'boolean' ? src.onboardingSeen : DEFAULT_SETTINGS.onboardingSeen;
  return { muted, autoUpdateCheck, lastUpdateCheckAt, locale, handSort, scoreSpeed, reducedMotion, bgmOn, bgmVolume, sfxOn, sfxVolume, onboardingSeen };
}

/** 读出一份已存储的设置对象；不是 JSON 对象（或读不到）时返回空对象 */
function readStoredObject(backend: SettingsBackend | null): Record<string, unknown> {
  try {
    const raw = backend?.getItem(SETTINGS_KEY);
    if (typeof raw !== 'string') return {};
    const parsed: unknown = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function loadSettings(backend: SettingsBackend | null = defaultBackend()): GameSettings {
  return parseSettings(readStoredObject(backend));
}

/**
 * 增量写入：读现有对象 → 只覆盖本次给出的字段 → 写回，并返回校验后的完整设置。
 * 存储不可用或写入抛错时静默（返回按现有内存设置合并的结果），不阻断游戏。
 */
export function patchSettings(
  patch: SettingsPatch,
  backend: SettingsBackend | null = defaultBackend(),
  current: GameSettings = loadSettings(backend),
): GameSettings {
  const merged: Record<string, unknown> = { ...readStoredObject(backend), ...patch };
  try {
    backend?.setItem(SETTINGS_KEY, JSON.stringify(merged));
  } catch {
    // 存不了设置也不阻断游戏
  }
  return parseSettings({ ...current, ...patch });
}
