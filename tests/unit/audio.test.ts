// 音频：用 mock AudioContext 验证音效触发、静音、BGM 调度、无 AudioContext 降级与设置读写。
import { describe, expect, it } from 'vitest';
import { createEngine, MASTER_GAIN, type TimerHost } from '../../src/audio/engine';
import { createAudio, type ContextFactory } from '../../src/audio/index';
import { SETTINGS_KEY, loadSettings, patchSettings, type SettingsBackend } from '../../src/audio/settings';
import { BAR_SECONDS, CHORD_COUNT, SFX, SFX_NAMES, musicBar, renderTones, toneSignature, type AudioBackend, type SfxName } from '../../src/audio/synth';
import { createStorage, type StorageLike } from '../../src/platform/storage';
import { startRound } from './runHelpers';

// —— 最小 mock：只记录调用，不发声 ——
class MockParam {
  value = 1;
  sets: number[] = [];
  setValueAtTime(v: number): void {
    this.sets.push(v);
    this.value = v;
  }
  exponentialRampToValueAtTime(v: number): void {
    this.value = v;
  }
}
class MockNode {
  connected: AudioNode[] = [];
  connect(target: AudioNode): void {
    this.connected.push(target);
  }
  disconnect(): void {
    this.connected = [];
  }
}
class MockOscillator extends MockNode {
  type = 'sine';
  frequency = new MockParam();
  starts: number[] = [];
  stops: number[] = [];
  start(t: number): void {
    this.starts.push(t);
  }
  stop(t: number): void {
    this.stops.push(t);
  }
}
class MockGain extends MockNode {
  gain = new MockParam();
}
class MockFilter extends MockNode {
  frequency = new MockParam();
}

class MockContext implements AudioBackend {
  currentTime = 0;
  state: 'suspended' | 'running' | 'closed' = 'running';
  destination = new MockNode() as unknown as AudioNode;
  oscillators: MockOscillator[] = [];
  gains: MockGain[] = [];
  filters: MockFilter[] = [];
  resumeCalls = 0;

  createOscillator(): OscillatorNode {
    const o = new MockOscillator();
    this.oscillators.push(o);
    return o as unknown as OscillatorNode;
  }
  createGain(): GainNode {
    const g = new MockGain();
    this.gains.push(g);
    return g as unknown as GainNode;
  }
  createBiquadFilter(): BiquadFilterNode {
    const f = new MockFilter();
    this.filters.push(f);
    return f as unknown as BiquadFilterNode;
  }
  resume(): Promise<void> {
    this.resumeCalls += 1;
    this.state = 'running';
    return Promise.resolve();
  }
}

function mockTimers() {
  const timers: TimerHost & { live: Array<{ fn: () => void; ms: number }>; fire(): void; count(): number } = {
    live: [] as Array<{ fn: () => void; ms: number }>,
    setInterval(fn, ms) {
      this.live.push({ fn, ms });
      return this.live.length;
    },
    clearInterval(id) {
      this.live = this.live.filter((_, i) => i + 1 !== id);
    },
    fire() {
      for (const t of [...this.live]) t.fn();
    },
    count() {
      return this.live.length;
    },
  };
  return timers;
}

