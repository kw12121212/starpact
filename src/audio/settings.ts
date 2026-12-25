// 本地设置：与对局存档独立；目前只有静音开关。
// 损坏或不可用时回退为「声音开启」，永不抛错阻断游戏。
export const SETTINGS_KEY = 'starpact:settings:v1';

export interface GameSettings {
  muted: boolean;
}

export interface SettingsBackend {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultBackend(): SettingsBackend | null {
  return (globalThis as { localStorage?: SettingsBackend }).localStorage ?? null;
}

export const DEFAULT_SETTINGS: GameSettings = Object.freeze({ muted: false });

export function loadSettings(backend: SettingsBackend | null = defaultBackend()): GameSettings {
  try {
    const raw = backend?.getItem(SETTINGS_KEY);
    if (typeof raw !== 'string') return { ...DEFAULT_SETTINGS };
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'object' && parsed !== null && typeof (parsed as { muted?: unknown }).muted === 'boolean') {
      return { muted: (parsed as { muted: boolean }).muted };
    }
  } catch {
    // 读不了设置：回退默认
  }
  return { ...DEFAULT_SETTINGS };
}

export function saveSettings(settings: GameSettings, backend: SettingsBackend | null = defaultBackend()): void {
  try {
    backend?.setItem(SETTINGS_KEY, JSON.stringify({ muted: settings.muted }));
  } catch {
    // 存不了设置也不阻断游戏
  }
}
