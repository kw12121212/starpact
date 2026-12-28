// 后台静音（老板 2026-12-28 追加要求②）：页面不可见（Android Home / 切后台、浏览器标签页隐藏）时音频必须立刻停，
// 回到前台按当前设置恢复。引擎只改输出与调度，不改任何设置 / 存档。
import { describe, expect, it } from 'vitest';
import { createAudio } from '../../src/audio';
import { createEngine, MASTER_GAIN, type TimerHost } from '../../src/audio/engine';
import type { AudioBackend } from '../../src/audio/synth';

type FakeParam = { value: number; setValueAtTime: () => void; linearRampToValueAtTime: () => void; exponentialRampToValueAtTime: () => void };
type FakeGain = { gain: FakeParam; connect: () => undefined; disconnect: () => undefined };
const param = (): FakeParam => ({ value: 0, setValueAtTime: () => undefined, linearRampToValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined });

function fakeCtx() {
  const gains: FakeGain[] = [];
  let oscillators = 0;
  const timers: TimerHost & { active: number; started: number } = {
    active: 0,
    started: 0,
    setInterval: () => {
      timers.active += 1;
      timers.started += 1;
      return timers.started;
    },
    clearInterval: (id: unknown) => {
      if (id) timers.active -= 1;
    },
  };
  const ctx = {
    currentTime: 0,
    state: 'running',
    destination: {},
    createGain: () => {
      const g: FakeGain = { gain: param(), connect: () => undefined, disconnect: () => undefined };
      gains.push(g);
      return g;
    },
    createOscillator: () => {
      oscillators += 1;
      return { type: 'sine', frequency: param(), connect: () => undefined, start: () => undefined, stop: () => undefined, onended: null, addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => false } as unknown as OscillatorNode;
    },
    createBiquadFilter: () => ({ type: 'lowpass', frequency: param(), Q: param(), gain: param(), connect: () => undefined, disconnect: () => undefined }) as unknown as BiquadFilterNode,
    resume: async () => undefined,
  } as unknown as AudioBackend;
  return { ctx, gains, timers, oscillators: () => oscillators };
}

describe('engine: backgrounded audio', () => {
  function setup(muted = false, bgmOn = true) {
    const f = fakeCtx();
    const engine = createEngine(f.ctx, muted, f.timers, { bgmOn, bgmVolume: 0.6, sfxOn: true, sfxVolume: 0.8 });
    const master = f.gains[0]!;
    return { ...f, engine, master };
  }

  it('going to the background stops the scheduler, silences the master at once and drops sound effects', () => {
    const { engine, master, timers, oscillators } = setup();
    engine.startMusic();
    expect(timers.active).toBe(1);
    expect(master.gain.value).toBe(MASTER_GAIN);
    const played = oscillators();
    engine.play('select');
    expect(oscillators(), '前台音效正常播放').toBeGreaterThan(played);

    engine.setBackgrounded(true);
    expect(master.gain.value, '主增益立即归零').toBe(0);
    expect(timers.active, 'BGM 调度器已停').toBe(0);
    const duringHidden = oscillators();
    engine.play('select');
    expect(oscillators(), '后台期间忽略音效、不排新音符').toBe(duringHidden);
    expect(engine.backgrounded).toBe(true);
  });

  it('coming back restores the master per muted and restarts the BGM loop only if music is on', () => {
    const { engine, master, timers } = setup();
    engine.startMusic();
    engine.setBackgrounded(true);
    engine.setBackgrounded(false);
    expect(master.gain.value).toBe(MASTER_GAIN);
    expect(timers.active, 'BGM 循环恢复').toBe(1);

    const muted = setup(true);
    muted.engine.startMusic();
    muted.engine.setBackgrounded(true);
    muted.engine.setBackgrounded(false);
    expect(muted.master.gain.value, '原总静音：回前台仍全静默').toBe(0);
    expect(muted.timers.active).toBe(0);

    const noMusic = setup(false, false);
    noMusic.engine.startMusic();
    noMusic.engine.setBackgrounded(true);
    noMusic.engine.setBackgrounded(false);
    expect(noMusic.master.gain.value).toBe(MASTER_GAIN);
    expect(noMusic.timers.active, 'BGM 关闭：回前台也不响').toBe(0);
  });

  it('settings changed while hidden take effect but keep the output silent until the foreground returns', () => {
    const { engine, master, timers } = setup(true);
    engine.startMusic();
    engine.setBackgrounded(true);
    engine.setMuted(false);
    engine.setMix({ bgmOn: true, bgmVolume: 1, sfxOn: true, sfxVolume: 1 });
    expect(master.gain.value, '后台中解除静音也不出声').toBe(0);
    expect(timers.active, '后台中不启动调度').toBe(0);
    engine.setBackgrounded(false);
    expect(master.gain.value).toBe(MASTER_GAIN);
    expect(timers.active).toBe(1);
  });

  it('repeated calls and dispose are harmless', () => {
    const { engine, master } = setup();
    engine.setBackgrounded(true);
    engine.setBackgrounded(true);
    expect(master.gain.value).toBe(0);
    engine.dispose();
    engine.setBackgrounded(false);
    expect(master.gain.value, '已销毁的引擎不再恢复输出').toBe(0);
  });
});

describe('controller: backgrounded audio', () => {
  it('forwards visibility to the engine, applies it when unlocked later, and never throws without an AudioContext', () => {
    const mem = new Map<string, string>();
    const settings = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    const f = fakeCtx();
    const audio = createAudio({ backend: settings, contextFactory: () => f.ctx, timers: f.timers });
    expect(() => audio.setBackgrounded(true), '未解锁时调用不抛错').not.toThrow();
    audio.unlock();
    const master = f.gains[0]!;
    expect(master.gain.value, '解锁时仍处于后台：主增益为 0').toBe(0);
    audio.setBackgrounded(false);
    expect(master.gain.value).toBe(MASTER_GAIN);
    expect(f.timers.active, '回前台后 BGM 循环运行').toBe(1);
    audio.setBackgrounded(true);
    expect(f.timers.active).toBe(0);
    audio.dispose();

    const none = createAudio({ backend: settings, contextFactory: () => null });
    expect(() => {
      none.unlock();
      none.setBackgrounded(true);
      none.setBackgrounded(false);
    }, '没有 AudioContext 时静默降级').not.toThrow();
    expect(mem.has('starpact:settings:v1'), '后台状态不写入设置').toBe(false);
  });
});
