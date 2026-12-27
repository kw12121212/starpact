/** 星币显示（v05-ux-polish）：数值变化时新数字做一次轻量的点亮反馈（只动 opacity / 光晕，不改几何） */
export function Coin({ value, label, testId = 'money' }: { value: number; label: string; testId?: string }) {
  return (
    <span className="num coin" data-testid={testId} data-value={value}>
      <span key={value} className="coin-value">
        {label} ${value}
      </span>
    </span>
  );
}
