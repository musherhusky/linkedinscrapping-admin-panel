export default function Progress({ value = 0, className = '' }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className={`h-[7px] rounded-full bg-panel2 overflow-hidden ${className}`}>
      <div className="h-full bg-acc rounded-full transition-[width] duration-200" style={{ width: `${pct}%` }} />
    </div>
  );
}
