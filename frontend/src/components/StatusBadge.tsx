export default function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string; dot: string }> = {
    up:      { label: 'UP',      cls: 'status-up',      dot: '#00ff87' },
    down:    { label: 'DOWN',    cls: 'status-down',    dot: '#ff3b30' },
    unknown: { label: 'UNKNOWN', cls: 'status-unknown', dot: '#ffc800' },
  };
  const s = map[status] ?? map.unknown;

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-semibold ${s.cls}`}>
      <span className="relative flex h-2 w-2">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-50"
          style={{ background: s.dot }} />
        <span className="relative inline-flex rounded-full h-2 w-2" style={{ background: s.dot }} />
      </span>
      {s.label}
    </span>
  );
}
