// 契符与星蚀的原创图形：全部由基础几何图形组合而成，无外部素材。
import type { ReactElement } from 'react';

type Pt = [number, number];

function polar(cx: number, cy: number, r: number, deg: number): Pt {
  const a = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}

function points(list: Pt[]): string {
  return list.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
}

function Star({ n = 5, r1 = 9, r2 = 4, cx = 12, cy = 12, rot = 0, fill = 'currentColor' }: Partial<{ n: number; r1: number; r2: number; cx: number; cy: number; rot: number; fill: string }> = {}) {
  const pts: Pt[] = [];
  for (let i = 0; i < n * 2; i++) pts.push(polar(cx, cy, i % 2 === 0 ? r1 : r2, rot + (180 / n) * i));
  return <polygon points={points(pts)} fill={fill} />;
}

function Poly({ n, r, cx = 12, cy = 12, rot = 0, fill = 'none', stroke = 'currentColor', width = 1.6 }: { n: number; r: number; cx?: number; cy?: number; rot?: number; fill?: string; stroke?: string; width?: number }) {
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) pts.push(polar(cx, cy, r, rot + (360 / n) * i));
  return <polygon points={points(pts)} fill={fill} stroke={stroke} strokeWidth={width} strokeLinejoin="round" />;
}

function Ring({ r = 7, cx = 12, cy = 12, width = 1.8 }: { r?: number; cx?: number; cy?: number; width?: number }) {
  return <circle cx={cx} cy={cy} r={r} fill="none" stroke="currentColor" strokeWidth={width} />;
}

function Dot({ cx, cy, r = 1.6, fill = 'currentColor' }: { cx: number; cy: number; r?: number; fill?: string }) {
  return <circle cx={cx} cy={cy} r={r} fill={fill} />;
}

function orbit(n: number, r: number, dotR = 1.4): ReactElement[] {
  return Array.from({ length: n }, (_, i) => {
    const [x, y] = polar(12, 12, r, (360 / n) * i);
    return <Dot key={i} cx={x} cy={y} r={dotR} />;
  });
}

