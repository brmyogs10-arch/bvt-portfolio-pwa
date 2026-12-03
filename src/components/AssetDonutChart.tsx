import React, { useState } from 'react';
import type { AssetSummary } from '../types/portfolio';
import { ASSET_COLORS, formatIDR, formatPercent } from '../utils/format';

interface AssetDonutChartProps {
  assets: AssetSummary[];
  totalPortfolioIdr: number;
  hideBalance: boolean;
}

export const AssetDonutChart: React.FC<AssetDonutChartProps> = ({
  assets,
  totalPortfolioIdr,
  hideBalance,
}) => {
  const [selectedAsset, setSelectedAsset] = useState<string | null>(null);

  if (assets.length === 0 || totalPortfolioIdr <= 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card p-6 text-center">
        <p className="text-sm font-medium text-slate-500">Belum ada alokasi aset tercatat.</p>
      </div>
    );
  }

  const size = 180;
  const strokeWidth = 24;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativePercent = 0;
  const slices = assets.map((asset, index) => {
    const percent = Math.max(0, asset.bobot);
    const dashLength = (percent / 100) * circumference;
    const dashOffset = -(cumulativePercent / 100) * circumference;
    cumulativePercent += percent;
    return {
      asset,
      color: ASSET_COLORS[index % ASSET_COLORS.length],
      dashLength,
      dashOffset,
    };
  });

  const activeItem = selectedAsset
    ? slices.find((s) => s.asset.asset === selectedAsset)
    : null;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Alokasi Aset Dinamis
          </h3>
          <p className="text-[11px] text-slate-400">Ketuk segmen untuk detail bobot</p>
        </div>
        <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full">
          {assets.length} Aset
        </span>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-5">
        {/* SVG Donut */}
        <div className="relative w-[180px] h-[180px] shrink-0">
          <svg
            viewBox={`0 0 ${size} ${size}`}
            className="w-full h-full -rotate-90"
            role="img"
            aria-label="Donut chart alokasi portofolio"
          >
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="#F1F5F9"
              strokeWidth={strokeWidth}
            />
            {slices.map((slice) => {
              const isSelected = selectedAsset === slice.asset.asset;
              const isDimmed = selectedAsset !== null && !isSelected;
              return (
                <circle
                  key={slice.asset.asset}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={slice.color}
                  strokeWidth={isSelected ? strokeWidth + 3 : strokeWidth}
                  strokeDasharray={`${Math.max(0, slice.dashLength - 1.5)} ${circumference}`}
                  strokeDashoffset={slice.dashOffset}
                  opacity={isDimmed ? 0.35 : 1}
                  className="cursor-pointer transition-all duration-300"
                  onClick={() =>
                    setSelectedAsset((prev) =>
                      prev === slice.asset.asset ? null : slice.asset.asset,
                    )
                  }
                />
              );
            })}
          </svg>

          {/* Center Summary */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-5 pointer-events-none">
            {activeItem ? (
              <>
                <span className="text-[11px] font-semibold text-slate-500 truncate max-w-[110px]">
                  {activeItem.asset.asset}
                </span>
                <span className="text-lg font-extrabold text-slate-900 tabular-nums">
                  {formatPercent(activeItem.asset.bobot, 1)}
                </span>
                <span className="text-[10px] font-medium text-slate-500 truncate max-w-[115px]">
                  {formatIDR(activeItem.asset.totalIdr, hideBalance)}
                </span>
              </>
            ) : (
              <>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Total Aset
                </span>
                <span className="text-xl font-extrabold text-slate-900">{assets.length}</span>
                <span className="text-[10px] text-slate-500">100% Terpantau</span>
              </>
            )}
          </div>
        </div>

        {/* Interactive Legend */}
        <div className="w-full flex-1 space-y-2">
          {slices.map((slice) => {
            const isSelected = selectedAsset === slice.asset.asset;
            return (
              <button
                key={slice.asset.asset}
                type="button"
                onClick={() =>
                  setSelectedAsset((prev) =>
                    prev === slice.asset.asset ? null : slice.asset.asset,
                  )
                }
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border text-left transition ${
                  isSelected
                    ? 'bg-slate-50 border-slate-300'
                    : 'border-transparent hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span className="text-xs font-semibold text-slate-800 truncate">
                    {slice.asset.asset}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] text-slate-400 hidden sm:inline">
                    {formatIDR(slice.asset.totalIdr, hideBalance)}
                  </span>
                  <span className="text-xs font-bold text-slate-900 tabular-nums w-12 text-right">
                    {formatPercent(slice.asset.bobot, 1)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
