// 音频分项设置：解析 / 默认 / 非法回退、增量合并保留未知字段、引擎按分项设置总线增益、无 AudioContext 时静默降级。
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, parseSettings, patchSettings, type SettingsBackend } from '../../src/platform/settings';
import { createEngine, MASTER_GAIN, type AudioMix } from '../../src/audio/engine';
import { createAudio } from '../../src/audio';
import type { AudioBackend } from '../../src/audio/synth';

function memBackend(initial: Record<string, unknown> | null): SettingsBackend & { map: Map<string, string> } {
  const map = new Map<string, string>();
  if (initial) map.set('starpact:settings:v1', JSON.stringify(initial));
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) };
}

// [req:player-experience#v05-ux-polish-audio-controls]
describe('audio mix settings', () => {
  it('defaults: music and effects on at 0.6 / 0.8; invalid values fall back without touching the rest', () => {
    expect(DEFAULT_SETTINGS).toMatchObject({ bgmOn: true, bgmVolume: 0.6, sfxOn: true, sfxVolume: 0.8 });
    expect(parseSettings({})).toMatchObject({ bgmOn: true, bgmVolume: 0.6, sfxOn: true, sfxVolume: 0.8 });
    const bad = parseSettings({ muted: true, bgmOn: 'yes', bgmVolume: 2, sfxOn: 0, sfxVolume: Number.NaN, scoreSpeed: 4 });
    expect(bad).toMatchObject({ muted: true, bgmOn: true, bgmVolume: 0.6, sfxOn: true, sfxVolume: 0.8, scoreSpeed: 4 });
    expect(parseSettings({ bgmOn: false, bgmVolume: 0, sfxVolume: 1 })).toMatchObject({ bgmOn: false, bgmVolume: 0, sfxVolume: 1 });
  });

  it('patching the mix keeps the other settings and unknown fields', () => {
    const backend = memBackend({ muted: true, autoUpdateCheck: false, locale: 'en', scoreSpeed: 2, reducedMotion: 'on', handSort: 'suit', foo: 42 });
    const next = patchSettings({ bgmOn: false, sfxVolume: 0.3 }, backend);
    expect(next).toMatchObject({ bgmOn: false, sfxVolume: 0.3, muted: true, autoUpdateCheck: false, locale: 'en', scoreSpeed: 2, reducedMotion: 'on', handSort: 'suit' });
    expect(JSON.parse(backend.map.get('starpact:settings:v1')!)).toMatchObject({ foo: 42, bgmOn: false, sfxVolume: 0.3, muted: true });
  });

  it('the engine scales the music and effect buses by the mix and silences a switched-off channel', () => {
    const gains: { gain: { value: number } }[] = [];
    const ctx = {
      currentTime: 0,
      state: 'running',
      destination: {},
      createGain: () => {
        const g = { gain: { value: 0 }, connect: () => undefined, disconnect: () => undefined };
        gains.push(g);
        return g;
      },
      resume: async () => undefined,
    } as unknown as AudioBackend;
    const mix: AudioMix = { bgmOn: true, bgmVolume: 0.5, sfxOn: true, sfxVolume: 0.25 };
    const engine = createEngine(ctx, false, { setInterval: () => 1, clearInterval: () => undefined }, mix);
    const [master, sfx, music] = gains;
    expect(master!.gain.value).toBe(MASTER_GAIN);
    expect(music!.gain.value).toBeCloseTo(0.5 * 0.5);
    expect(sfx!.gain.value).toBeCloseTo(0.25);
    engine.setMix({ bgmOn: false, bgmVolume: 1, sfxOn: false, sfxVolume: 1 });
    expect(music!.gain.value).toBe(0);
    expect(sfx!.gain.value).toBe(0);
    // 总静音仍优先：主增益为 0
    engine.setMix({ bgmOn: true, bgmVolume: 1, sfxOn: true, sfxVolume: 1 });
    engine.setMuted(true);
    expect(master!.gain.value).toBe(0);
    engine.dispose();
  });

  it('without an AudioContext the mix still persists and nothing throws', () => {
    const backend = memBackend({ foo: 1 });
    const audio = createAudio({ backend, contextFactory: () => null });
    audio.unlock();
    expect(audio.available).toBe(false);
    audio.setMix({ bgmVolume: 0.2, sfxOn: false });
    expect(audio.settings).toMatchObject({ bgmVolume: 0.2, sfxOn: false });
    expect(audio.mixSnapshot).toBe(audio.mixSnapshot);
    expect(JSON.parse(backend.map.get('starpact:settings:v1')!)).toMatchObject({ foo: 1, bgmVolume: 0.2, sfxOn: false });
    audio.sfx('select');
    audio.dispose();
  });
});