function memory(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

/** 新建引擎 + 音乐不启动，返回音效总线创建的振荡器数 */
function sfxOscillators(name: SfxName): MockContext {
  const ctx = new MockContext();
  const engine = createEngine(ctx, false);
  const before = ctx.oscillators.length;
  engine.play(name);
  expect(ctx.oscillators.length - before).toBe(SFX[name].length);
  return ctx;
}

// [req:player-experience#v05-ux-polish-audio-controls]
describe('设置 starpact:settings:v1', () => {
  it('默认声音开启；读取已保存的静音；损坏或非法时回退为开启且不抛错', () => {
    expect(loadSettings(null).muted).toBe(false);
    const mem = memory();
    expect(loadSettings(mem).muted).toBe(false);
    mem.map.set(SETTINGS_KEY, JSON.stringify({ muted: true }));
    expect(loadSettings(mem).muted).toBe(true);
    for (const bad of ['{broken', 'null', '[]', '{"muted":"yes"}', '42']) {
      mem.map.set(SETTINGS_KEY, bad);
      expect(loadSettings(mem).muted).toBe(false);
    }
  });

  it('保存写入独立键；没有存储或写入抛错也不阻断', () => {
    const mem = memory();
    patchSettings({ muted: true }, mem);
    expect(JSON.parse(mem.map.get(SETTINGS_KEY)!)).toEqual({ muted: true });
    expect(() => patchSettings({ muted: true }, null)).not.toThrow();
    const throwing: SettingsBackend = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(() => patchSettings({ muted: true }, throwing)).not.toThrow();
  });

  it('清空对局存档不动设置；切静音不动存档', () => {
    const mem = memory();
    const storage = createStorage(mem);
    storage.save(startRound('SETTINGS'));
    patchSettings({ muted: true }, mem);
    storage.clear();
    expect(mem.map.get(SETTINGS_KEY)).toBe(JSON.stringify({ muted: true }));
    const keysBefore = [...mem.map.keys()];
    createAudio({ backend: mem }).toggleMute();
    expect([...mem.map.keys()]).toEqual(keysBefore);
    expect(loadSettings(mem).muted).toBe(false);
  });
});

describe('音效', () => {
  it('13 种音效齐全且彼此可区分（音符数、首音频率、总时长）', () => {
    expect([...SFX_NAMES].sort()).toEqual(Object.keys(SFX).sort());
    expect(SFX_NAMES).toHaveLength(13);
    const signatures = SFX_NAMES.map((n) => toneSignature(SFX[n]));
    expect(new Set(signatures).size).toBe(13);
    for (const tones of Object.values(SFX)) {
      expect(tones.length).toBeGreaterThan(0);
      for (const t of tones) {
        expect(t.gain).toBeGreaterThan(0);
        expect(t.gain).toBeLessThanOrEqual(0.25);
        expect(t.dur).toBeGreaterThan(0);
        expect(t.at).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('每个事件渲染对应数量的音符，音符从当前时间起播放并接到音频输出', () => {
    const seen = new Map<string, MockContext>();
    for (const name of SFX_NAMES) {
      const ctx = sfxOscillators(name);
      seen.set(name, ctx);
      const nodes = ctx.oscillators;
      for (const [i, osc] of nodes.entries()) {
        const tone = SFX[name][i]!;
        expect(osc.starts[0]).toBeGreaterThanOrEqual(ctx.currentTime + tone.at - 1e-9);
        expect(osc.stops[0]).toBeGreaterThan(osc.starts[0]!);
        expect(osc.frequency.value).toBeGreaterThan(0);
        // 链路终点是 destination
        let node: MockNode = osc;
        let guard = 0;
        while (node.connected.length > 0 && guard < 5) {
          node = node.connected[0] as unknown as MockNode;
          guard += 1;
        }
        expect(node).toBe(ctx.destination as unknown as MockNode);
      }
    }
    // 不同事件的首音频率不同，听感可区分
    const firstFreqs = SFX_NAMES.map((n) => seen.get(n)!.oscillators[0]!.frequency.sets[0]!);
    expect(new Set(firstFreqs).size).toBe(SFX_NAMES.length);
  });

  it('静音时不输出任何声音；恢复后立即可用；主增益同步', () => {
    const ctx = new MockContext();
    const engine = createEngine(ctx, false);
    const master = ctx.gains[0]!;
    expect(master.gain.value).toBe(MASTER_GAIN);
    engine.setMuted(true);
    expect(engine.muted).toBe(true);
    expect(master.gain.value).toBe(0);
    const before = ctx.oscillators.length;
    engine.play('buy');
    expect(ctx.oscillators.length).toBe(before);
    engine.setMuted(false);
    expect(master.gain.value).toBe(MASTER_GAIN);
    engine.play('buy');
    expect(ctx.oscillators.length).toBe(before + SFX.buy.length);
  });

  it('初始为静音时主增益为 0', () => {
    const ctx = new MockContext();
    createEngine(ctx, true);
    expect(ctx.gains[0]!.gain.value).toBe(0);
  });
});

describe('背景音乐', () => {
  it('四小节和弦循环；每小节含铺底、低音与八个琶音，音符落在小节内', () => {
    for (let bar = 0; bar < CHORD_COUNT * 2; bar++) {
      const tones = musicBar(bar, 0);
      // 3 个铺底 + 2 个低音 + 8 个琶音
      expect(tones).toHaveLength(13);
      expect(tones.every((t) => t.at >= 0 && t.at + t.dur <= BAR_SECONDS + 1e-9)).toBe(true);
    }
    // 每个音的频率都是正的有限值（上行/下行小节都检查）
    for (let bar = 0; bar < 4; bar++) {
      for (const t of musicBar(bar, 0.3)) expect(Number.isFinite(t.freq) && t.freq > 0 && Number.isFinite(t.at)).toBe(true);
    }
    // 奇偶小节琶音方向不同：上行第一个琶音是最低和弦音且递增；下行从最高音开始且递减
    expect(musicBar(0, 0)[5]!.freq).toBe(261.63);
    expect(musicBar(0, 0)[6]!.freq).toBeGreaterThan(musicBar(0, 0)[5]!.freq);
    expect(musicBar(1, 0)[5]!.freq).toBe(440);
    expect(musicBar(1, 0)[6]!.freq).toBeLessThan(musicBar(1, 0)[5]!.freq);
    // 非有限值的音被跳过而不是抛错
    const ctx = new MockContext();
    renderTones(ctx, ctx.destination, [{ freq: Number.NaN, at: 0, dur: 0.1, gain: 0.1 }]);
    expect(ctx.oscillators).toHaveLength(0);
    // 和弦循环：第 5 小节回到第 1 小节
    expect(musicBar(CHORD_COUNT, 0)).toEqual(musicBar(0, 0));
  });

  it('首次手势后开始循环：立即排入第一小节，之后按时间线连续排入后续小节', () => {
    const ctx = new MockContext();
    const timers = mockTimers();
    const engine = createEngine(ctx, false, timers);
    expect(timers.count()).toBe(0);
    expect(ctx.oscillators.length).toBe(0);
    engine.startMusic();
    expect(timers.count()).toBe(1);
    const firstBar = musicBar(0, 0.05);
    const firstStarts = ctx.oscillators.map((o) => o.starts[0]);
    expect(firstStarts).toEqual(firstBar.map((t) => t.at));
    // 时间前进一小节多，触发一次调度：排入第二小节，且起始时间紧接第一小节
    ctx.currentTime = BAR_SECONDS + 0.1;
    const count = ctx.oscillators.length;
    timers.fire();
    expect(ctx.oscillators.length).toBeGreaterThan(count);
    const added = ctx.oscillators.slice(count).map((o) => o.starts[0]!);
    expect(Math.min(...added)).toBeCloseTo(BAR_SECONDS + 0.05, 5);
    expect(added).toHaveLength(musicBar(1, 0).length);
    // 重复 startMusic 不再开第二个定时器
    engine.startMusic();
    expect(timers.count()).toBe(1);
  });

  it('静音时暂停调度，恢复后继续；stop/dispose 清掉定时器', () => {
    const ctx = new MockContext();
    const timers = mockTimers();
    const engine = createEngine(ctx, false, timers);
    engine.startMusic();
    expect(timers.count()).toBe(1);
    engine.setMuted(true);
    expect(timers.count()).toBe(0);
    const count = ctx.oscillators.length;
    ctx.currentTime += BAR_SECONDS;
    timers.fire();
    expect(ctx.oscillators.length).toBe(count);
    engine.setMuted(false);
    expect(timers.count()).toBe(1);
    engine.stopMusic();
    expect(timers.count()).toBe(0);
    engine.startMusic();
    expect(timers.count()).toBe(1);
    engine.dispose();
    expect(timers.count()).toBe(0);
    expect(ctx.gains[0]!.connected).toHaveLength(0);
  });
});

describe('降级与接线', () => {
  it('没有 AudioContext：所有调用都是空操作，不抛错；静音仍可切换并持久化', () => {
    const engine = createEngine(null, false);
    expect(engine.available).toBe(false);
    expect(() => {
      engine.play('select');
      engine.startMusic();
      engine.setMuted(true);
      engine.dispose();
    }).not.toThrow();
    expect(engine.muted).toBe(true);

    const mem = memory();
    for (const factory of [() => null, throwingFactory]) {
      const audio = createAudio({ backend: mem, contextFactory: factory, timers: mockTimers() });
      expect(audio.available).toBe(false);
      expect(() => {
        audio.unlock();
        audio.sfx('play');
        audio.unlock();
      }).not.toThrow();
      expect(audio.available).toBe(false);
      expect(audio.toggleMute()).toBe(true);
      expect(audio.muted).toBe(true);
      expect(loadSettings(mem).muted).toBe(true);
      expect(audio.toggleMute()).toBe(false);
    }
  });

  it('首次手势才创建 AudioContext：解锁时恢复挂起状态并开始 BGM，之后事件触发音效', () => {
    const ctx = new MockContext();
    ctx.state = 'suspended';
    let created = 0;
    const factory: ContextFactory = () => {
      created += 1;
      return ctx;
    };
    const timers = mockTimers();
    const audio = createAudio({ backend: memory(), contextFactory: factory, timers });
    expect(created).toBe(0);
    audio.sfx('select');
    expect(ctx.oscillators.length).toBe(0);
    audio.unlock();
    expect(created).toBe(1);
    expect(ctx.resumeCalls).toBe(1);
    expect(ctx.state).toBe('running');
    expect(timers.count()).toBe(1);
    const musicNodes = ctx.oscillators.length;
    expect(musicNodes).toBeGreaterThan(0);
    audio.sfx('select');
    expect(ctx.oscillators.length).toBe(musicNodes + SFX.select.length);
    audio.unlock();
    expect(created).toBe(1);
    expect(ctx.resumeCalls).toBe(1);
  });

  it('启动时读取已保存的静音：解锁后主增益为 0 且不调度音乐；切换后写入设置', () => {
    const mem = memory();
    mem.map.set(SETTINGS_KEY, JSON.stringify({ muted: true }));
    const ctx = new MockContext();
    const timers = mockTimers();
    const audio = createAudio({ backend: mem, contextFactory: () => ctx, timers });
    expect(audio.muted).toBe(true);
    audio.unlock();
    expect(ctx.gains[0]!.gain.value).toBe(0);
    expect(timers.count()).toBe(0);
    audio.sfx('buy');
    expect(ctx.oscillators.length).toBe(0);
    expect(audio.toggleMute()).toBe(false);
    expect(mem.map.get(SETTINGS_KEY)).toBe(JSON.stringify({ muted: false }));
    expect(ctx.gains[0]!.gain.value).toBe(MASTER_GAIN);
    expect(timers.count()).toBe(1);
  });

  it('默认环境没有 AudioContext 时 unlock 静默降级', () => {
    const audio = createAudio({ backend: null, timers: mockTimers() });
    expect(() => audio.unlock()).not.toThrow();
    expect(audio.available).toBe(false);
  });
});

function throwingFactory(): AudioBackend {
  throw new Error('not allowed');
}
