import Caps from './Caps';

function TrendBadge({ value, suffix = '%' }) {
  if (value == null) return null;
  const abs = Math.abs(value);
  if (value > 0) return (
    <span className="inline-flex items-center gap-0.5 text-[11.5px] font-semibold text-good">
      <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7"/></svg>
      +{abs}{suffix}
    </span>
  );
  if (value < 0) return (
    <span className="inline-flex items-center gap-0.5 text-[11.5px] font-semibold text-bad">
      <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7"/></svg>
      {abs}{suffix}
    </span>
  );
  return <span className="text-[11.5px] font-medium text-mut">→ 0</span>;
}

function Sparkline({ data, color }) {
  if (!data || data.length < 2 || data.every(v => v === 0)) return null;
  const w = 100, h = 28;
  const max = Math.max(...data), min = Math.min(...data);
  const range = (max - min) || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - 1 - ((v - min) / range) * (h - 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="w-full h-7 mt-3" aria-hidden="true">
      <polyline points={pts} fill="none" stroke={color} strokeWidth={1.5}
        vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export default function KpiCard({ icon, label, value, trend, trendSuffix, subtitle, series, index = 0 }) {
  const dir = trend != null
    ? Math.sign(trend)
    : (series && series.length > 1 ? Math.sign(series[series.length - 1] - series[0]) : 0);
  const stroke = dir > 0 ? 'var(--good)' : dir < 0 ? 'var(--bad)' : 'var(--mut)';
  return (
    <div className="bg-panel border border-line rounded-tile shadow-tile px-[22px] py-5 animate-kpi-in"
      style={{ animationDelay: `${index * 50}ms` }}>
      <div className="flex items-center gap-1.5 mb-3">
        <span className="text-mut">{icon}</span>
        <Caps>{label}</Caps>
      </div>
      <p className="font-mono ct-mono text-[32px] font-semibold text-ink leading-none mb-2">{value}</p>
      <div className="flex items-center gap-2">
        <TrendBadge value={trend} suffix={trendSuffix} />
        {subtitle && <span className="text-[11px] text-mut">{subtitle}</span>}
      </div>
      <Sparkline data={series} color={stroke} />
    </div>
  );
}
