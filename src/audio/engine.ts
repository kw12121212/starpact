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

/** 音乐 / 音效分项：开关 + 音量（0–1）；总静音仍在主增益上优先 */
export interface AudioMix {
  bgmOn: boolean;
  bgmVolume: number;
  sfxOn: boolean;
  sfxVolume: number;
}

export interface AudioEngine {
  /** 是否有可用的 AudioContext */
  readonly available: boolean;
  readonly muted: boolean;
  /** 立即静音/恢复：主增益置 0 或恢复，静音期间不调度音乐 */
  setMuted(muted: boolean): void;
  /** 页面不可见（Android Home / 切后台、标签页隐藏）：立即停调度并把主增益归零，期间忽略音效；
   *  回到前台按 muted / 混音设置恢复。不改任何设置或存档 */
  readonly backgrounded: boolean;
  setBackgrounded(hidden: boolean): void;
  /** 分别调整背景音乐与音效：在下一次播放时生效（音乐总线增益即时更新） */
  setMix(mix: AudioMix): void;
  play(name: SfxName): void;
  /** 开始循环播放 BGM（应在首次用户手势后调用）；重复调用无副作用 */
  startMusic(): void;
  stopMusic(): void;
  dispose(): void;
}

export function createEngine(ctx: AudioBackend | null, muted: boolean, timers: TimerHost = globalThis as TimerHost, initialMix: AudioMix = { bgmOn: true, bgmVolume: 1, sfxOn: true, sfxVolume: 1 }): AudioEngine {
  let mutedState = muted;
  let mixState = initialMix;
  let musicWanted = false;
  let backgrounded = false;
  let timer: unknown = null;
  let nextBarAt: number | null = null;
  let barIndex = 0;
  let disposed = false;

  let master: GainNode | null = null;
  let sfxBus: GainNode | null = null;
  let musicBus: GainNode | null = null;
  if (ctx) {
    master = ctx.createGain();
    master.gain.value = mutedState ? 0 : MASTER_GAIN;
    master.connect(ctx.destination);
    sfxBus = ctx.createGain();
    sfxBus.connect(master);
    musicBus = ctx.createGain();
    musicBus.connect(master);
    applyMix();
  }

  /** 总线增益：关掉的通道为 0；音量按比例缩放（音乐另乘固定音乐增益） */
  function applyMix(): void {
    if (musicBus) musicBus.gain.value = mixState.bgmOn ? MUSIC_GAIN * mixState.bgmVolume : 0;
    if (sfxBus) (sfxBus as GainNode).gain.value = mixState.sfxOn ? mixState.sfxVolume : 0;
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
    if (musicWanted && !mutedState && !backgrounded && mixState.bgmOn) {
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
    get backgrounded() {
      return backgrounded;
    },
    setMuted(m) {
      mutedState = m;
      if (master) master.gain.value = m || backgrounded ? 0 : MASTER_GAIN;
      updateMusic();
    },
    setBackgrounded(hidden) {
      if (disposed || backgrounded === hidden) return;
      backgrounded = hidden;
      if (hidden) {
        // 后台：停掉调度器、丢掉时间线基准（回来时重新起拍），主增益立即归零——已排进前瞻窗口的音符也一并静掉
        if (timer !== null) {
          timers.clearInterval(timer);
          timer = null;
        }
        nextBarAt = null;
        if (master) master.gain.value = 0;
      } else {
        if (master) master.gain.value = mutedState ? 0 : MASTER_GAIN;
        updateMusic();
      }
    },
    setMix(mix) {
      mixState = mix;
      applyMix();
      updateMusic();
    },
    play(name) {
      if (!ctx || !sfxBus || mutedState || backgrounded || !mixState.sfxOn) return;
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
