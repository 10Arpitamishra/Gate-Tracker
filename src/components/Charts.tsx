/** Small dependency-free SVG charts. They draw saved data only and show an empty state otherwise. */
import { Empty } from './ui';

interface Pt { label: string; value: number | null }
export const C = { violet: 'var(--violet)', ink: 'var(--ink)', orange: 'var(--orange)', sun: 'var(--sun)' };

export function LineChart({ series, max, min = 0, format = (v) => String(Math.round(v)), target, height = 190, ariaLabel, labels }: {
  series: { name: string; color: string; points: Pt[] }[]; labels?: string[]; max?: number; min?: number; format?: (v: number) => string; target?: number; height?: number; ariaLabel: string;
}) {
  const vals = series.flatMap((s) => s.points.map((p) => p.value)).filter((v): v is number => v !== null);
  if (!vals.length) return <Empty title="Nothing to show yet">This chart fills in from what you record.</Empty>;
  const n = Math.max(...series.map((s) => s.points.length));
  const lbl = labels ?? series[0].points.map((p) => p.label);
  const W = 600, H = height, L = 44, R = 14, T = 12, B = 26;
  const hi = max ?? Math.max(...vals, target ?? -Infinity, 1);
  const lo = Math.min(min, ...vals);
  const x = (i: number) => L + (n === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (n - 1));
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B);
  const ticks = [lo, lo + (hi - lo) / 2, hi];
  const step = Math.ceil(n / 8);
  return (
    <div>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel}>
        {ticks.map((t, i) => <g key={i}><line className="grid-line" x1={L} x2={W - R} y1={y(t)} y2={y(t)} /><text x={L - 6} y={y(t) + 4} textAnchor="end">{format(t)}</text></g>)}
        {target !== undefined && <line className="target-line" x1={L} x2={W - R} y1={y(target)} y2={y(target)} />}
        {series.map((s) => {
          const pts = s.points.map((p, i) => (p.value === null ? null : `${x(i)},${y(p.value)}`)).filter(Boolean);
          return (
            <g key={s.name}>
              <polyline fill="none" stroke={s.color} strokeWidth={2.6} strokeLinejoin="round" points={pts.join(' ')} />
              {s.points.map((p, i) => p.value === null ? null : (
                <circle key={i} cx={x(i)} cy={y(p.value)} r={4} fill="var(--surface)" stroke={s.color} strokeWidth={2.4}><title>{`${s.name} · ${p.label}: ${format(p.value)}`}</title></circle>
              ))}
            </g>
          );
        })}
        {lbl.map((l, i) => (i % step === 0 || i === n - 1) && <text key={`l${i}`} x={x(i)} y={H - 6} textAnchor="middle">{l}</text>)}
      </svg>
      {series.length > 1 && <div className="legend">{series.map((s) => <span key={s.name}><i style={{ background: s.color }} />{s.name}</span>)}</div>}
    </div>
  );
}

export function BarChart({ bars, max, format = (v) => String(Math.round(v)), target, height = 190, ariaLabel, color = C.violet, ghost }: {
  bars: { label: string; value: number; ghost?: number; color?: string; title?: string }[]; max?: number; format?: (v: number) => string; target?: number; height?: number; ariaLabel: string; color?: string;
  ghost?: { name: string; valueName: string };
}) {
  if (!bars.length || bars.every((b) => !b.value && !b.ghost)) return <Empty title="Nothing to show yet">This chart fills in from what you record.</Empty>;
  const W = 600, H = height, L = 44, R = 8, T = 12, B = 26;
  const hi = max ?? Math.max(...bars.map((b) => Math.max(b.value, b.ghost ?? 0)), target ?? 0, 1);
  const bw = (W - L - R) / bars.length;
  const y = (v: number) => T + (1 - v / hi) * (H - T - B);
  const step = Math.ceil(bars.length / 10);
  return (
    <div>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel}>
        {[0, hi / 2, hi].map((t, i) => <g key={i}><line className="grid-line" x1={L} x2={W - R} y1={y(t)} y2={y(t)} /><text x={L - 6} y={y(t) + 4} textAnchor="end">{format(t)}</text></g>)}
        {bars.map((b, i) => {
          const h = Math.max(0, H - B - y(Math.min(b.value, hi)));
          const gh = b.ghost !== undefined ? Math.max(0, H - B - y(Math.min(b.ghost, hi))) : 0;
          return (
            <g key={i}>
              {b.ghost !== undefined && <rect x={L + i * bw + bw * 0.12} y={H - B - gh} width={bw * 0.76} height={gh} rx={3} fill="none" stroke="var(--border-strong)" strokeWidth={1.5} strokeDasharray="4 3"><title>{`${b.label} planned: ${format(b.ghost)}`}</title></rect>}
              <rect x={L + i * bw + bw * 0.2} y={H - B - h} width={bw * 0.6} height={h} rx={3} fill={b.color ?? color}><title>{b.title ?? `${b.label}: ${format(b.value)}`}</title></rect>
              {(i % step === 0 || i === bars.length - 1) && <text x={L + i * bw + bw / 2} y={H - 6} textAnchor="middle">{b.label}</text>}
            </g>
          );
        })}
        {target !== undefined && <line className="target-line" x1={L} x2={W - R} y1={y(target)} y2={y(target)} />}
      </svg>
      {(ghost || target !== undefined) && (
        <div className="legend">
          <span><i style={{ background: color }} />{ghost?.valueName ?? 'Actual'}</span>
          {ghost && <span><i style={{ border: '1.5px dashed var(--border-strong)' }} />{ghost.name}</span>}
          {target !== undefined && <span><i style={{ background: 'var(--orange)', height: 3 }} />Target</span>}
        </div>
      )}
    </div>
  );
}

export function HBars({ rows, format = (v) => String(v), max, tone }: { rows: { label: string; value: number; sub?: string }[]; format?: (v: number) => string; max?: number; tone?: 'violet' | 'orange' }) {
  if (!rows.length) return <Empty title="Nothing to show yet" />;
  const hi = max ?? Math.max(...rows.map((r) => r.value), 1);
  return (
    <div className="stack tight">
      {rows.map((r) => (
        <div className="hbar-row" key={r.label}>
          <span className="truncate" title={r.label}>{r.label}</span>
          <div className={`bar ${tone ?? ''}`}><span style={{ width: `${Math.min(100, (r.value / hi) * 100)}%` }} /></div>
          <span className="num small strong" style={{ textAlign: 'right' }}>{format(r.value)}</span>
        </div>
      ))}
    </div>
  );
}
