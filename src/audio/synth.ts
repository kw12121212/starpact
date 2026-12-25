// 代码内原创合成：全部用振荡器 + 包络 + 滤波器生成，不加载任何音频文件。
// 只依赖 AudioContext 的最小接口（见 AudioBackend），便于用 mock 做单测。

export interface AudioBackend {
  readonly currentTime: number;
  readonly state: 'suspended' | 'running' | 'closed';
  readonly destination: AudioNode;
  createOscillator(): OscillatorNode;
  createGain(): GainNode;
  createBiquadFilter(): BiquadFilterNode;
  resume(): Promise<void>;
}

/** 一个音：振荡器从 freq（可滑到 to）、在 at 秒后开始、持续 dur 秒、峰值 gain */
export interface Tone {
  type?: OscillatorType;
  freq: number;
  /** 结束频率（滑音）；缺省不滑 */
  to?: number;
  at: number;
  dur: number;
  gain: number;
  /** 起音时间，默认 5ms */
  attack?: number;
  /** 低通截止频率；缺省不滤波 */
  filter?: number;
}

const FLOOR = 0.0001;

export function renderTone(ctx: AudioBackend, out: AudioNode, t: Tone): void {
  // 防御：任何非有限值都会让 AudioParam 抛错，直接跳过这个音
  if (![t.freq, t.to ?? 0, t.at, t.dur, t.gain, t.attack ?? 0].every(Number.isFinite)) return;
  const osc = ctx.createOscillator();
  osc.type = t.type ?? 'sine';
  const g = ctx.createGain();
  const start = ctx.currentTime + t.at;
  const attack = t.attack ?? 0.005;
  osc.frequency.setValueAtTime(t.freq, start);
  if (t.to !== undefined) osc.frequency.exponentialRampToValueAtTime(t.to, start + t.dur);
  g.gain.setValueAtTime(FLOOR, start);
  g.gain.exponentialRampToValueAtTime(t.gain, start + attack);
  g.gain.exponentialRampToValueAtTime(FLOOR, start + t.dur);
  let tail: AudioNode = osc;
  if (t.filter !== undefined) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = t.filter;
    osc.connect(f);
    tail = f;
  }
  tail.connect(g);
  g.connect(out);
  osc.start(start);
  osc.stop(start + t.dur + 0.02);
}

export function renderTones(ctx: AudioBackend, out: AudioNode, tones: readonly Tone[]): void {
  for (const t of tones) renderTone(ctx, out, t);
}

/** 一段音效的指纹：振荡器数量、首音频率、总时长——用于校验 13 种音效彼此可区分 */
export function toneSignature(tones: readonly Tone[]): string {
  const first = tones[0];
  const end = tones.reduce((m, t) => Math.max(m, t.at + t.dur), 0);
  return `${tones.length}|${first ? first.freq : 0}|${end.toFixed(2)}`;
}

// —— 音高（Hz）——
const N = {
  C3: 130.81,
  F3: 174.61,
  G3: 196.0,
  E3: 164.81,
  A3: 220.0,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
  B5: 987.77,
  C6: 1046.5,
  D6: 1174.66,
  E6: 1318.51,
  G6: 1567.98,
  A6: 1760.0,
  C7: 2093.0,
  E7: 2637.02,
};

export type SfxName =
  | 'select'
  | 'play'
  | 'discard'
  | 'buy'
  | 'sell'
  | 'reroll'
  | 'use-instrument'
  | 'open-casket'
  | 'pick-option'
  | 'cashout'
  | 'victory'
  | 'defeat'
  | 'invalid';

export const SFX_NAMES: readonly SfxName[] = [
  'select',
  'play',
  'discard',
  'buy',
  'sell',
  'reroll',
  'use-instrument',
  'open-casket',
  'pick-option',
  'cashout',
  'victory',
  'defeat',
  'invalid',
];