function Wave({ y = 12, amp = 2.5, width = 16 }: { y?: number; amp?: number; width?: number }) {
  const x0 = 12 - width / 2;
  const x1 = 12 + width / 2;
  return (
    <path
      d={`M${x0} ${y} C ${x0 + width / 6} ${y - amp * 2}, ${x0 + width / 3} ${y - amp * 2}, ${x0 + width / 2} ${y} S ${x1 - width / 6} ${y + amp * 2}, ${x1} ${y}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
    />
  );
}

function Bars({ n = 4, heights = [6, 10, 7, 12] }: { n?: number; heights?: number[] }) {
  const w = 2.2;
  const gap = 1.4;
  const total = n * w + (n - 1) * gap;
  const x0 = 12 - total / 2;
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const h = heights[i % heights.length] as number;
        return <rect key={i} x={x0 + i * (w + gap)} y={19 - h} width={w} height={h} rx={0.6} fill="currentColor" />;
      })}
    </>
  );
}

function Arc({ r = 9, start = 200, end = 340, width = 2 }: { r?: number; start?: number; end?: number; width?: number }) {
  const [x0, y0] = polar(12, 12, r, start);
  const [x1, y1] = polar(12, 12, r, end);
  return (
    <path
      d={`M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={width}
      strokeLinecap="round"
    />
  );
}

const GLYPHS: Record<string, () => ReactElement> = {
  // —— 契符 ——
  dust: () => (
    <>
      {orbit(7, 7, 1.1)}
      <Dot cx={12} cy={12} r={2.4} />
    </>
  ),
  gravel: () => (
    <>
      <Poly n={6} r={4.5} cx={9} cy={14} rot={15} fill="currentColor" stroke="none" />
      <Poly n={5} r={3.2} cx={16} cy={9} rot={-10} fill="currentColor" stroke="none" />
      <Poly n={4} r={2.2} cx={17.5} cy={16} fill="currentColor" stroke="none" />
    </>
  ),
  twin: () => (
    <>
      <Star n={5} r1={5.5} r2={2.3} cx={8.5} cy={9} />
      <Star n={5} r1={5.5} r2={2.3} cx={15.5} cy={15} />
    </>
  ),
  triad: () => (
    <>
      <Star n={6} r1={4.2} r2={1.8} cx={12} cy={7} />
      <Star n={6} r1={4.2} r2={1.8} cx={7} cy={15.5} />
      <Star n={6} r1={4.2} r2={1.8} cx={17} cy={15.5} />
    </>
  ),
  prism: () => (
    <>
      <Poly n={3} r={8.5} rot={0} />
      <Wave y={18} amp={2} width={18} />
    </>
  ),
  afterglow: () => (
    <>
      <Arc r={8} start={10} end={170} width={2.2} />
      <Dot cx={12} cy={14} r={3.2} />
    </>
  ),
  stack: () => (
    <>
      <rect x={5} y={15} width={14} height={2.4} rx={0.8} fill="currentColor" />
      <rect x={6.5} y={11.5} width={11} height={2.4} rx={0.8} fill="currentColor" />
      <rect x={8} y={8} width={8} height={2.4} rx={0.8} fill="currentColor" />
      <Star n={4} r1={3} r2={1} cx={12} cy={4.5} />
    </>
  ),
  spatter: () => (
    <>
      <Dot cx={12} cy={12} r={3.4} />
      <Dot cx={6} cy={7} r={1.6} />
      <Dot cx={18.5} cy={8} r={1.3} />
      <Dot cx={18} cy={17} r={1.8} />
      <Dot cx={6.5} cy={17.5} r={1.1} />
    </>
  ),
  heart: () => (
    <>
      <path d="M12 20C6.4 15.4 4 12.6 4 9.6 4 7.2 5.8 5.4 8.1 5.4c1.6 0 3 .9 3.9 2.1.9-1.2 2.3-2.1 3.9-2.1 2.3 0 4.1 1.8 4.1 4.2 0 3-2.4 5.8-8 10.4Z" fill="none" stroke="currentColor" strokeWidth={1.8} />
      <Dot cx={12} cy={11} r={2} />
    </>
  ),
  blade: () => (
    <>
      <path d="M5 19 L17 4 L19.5 6.5 L8 20Z" fill="currentColor" />
      <path d="M4 16.5 L7.5 20" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />
    </>
  ),
  diamond: () => (
    <>
      <Poly n={4} r={8} rot={0} />
      <Poly n={4} r={3.5} rot={0} fill="currentColor" stroke="none" />
    </>
  ),
  club: () => (
    <>
      <Dot cx={12} cy={7} r={3.4} />
      <Dot cx={7.5} cy={13} r={3.4} />
      <Dot cx={16.5} cy={13} r={3.4} />
      <rect x={11} y={13} width={2} height={7} rx={0.6} fill="currentColor" />
    </>
  ),
  even: () => (
    <>
      <Bars n={4} heights={[8, 12, 8, 12]} />
    </>
  ),
  odd: () => (
    <>
      <Bars n={5} heights={[7, 11, 5, 13, 9]} />
    </>
  ),
  mask: () => (
    <>
      <path d="M4 7c2.5-1.5 5-2 8-2s5.5.5 8 2c0 6-3 11-8 12-5-1-8-6-8-12Z" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" />
      <path d="M7.5 11c1-1 2.5-1 3.5 0M13 11c1-1 2.5-1 3.5 0" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" fill="none" />
    </>
  ),
  grin: () => (
    <>
      <Ring r={8} />
      <Dot cx={9} cy={9.5} r={1.3} />
      <Dot cx={15} cy={9.5} r={1.3} />
      <path d="M8 14c1.2 1.8 2.4 2.6 4 2.6s2.8-.8 4-2.6" stroke="currentColor" strokeWidth={1.6} fill="none" strokeLinecap="round" />
    </>
  ),
  chest: () => (
    <>
      <rect x={4} y={9} width={16} height={9} rx={1.5} fill="none" stroke="currentColor" strokeWidth={1.8} />
      <path d="M4 9c0-2.5 2-4 4-4h8c2 0 4 1.5 4 4" fill="none" stroke="currentColor" strokeWidth={1.8} />
      <rect x={10.5} y={11.5} width={3} height={4} rx={0.6} fill="currentColor" />
    </>
  ),
  echo: () => (
    <>
      <Dot cx={7} cy={12} r={2.4} />
      <Arc r={5} start={-60} end={60} width={1.6} />
      <Arc r={8.5} start={-60} end={60} width={1.6} />
    </>
  ),
  veil: () => (
    <>
      <path d="M3 6c3 4 6 6 9 6s6-2 9-6v12c-3-2-6-3-9-3s-6 1-9 3V6Z" fill="currentColor" opacity={0.9} />
      <Star n={4} r1={2} r2={0.8} cx={12} cy={9} fill="#12123a" />
    </>
  ),
  four: () => (
    <>
      {[6, 10, 14, 18].map((x, i) => (
        <rect key={i} x={x - 1.2} y={8 - (i === 1 || i === 2 ? 3 : 0)} width={2.4} height={10 + (i === 1 || i === 2 ? 3 : 0)} rx={1.2} fill="currentColor" />
      ))}
    </>
  ),
  bypass: () => (
    <>
      <path d="M4 18h6l4-6h6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M17 8l3 4-3 4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  mayhem: () => (
    <>
      <path d="M12 3l2.4 6.2L21 9l-5 4.2 1.6 6.3L12 16l-5.6 3.5L8 13.2 3 9l6.6.2Z" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" transform="rotate(20 12 12)" />
      <Dot cx={12} cy={12} r={1.6} />
    </>
  ),
  hoard: () => (
    <>
      <ellipse cx={12} cy={16} rx={8} ry={3.4} fill="none" stroke="currentColor" strokeWidth={1.6} />
      <ellipse cx={12} cy={11.5} rx={6} ry={2.8} fill="none" stroke="currentColor" strokeWidth={1.6} />
      <ellipse cx={12} cy={7.5} rx={4} ry={2.2} fill="currentColor" />
    </>
  ),
  cloud: () => (
    <>
      <path d="M6 15a3 3 0 0 1 0-6 4.5 4.5 0 0 1 8.8-1.2A3.5 3.5 0 0 1 18 15Z" fill="currentColor" />
      {[6, 9, 12, 15, 18].map((x, i) => (
        <Dot key={i} cx={x} cy={18.5 + (i % 2)} r={0.9} />
      ))}
    </>
  ),
  vase: () => (
    <>
      <path d="M9 4h6l-1 3c2.5 1.5 3.5 4 3.5 6.5 0 4-2.5 6.5-5.5 6.5S6.5 17.5 6.5 13.5C6.5 11 7.5 8.5 10 7Z" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinejoin="round" />
      <path d="M12 10v5" stroke="currentColor" strokeWidth={1.4} />
      <Dot cx={12} cy={9} r={1.6} />
    </>
  ),
  lute: () => (
    <>
      <ellipse cx={10} cy={14.5} rx={5.5} ry={6} fill="none" stroke="currentColor" strokeWidth={1.7} />
      <circle cx={10} cy={14.5} r={1.6} fill="currentColor" />
      <path d="M13.5 10.5L20 3" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />
      <path d="M18 3.5l2.5 1" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" />
    </>
  ),
  corona: () => (
    <>
      <Ring r={5} width={2.2} />
      {Array.from({ length: 8 }, (_, i) => {
        const [x0, y0] = polar(12, 12, 6.8, i * 45);
        const [x1, y1] = polar(12, 12, 10, i * 45);
        return <path key={i} d={`M${x0} ${y0}L${x1} ${y1}`} stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" />;
      })}
    </>
  ),
  eclipse: () => (
    <>
      <Dot cx={12} cy={12} r={8} />
      <circle cx={9.5} cy={12} r={8} fill="#1c1c52" />
      <Arc r={9.5} start={-40} end={40} width={1.4} />
    </>
  ),
  crown: () => (
    <>
      <path d="M4 18V8l4 3 4-6 4 6 4-3v10Z" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinejoin="round" />
      <Dot cx={12} cy={14.5} r={1.5} />
    </>
  ),
  reprise: () => (
    <>
      <path d="M6 8h9a4 4 0 0 1 0 8H8" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
      <path d="M8.5 5L5 8l3.5 3" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Dot cx={17.5} cy={17.5} r={1.6} />
    </>
  ),
  // —— 星蚀 ——
  hook: () => (
    <>
      <path d="M12 3v9a4.5 4.5 0 0 0 9 0" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" />
      <path d="M21 12l-2-2.5M21 12l-2.8.6" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" />
      <Dot cx={12} cy={3} r={1.4} />
    </>
  ),
  flame: () => (
    <>
      <path d="M12 3c1 3 5 5 5 9.5A5 5 0 0 1 7 12.5C7 10 8.5 8.5 9.5 7c.3 1.5 1 2.3 1.8 2.8C11.6 7.5 11.5 5 12 3Z" fill="currentColor" />
      <path d="M4 19.5h16" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeDasharray="4 2" />
    </>
  ),
  coin: () => (
    <>
      <Ring r={8} width={2} />
      <Poly n={4} r={4.2} rot={45} />
    </>
  ),
  vine: () => (
    <>
      <path d="M5 20c4-2 3-6 6-8s3-6 8-8" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
      <path d="M9 14c-2 0-3-1-3.5-2.5M14 9c.2-2 1.5-3 3-3" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" />
    </>
  ),
  thorn: () => (
    <>
      <path d="M4 20L20 4" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" />
      {[8, 12, 16].map((p, i) => (
        <path key={i} d={`M${p} ${20 - p * 0.8}l3 -1`} stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />
      ))}
    </>
  ),
  eye: () => (
    <>
      <path d="M3 12c3-4 6-6 9-6s6 2 9 6c-3 4-6 6-9 6s-6-2-9-6Z" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" />
      <Dot cx={12} cy={12} r={3} />
    </>
  ),
  chain: () => (
    <>
      <rect x={3} y={9} width={9} height={6} rx={3} fill="none" stroke="currentColor" strokeWidth={1.8} />
      <rect x={12} y={9} width={9} height={6} rx={3} fill="none" stroke="currentColor" strokeWidth={1.8} />
    </>
  ),
  scar: () => (
    <>
      <path d="M5 5l14 14" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" />
      {[8, 12, 16].map((p, i) => (
        <path key={i} d={`M${p - 2} ${p + 1}l4 -4`} stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
      ))}
    </>
  ),
  wall: () => (
    <>
      {[5, 10, 15].map((y, r) =>
        [r % 2 === 0 ? 4 : 7, r % 2 === 0 ? 11 : 14].map((x) => (
          <rect key={`${x}-${y}`} x={x} y={y} width={7} height={4} rx={0.6} fill="none" stroke="currentColor" strokeWidth={1.3} />
        )),
      )}
    </>
  ),
  pin: () => (
    <>
      <path d="M17 3L4 20" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" />
      <Dot cx={17.5} cy={3.5} r={2.2} />
    </>
  ),
  crystal: () => (
    <>
      <path d="M12 2l5 6-5 14-5-14Z" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" />
      <path d="M7 8h10M12 2v20" stroke="currentColor" strokeWidth={1.1} />
    </>
  ),
  fruit: () => (
    <>
      <circle cx={12} cy={14} r={7} fill="none" stroke="currentColor" strokeWidth={1.8} />
      <path d="M12 7c0-2 1.5-3.5 3.5-3.5" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" />
      <path d="M12 7c-2.5-1-4.5 0-5 1.5 2 .5 4-.2 5-1.5Z" fill="currentColor" />
    </>
  ),
  frond: () => (
    <>
      <path d="M12 21V5" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />
      {[6, 9, 12, 15, 18].map((y, i) => (
        <path key={i} d={`M12 ${y}c-${3 + (i % 2)}-1-${4 + (i % 2)}-3-${5 + (i % 2)}-3`} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
      ))}
    </>
  ),
  colossus: () => (
    <>
      <Poly n={6} r={9} />
      <Poly n={6} r={5} rot={30} fill="currentColor" stroke="none" />
      <Poly n={6} r={1.8} rot={30} fill="#1c1c52" stroke="none" />
    </>
  ),
  core: () => (
    <>
      <path d="M12 20C6.4 15.4 4 12.6 4 9.6 4 7.2 5.8 5.4 8.1 5.4c1.6 0 3 .9 3.9 2.1.9-1.2 2.3-2.1 3.9-2.1 2.3 0 4.1 1.8 4.1 4.2 0 3-2.4 5.8-8 10.4Z" fill="currentColor" />
      <Dot cx={12} cy={11} r={2.2} fill="#1c1c52" />
    </>
  ),
  bell: () => (
    <>
      <path d="M6 16c1.5-1.5 2-3.5 2-6a4 4 0 0 1 8 0c0 2.5.5 4.5 2 6Z" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" />
      <path d="M10.5 19a1.5 1.5 0 0 0 3 0" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" />
    </>
  ),
};

export const GLYPH_NAMES = Object.keys(GLYPHS);

export function Glyph({ name, className }: { name: string; className?: string }) {
  const render = GLYPHS[name];
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      {render ? render() : <Star />}
    </svg>
  );
}
