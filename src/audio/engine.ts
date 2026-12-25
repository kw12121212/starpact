// 音频引擎：主增益 + 音效总线 + 音乐总线；BGM 用前瞻调度循环播放。
import { BAR_SECONDS, musicBar, renderSfx, renderTones, type AudioBackend, type SfxName } from './synth';

export const MASTER_GAIN = 0.6;
const MUSIC_GAIN = 0.5;
/** 调度间隔与前瞻时长（秒） */
const TICK_MS = 100;
const LOOKAHEAD_SECONDS = 0.4;

export interface TimerHost {
  setInterval(fn: () => void, ms: number): unknown;
  clearInterval(id: unknown): void;
}

export interface AudioEngine {
  /** 是否有可用的 AudioContext */
  readonly available: boolean;
  readonly muted: boolean;
  /** 立即静音/恢复：主增益置 0 或恢复，静音期间不调度音乐 */
  setMuted(muted: boolean): void;
  play(name: SfxName): void;
  /** 开始循环播放 BGM（应在首次用户手势后调用）；重复调用无副作用 */
  startMusic(): void;
  stopMusic(): void;
  dispose(): void;
}

export function createEngine(ctx: AudioBackend | null, muted: boolean, timers: TimerHost = globalThis as TimerHost): AudioEngine {
  let mutedState = muted;
  let musicWanted = false;
  let timer: unknown = null;
  let nextBarAt: number | null = null;
  let barIndex = 0;
  let disposed = false;

  let master: GainNode | null = null;
  let sfxBus: AudioNode | null = null;
  let musicBus: GainNode | null = null;
  if (ctx) {
    master = ctx.createGain();
    master.gain.value = mutedState ? 0 : MASTER_GAIN;
    master.connect(ctx.destination);
    sfxBus = ctx.createGain();
    sfxBus.connect(master);
    musicBus = ctx.createGain();
    musicBus.gain.value = MUSIC_GAIN;
    musicBus.connect(master);
  }

  /** 把未来一小段时间内的音符排进 AudioContext 的时间线 */
  function schedule(): void {
    if (!ctx || !musicBus) return;
    // 首次从当前时间稍后开始；落后超过一整小节（如标签页被节流）才重排，避免堆积过期音符
    if (nextBarAt === null || nextBarAt < ctx.currentTime - BAR_SECONDS) nextBarAt = ctx.currentTime + 0.05;
    while (nextBarAt < ctx.currentTime + LOOKAHEAD_SECONDS) {
      renderTones(ctx, musicBus, musicBar(barIndex, nextBarAt - ctx.currentTime));
      barIndex += 1;
      nextBarAt += BAR_SECONDS;
    }
  }

  function updateMusic(): void {
    if (disposed || !ctx) return;
    if (musicWanted && !mutedState) {
      if (timer === null) {
        timer = timers.setInterval(schedule, TICK_MS);
        schedule();
      }
    } else if (timer !== null) {
      timers.clearInterval(timer);
      timer = null;
    }
  }

  return {
    get available() {
      return ctx !== null;
    },
    get muted() {
      return mutedState;
    },
    setMuted(m) {
      mutedState = m;
      if (master) master.gain.value = m ? 0 : MASTER_GAIN;
      updateMusic();
    },
    play(name) {
      if (!ctx || !sfxBus || mutedState) return;
      renderSfx(ctx, sfxBus, name);
    },
    startMusic() {
      musicWanted = true;
      updateMusic();
    },
    stopMusic() {
      musicWanted = false;
      updateMusic();
    },
    dispose() {
      disposed = true;
      musicWanted = false;
      if (timer !== null) {
        timers.clearInterval(timer);
        timer = null;
      }
      if (master) master.disconnect();
    },
  };
}
