// Graphiques SVG légers (sans bibliothèque) : courbe avec info-bulle au
// survol, mini-courbe, barres horizontales classées.
import { useEffect, useMemo, useRef, useState } from 'react';
import { nf } from '../lib/format';

/** Largeur réelle du conteneur (pour dessiner en pixels, sans texte étiré). */
function useWidth(ref, fallback = 640) {
  const [w, setW] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const update = () => setW(Math.max(200, Math.round(el.clientWidth)));
    update();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

function niceMax(v) {
  if (v <= 4) return 4;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * p;
}

/** Courbe d'une série dans le temps. data = [{ label, value }]. */
export function AreaChart({ data, height = 220, unit = '', emptyText = 'Pas encore de données sur cette période.' }) {
  const ref = useRef(null);
  const boxRef = useRef(null);
  const W = useWidth(boxRef);
  const [hover, setHover] = useState(null);
  const pad = { t: 14, r: 12, b: 26, l: 34 };
  const H = height;
  const total = data.reduce((s, d) => s + d.value, 0);

  const { points, max, ticks } = useMemo(() => {
    const m = niceMax(Math.max(...data.map((d) => d.value), 0));
    const iw = W - pad.l - pad.r;
    const ih = H - pad.t - pad.b;
    const pts = data.map((d, i) => ({
      ...d,
      x: pad.l + (data.length === 1 ? iw / 2 : (i / (data.length - 1)) * iw),
      y: pad.t + ih - (d.value / m) * ih,
    }));
    return { points: pts, max: m, ticks: [0, m / 2, m] };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, H, W]);

  if (!data.length) return null;

  const line = points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const area = `${line} L${points[points.length - 1].x},${H - pad.b} L${points[0].x},${H - pad.b} Z`;
  const labelEvery = Math.ceil(data.length / Math.max(2, Math.floor(W / 90)));

  const onMove = (e) => {
    const rect = ref.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    let best = 0;
    points.forEach((p, i) => {
      if (Math.abs(p.x - x) < Math.abs(points[best].x - x)) best = i;
    });
    setHover(best);
  };

  const hp = hover !== null ? points[hover] : null;

  return (
    <div className="adm-chart" style={{ position: 'relative' }} ref={boxRef}>
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        height={H}
        onMouseMove={onMove}
        onMouseLeave={() => setHover(null)}
        role="img"
        aria-label={`Total ${nf(total)} ${unit}`}
      >
        <defs>
          <linearGradient id="admAreaFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => {
          const y = pad.t + (H - pad.t - pad.b) * (1 - t / max);
          return (
            <g key={t}>
              <line x1={pad.l} x2={W - pad.r} y1={y} y2={y} className="adm-chart-grid" />
              <text x={pad.l - 8} y={y + 4} textAnchor="end" className="adm-chart-axis">
                {nf(Math.round(t))}
              </text>
            </g>
          );
        })}
        <path d={area} fill="url(#admAreaFill)" />
        <path d={line} fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {points.map((p, i) =>
          i % labelEvery === 0 || i === points.length - 1 ? (
            <text key={i} x={p.x} y={H - 6} textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'} className="adm-chart-axis">
              {p.label}
            </text>
          ) : null
        )}
        {hp && (
          <>
            <line x1={hp.x} x2={hp.x} y1={pad.t} y2={H - pad.b} className="adm-chart-cross" />
          </>
        )}
      </svg>
      {hp && (
        <>
          <span className="adm-chart-dot" style={{ left: hp.x, top: hp.y }} />
          <div
            className="adm-chart-tip"
            style={{ left: hp.x, top: Math.max(hp.y - 12, 0), transform: `translate(${hp.x > W * 0.75 ? '-100%' : hp.x < W * 0.25 ? '0' : '-50%'}, -100%)` }}
          >
            <span>{hp.label}</span>
            <strong>
              {nf(hp.value)} {unit}
            </strong>
          </div>
        </>
      )}
      {total === 0 && <p className="adm-chart-empty">{emptyText}</p>}
    </div>
  );
}

export function Sparkline({ data, height = 32 }) {
  const values = data.map((d) => (typeof d === 'number' ? d : d.value));
  const max = Math.max(...values, 1);
  const w = 120;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, height - 2 - (v / max) * (height - 4)]);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${height}`} width="100%" height={height} preserveAspectRatio="none" aria-hidden="true">
      <path d={`${d} L${w},${height} L0,${height} Z`} fill="var(--primary)" opacity="0.1" />
      <path d={d} fill="none" stroke="var(--primary)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Classement en barres horizontales. items = [{ label, value, icon?, hint? }]. */
export function BarList({ items, total, emptyText = 'Aucune donnée pour le moment.', valueLabel }) {
  if (!items.length) return <p className="adm-muted-small">{emptyText}</p>;
  const max = Math.max(...items.map((i) => i.value), 1);
  const sum = total ?? items.reduce((s, i) => s + i.value, 0);
  return (
    <ul className="adm-barlist">
      {items.map((it) => (
        <li key={it.label} title={`${it.label} : ${nf(it.value)}${valueLabel ? ` ${valueLabel}` : ''}`}>
          <span className="adm-barlist-bar" style={{ width: `${Math.max((it.value / max) * 100, 2)}%` }} />
          <span className="adm-barlist-label">
            {it.icon && <span className="adm-barlist-icon">{it.icon}</span>}
            {it.label}
          </span>
          <span className="adm-barlist-value">
            {nf(it.value)}
            {sum > 0 && <em>{Math.round((it.value / sum) * 100)}%</em>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Barre de progression segmentée pour un entonnoir/pipeline. */
export function Meter({ value, max = 100, label }) {
  const p = Math.min(100, Math.round((value / (max || 1)) * 100));
  return (
    <div className="adm-meter" role="meter" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <span style={{ width: `${p}%` }} />
    </div>
  );
}
