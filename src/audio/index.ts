// 对外入口：把设置与引擎接起来。AudioContext 在首次用户手势（unlock）时才创建；
// 没有 AudioContext 或创建失败时静默降级：所有调用都是空操作，静音开关仍可切换并持久化。
import { createEngine, type AudioEngine, type AudioMix, type TimerHost } from './engine';
import { loadSettings, patchSettings, type GameSettings, type SettingsBackend } from './settings';
import { SFX_NAMES, type AudioBackend, type SfxName } from './synth';

export type ContextFactory = () => AudioBackend | null;

export interface AudioController {
  readonly settings: GameSettings;
  /** 是否成功创建了 AudioContext */
  readonly available: boolean;
  readonly muted: boolean;
  /** 音乐 / 音效设置的当前快照（对象身份随写入变化，供 useSyncExternalStore 用） */
  readonly mixSnapshot: AudioMix;
  /** 首次用户手势后调用：创建/恢复 AudioContext 并开始 BGM；可重复调用 */
  unlock(): void;
  sfx(name: SfxName): void;
  setMuted(muted: boolean): void;
  /** 页面不可见（切后台）→ 立即静音；可见 → 按当前设置恢复。不写入设置 */
  setBackgrounded(hidden: boolean): void;
  /** 增量写入音乐 / 音效设置并立即作用到引擎（下一次播放生效） */
  setMix(mix: Partial<AudioMix>): void;
  /** 切换静音并返回新状态 */
  toggleMute(): boolean;
  dispose(): void;
  /** 静音状态订阅（React 用 useSyncExternalStore 接入） */
  subscribe(listener: () => void): () => void;
  getSnapshot(): boolean;
}

export interface AudioDeps {
  settings?: GameSettings;
  backend?: SettingsBackend | null;
  contextFactory?: ContextFactory;
  timers?: TimerHost;
}

export function defaultContextFactory(): AudioBackend | null {
  try {
    const w = globalThis as {
      AudioContext?: new () => AudioBackend;
      webkitAudioContext?: new () => AudioBackend;
    };
    const Ctor = w.AudioContext ?? w.webkitAudioContext;
    return Ctor ? new Ctor() : null;
  } catch {
    return null;
  }
}

function mixOf(s: GameSettings): AudioMix {
  return { bgmOn: s.bgmOn, bgmVolume: s.bgmVolume, sfxOn: s.sfxOn, sfxVolume: s.sfxVolume };
}

export function createAudio(deps: AudioDeps = {}): AudioController {
  const backend = deps.backend;
  let settings = deps.settings ?? loadSettings(backend);
  // 快照对象在设置不变时保持同一引用（useSyncExternalStore 的要求）
  let mixCache = mixOf(settings);
  const factory = deps.contextFactory ?? defaultContextFactory;
  let ctx: AudioBackend | null = null;
  let engine: AudioEngine | null = null;
  let failed = false;
  let disposed = false;
  let backgrounded = false;
  const listeners = new Set<() => void>();
  const emit = () => {
    for (const l of listeners) l();
  };

  const api: AudioController = {
    get settings() {
      return settings;
    },
    get available() {
      return engine !== null;
    },
    get muted() {
      return settings.muted;
    },
    get mixSnapshot() {
      return mixCache;
    },
    unlock() {
      if (disposed) return;
      if (!engine && !failed) {
        try {
          ctx = factory();
        } catch {
          ctx = null;
        }
        if (ctx) {
          engine = createEngine(ctx, settings.muted, deps.timers, mixOf(settings));
          if (backgrounded) engine.setBackgrounded(true);
          if (ctx.state === 'suspended') {
            ctx.resume().catch(() => undefined);
          }
        } else {
          failed = true;
        }
      }
      engine?.startMusic();
    },
    sfx(name) {
      engine?.play(name);
    },
    setMix(mix) {
      settings = patchSettings(mix, backend, settings);
      mixCache = mixOf(settings);
      engine?.setMix(mixOf(settings));
      emit();
    },
    setMuted(muted) {
      if (settings.muted === muted) return;
      // 增量写入：只改 muted，保留自动检查等其它设置字段
      settings = patchSettings({ muted }, backend, settings);
      mixCache = mixOf(settings);
      engine?.setMuted(muted);
      emit();
    },
    setBackgrounded(hidden) {
      backgrounded = hidden;
      engine?.setBackgrounded(hidden);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot() {
      return settings.muted;
    },
    toggleMute() {
      api.setMuted(!settings.muted);
      return settings.muted;
    },
    dispose() {
      disposed = true;
      engine?.dispose();
    },
  };
  return api;
}

export { SFX_NAMES, type SfxName, type GameSettings, type SettingsBackend, type AudioBackend, type AudioMix };