/** 13 种音效：各自有独立的音高走向、波形与节奏 */
export const SFX: Record<SfxName, readonly Tone[]> = {
  // 选牌：一声短促上滑
  select: [{ freq: N.B5, to: N.E6, at: 0, dur: 0.08, gain: 0.14 }],
  // 出牌：上行琶音
  play: [
    { type: 'triangle', freq: N.A4, at: 0, dur: 0.12, gain: 0.16 },
    { type: 'triangle', freq: N.C5, at: 0.06, dur: 0.12, gain: 0.16 },
    { type: 'triangle', freq: N.E5, at: 0.12, dur: 0.12, gain: 0.16 },
    { type: 'triangle', freq: N.A5, at: 0.18, dur: 0.2, gain: 0.18 },
  ],
  // 弃牌：低沉下滑的锯齿波
  discard: [{ type: 'sawtooth', freq: 300, to: 150, at: 0, dur: 0.18, gain: 0.12, filter: 900 }],
  // 购买：两声清脆的高音（落袋）
  buy: [
    { freq: N.E6, at: 0, dur: 0.09, gain: 0.2 },
    { freq: N.A6, at: 0.08, dur: 0.16, gain: 0.2 },
  ],
  // 出售：两声下行
  sell: [
    { freq: N.A5, at: 0, dur: 0.1, gain: 0.18 },
    { freq: N.D5, at: 0.09, dur: 0.18, gain: 0.18 },
  ],
  // 重摇：一串快速错落的方波（洗牌）
  reroll: [
    { type: 'square', freq: N.D5, at: 0, dur: 0.04, gain: 0.07, filter: 1800 },
    { type: 'square', freq: N.B5, at: 0.05, dur: 0.04, gain: 0.07, filter: 1800 },
    { type: 'square', freq: N.G5, at: 0.1, dur: 0.04, gain: 0.07, filter: 1800 },
    { type: 'square', freq: N.E5, at: 0.15, dur: 0.04, gain: 0.07, filter: 1800 },
    { type: 'square', freq: N.A5, at: 0.2, dur: 0.06, gain: 0.07, filter: 1800 },
  ],
  // 使用星仪：上扬扫频 + 高音闪光
  'use-instrument': [
    { freq: 600, to: 1800, at: 0, dur: 0.25, gain: 0.12 },
    { freq: N.E7, at: 0.12, dur: 0.25, gain: 0.08 },
  ],
  // 开启星匣：低音掀开 + 铃音
  'open-casket': [
    { type: 'triangle', freq: 110, to: 55, at: 0, dur: 0.3, gain: 0.2 },
    { freq: N.C6, at: 0.18, dur: 0.3, gain: 0.16 },
  ],
  // 选取匣中项：双泛音钟声
  'pick-option': [
    { freq: N.G6, at: 0, dur: 0.35, gain: 0.16, attack: 0.01 },
    { freq: N.G6 * 2, at: 0, dur: 0.25, gain: 0.05 },
  ],
  // 结算：上行三和弦
  cashout: [
    { type: 'triangle', freq: N.C5, at: 0, dur: 0.12, gain: 0.16 },
    { type: 'triangle', freq: N.E5, at: 0.08, dur: 0.12, gain: 0.16 },
    { type: 'triangle', freq: N.G5, at: 0.16, dur: 0.12, gain: 0.16 },
    { type: 'triangle', freq: N.C6, at: 0.24, dur: 0.3, gain: 0.18 },
  ],
  // 胜利：明亮的号角式上行，末音拉长
  victory: [
    { type: 'triangle', freq: N.G5, at: 0, dur: 0.14, gain: 0.18 },
    { type: 'triangle', freq: N.C6, at: 0.12, dur: 0.14, gain: 0.18 },
    { type: 'triangle', freq: N.E6, at: 0.24, dur: 0.14, gain: 0.18 },
    { type: 'triangle', freq: N.G6, at: 0.36, dur: 0.18, gain: 0.2 },
    { type: 'triangle', freq: N.C7, at: 0.5, dur: 0.18, gain: 0.2 },
    { type: 'triangle', freq: N.C7 * 1.5, at: 0.64, dur: 0.7, gain: 0.22 },
  ],
  // 失败：缓慢下行的低音
  defeat: [
    { type: 'sawtooth', freq: N.E4, at: 0, dur: 0.26, gain: 0.12, filter: 1200 },
    { type: 'sawtooth', freq: N.D4, at: 0.24, dur: 0.26, gain: 0.12, filter: 1200 },
    { type: 'sawtooth', freq: N.C4, at: 0.48, dur: 0.26, gain: 0.12, filter: 1200 },
    { type: 'sawtooth', freq: N.B3, at: 0.72, dur: 0.6, gain: 0.12, filter: 1000 },
  ],
  // 无效操作：两声低沉的方波
  invalid: [
    { type: 'square', freq: 160, at: 0, dur: 0.06, gain: 0.12, filter: 400 },
    { type: 'square', freq: 160, at: 0.1, dur: 0.08, gain: 0.12, filter: 400 },
  ],
};

export function renderSfx(ctx: AudioBackend, out: AudioNode, name: SfxName): void {
  renderTones(ctx, out, SFX[name]);
}

// —— 背景音乐：A 小调四和弦循环（Am7 – Fmaj7 – Cmaj7 – G6），4/4，90 BPM ——
const BEAT = 60 / 90;
export const BAR_SECONDS = BEAT * 4;

/** 每小节的和弦音（Hz）：[根音, 声部 1, 声部 2, 声部 3] */
const CHORDS: readonly (readonly [number, number, number, number])[] = [
  // Am7：根音 A3，声部 C4 E4 G4
  [N.A3, N.C4, N.E4, N.G4],
  // Fmaj7：根音 F3，声部 A3 C4 E4
  [N.F3, N.A3, N.C4, N.E4],
  // Cmaj7：根音 C3，声部 E3 G3 B3
  [N.C3, N.E3, N.G3, N.B3],
  // G6：根音 G3，声部 B3 D4 E4
  [N.G3, N.B3, N.D4, N.E4],
];

/** 背景音乐一小节：低音在 1、3 拍，三个声部的长音铺底，八分音符琶音走和弦音 */
export function musicBar(barIndex: number, startAt: number): Tone[] {
  const chord = CHORDS[barIndex % CHORDS.length]!;
  const tones: Tone[] = [];
  // 铺底：三角波，慢起音，整小节
  for (const f of chord.slice(1)) {
    tones.push({ type: 'triangle', freq: f, at: startAt, dur: BAR_SECONDS, gain: 0.045, attack: 0.4, filter: 1400 });
  }
  // 低音：正弦，根音低八度，第 1、3 拍
  const root = chord[0] / 2;
  tones.push({ freq: root, at: startAt, dur: BEAT * 1.6, gain: 0.14 });
  tones.push({ freq: root, at: startAt + BEAT * 2, dur: BEAT * 1.6, gain: 0.14 });
  // 琶音：正弦，八个八分音符，顺序随小节交替上下行，取和弦音与高八度
  const arpNotes = [...chord.slice(1), chord[1]! * 2];
  const ascending = barIndex % 2 === 0;
  for (let i = 0; i < 8; i++) {
    const step = i % arpNotes.length;
    const idx = ascending ? step : arpNotes.length - 1 - step;
    tones.push({ freq: arpNotes[idx]!, at: startAt + i * (BEAT / 2), dur: 0.22, gain: 0.035 });
  }
  return tones;
}

export const CHORD_COUNT = CHORDS.length;
