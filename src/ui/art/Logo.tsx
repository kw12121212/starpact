/** 原创标志：双星交叠的契约印记 */
export function LogoMark({ className }: { className?: string }) {
  const star = (cx: number, cy: number, r1: number, r2: number, rot: number) => {
    const pts: string[] = [];
    for (let i = 0; i < 10; i++) {
      const a = ((rot + 36 * i - 90) * Math.PI) / 180;
      const r = i % 2 === 0 ? r1 : r2;
      pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`);
    }
    return pts.join(' ');
  };
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label="星契牌局">
      <circle cx={32} cy={32} r={30} fill="var(--ink-2)" stroke="var(--brass)" strokeWidth={2} />
      <circle cx={32} cy={32} r={22} fill="none" stroke="var(--brass)" strokeWidth={1} strokeDasharray="2 3" opacity={0.7} />
      <polygon points={star(26, 28, 14, 5.5, -12)} fill="var(--star)" />
      <polygon points={star(38, 36, 14, 5.5, 12)} fill="var(--brass)" opacity={0.92} />
      <circle cx={32} cy={32} r={2.4} fill="var(--ink)" />
    </svg>
  );
}
