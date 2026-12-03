import React from 'react';
import { getRiskLevel } from '../utils/format';

interface RiskGaugeProps {
  score: number;
  riskLevelLabel?: string;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy - r * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngleDeg: number,
  endAngleDeg: number,
) {
  const start = polarToCartesian(cx, cy, r, startAngleDeg);
  const end = polarToCartesian(cx, cy, r, endAngleDeg);
  const largeArcFlag = Math.abs(startAngleDeg - endAngleDeg) <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArcFlag} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

// 5 segmen spektrum warna ala CoinMarketCap Fear & Greed (Hijau -> Kuning -> Oranye -> Merah)
const SEGMENTS = [
  { start: 180, end: 146, color: '#10B981' }, // Very Low (0-20)
  { start: 142, end: 110, color: '#84CC16' }, // Low (20-40)
  { start: 106, end: 74, color: '#FACC15' },  // Moderate (40-60)
  { start: 70, end: 38, color: '#F97316' },   // High (60-80)
  { start: 34, end: 0, color: '#EF4444' },    // Very / Extreme High (80-100)
];

export const RiskGauge: React.FC<RiskGaugeProps> = ({ score, riskLevelLabel }) => {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(score) ? score : 0));
  const meta = getRiskLevel(clamped);
  const label = riskLevelLabel || meta.label;

  const cx = 140;
  const cy = 132;
  const radius = 104;

  // Sudut 180 deg (kiri = 0) ke 0 deg (kanan = 100)
  const needleAngle = 180 - (clamped / 100) * 180;
  const tip = polarToCartesian(cx, cy, radius - 16, needleAngle);
  const marker = polarToCartesian(cx, cy, radius, needleAngle);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card p-5">
      <div className="flex items-center justify-between mb-1">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Portfolio Risk Gauge
          </h2>
          <p className="text-[11px] text-slate-400">Weighted Risk Index (0 – 100)</p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${meta.badgeClass}`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
          {label}
        </span>
      </div>

      {/* Semicircle SVG Gauge */}
      <div className="relative flex flex-col items-center mt-1">
        <svg
          viewBox="0 0 280 156"
          className="w-full max-w-[290px] overflow-visible"
          role="img"
          aria-label={`Skor risiko portofolio ${clamped.toFixed(2)} dari 100, level ${label}`}
        >
          {/* Subtle inner track */}
          <path
            d={describeArc(cx, cy, radius - 18, 180, 0)}
            fill="none"
            stroke="#F1F5F9"
            strokeWidth="2"
            strokeDasharray="3 4"
          />

          {/* Spectrum Segments */}
          {SEGMENTS.map((seg, i) => (
            <path
              key={i}
              d={describeArc(cx, cy, radius, seg.start, seg.end)}
              fill="none"
              stroke={seg.color}
              strokeWidth="16"
              strokeLinecap="round"
            />
          ))}

          {/* Needle Indicator */}
          <line
            x1={cx}
            y1={cy}
            x2={tip.x}
            y2={tip.y}
            stroke="#0F172A"
            strokeWidth="3.5"
            strokeLinecap="round"
            className="transition-all duration-500 ease-out"
          />

          {/* Highlight dot on arc */}
          <circle
            cx={marker.x}
            cy={marker.y}
            r="6.5"
            fill="#FFFFFF"
            stroke={meta.hex}
            strokeWidth="3.5"
            className="transition-all duration-500 ease-out"
          />

          {/* Needle hub */}
          <circle cx={cx} cy={cy} r="7" fill="#0F172A" />
          <circle cx={cx} cy={cy} r="3" fill="#FFFFFF" />

          {/* Scale Labels */}
          <text x="26" y="150" fontSize="10" fontWeight="600" fill="#94A3B8" textAnchor="middle">
            0
          </text>
          <text x="140" y="16" fontSize="10" fontWeight="600" fill="#94A3B8" textAnchor="middle">
            50
          </text>
          <text x="254" y="150" fontSize="10" fontWeight="600" fill="#94A3B8" textAnchor="middle">
            100
          </text>
        </svg>

        {/* Score Readout */}
        <div className="-mt-4 text-center">
          <div className="flex items-baseline justify-center gap-1">
            <span className="text-4xl font-extrabold tracking-tight text-slate-900 tabular-nums">
              {clamped.toFixed(2)}
            </span>
            <span className="text-xs font-semibold text-slate-400">/ 100</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            Skor &le; 50: <span className="font-semibold text-emerald-600">Safe / Beta</span> · Skor &gt; 50:{' '}
            <span className="font-semibold text-orange-600">High Risk / Alpha</span>
          </p>
        </div>
      </div>
    </div>
  );
};
