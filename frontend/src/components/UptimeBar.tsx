export default function UptimeBar({ percent }: { percent: number }) {
  const pct = Math.max(0, Math.min(100, percent));
  const color = pct >= 99 ? '#00ff87' : pct >= 95 ? '#ffc800' : '#ff3b30';

  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-[var(--dark-600)] rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
      <span className="font-mono text-xs" style={{ color }}>{pct.toFixed(1)}%</span>
    </div>
  );
}
