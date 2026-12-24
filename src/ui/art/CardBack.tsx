/** 原创牌背：靛蓝底、黄铜边、星点纹理 */
export function CardBackPattern({ id }: { id: string }) {
  const dots: Array<[number, number, number]> = [];
  for (let y = 10; y < 100; y += 12) {
    for (let x = 8; x < 56; x += 10) {
      dots.push([x + ((y / 12) % 2 === 0 ? 0 : 5), y, (x + y) % 3 === 0 ? 1.1 : 0.7]);
    }
  }
  return (
    <svg viewBox="0 0 64 100" className="card-back-svg" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`bg-${id}`} cx="50%" cy="40%" r="80%">
          <stop offset="0%" stopColor="#2a2a6e" />
          <stop offset="100%" stopColor="#12123a" />
        </radialGradient>
      </defs>
      <rect x={0} y={0} width={64} height={100} rx={6} fill={`url(#bg-${id})`} />
      <rect x={3} y={3} width={58} height={94} rx={4} fill="none" stroke="var(--brass)" strokeWidth={1} opacity={0.8} />
      {dots.map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="var(--star)" opacity={0.55} />
      ))}
      <polygon points="32,38 36,48 46,50 38,56 40,66 32,60 24,66 26,56 18,50 28,48" fill="var(--brass)" />
    </svg>
  );
}
