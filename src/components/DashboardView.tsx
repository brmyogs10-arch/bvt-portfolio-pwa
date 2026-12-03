import React from 'react';
import { Shield, TrendingUp, Wallet, Layers, ArrowRight } from 'lucide-react';
import type { DashboardData } from '../types/portfolio';
import {
  ASSET_COLORS,
  formatIDR,
  formatNumber,
  formatPercent,
  getRiskLevel,
} from '../utils/format';
import { RiskGauge } from './RiskGauge';
import { AssetDonutChart } from './AssetDonutChart';

interface DashboardViewProps {
  data: DashboardData;
  hideBalance: boolean;
  onGoToAdd: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  data,
  hideBalance,
  onGoToAdd,
}) => {
  const { summary, assets } = data;
  const safePct = Math.max(0, Math.min(100, summary.safeBetaPercent));
  const alphaPct = Math.max(0, Math.min(100, summary.highRiskAlphaPercent));

  return (
    <div className="space-y-4">
      {/* 1. Risk Gauge Card */}
      <RiskGauge
        score={summary.portfolioRiskScore}
        riskLevelLabel={summary.riskLevel}
      />

      {/* 2. Portfolio KPI Card + Beta vs Alpha Progress Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <Wallet className="w-3.5 h-3.5 text-slate-400" />
              Total Portfolio
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 mt-1 tabular-nums">
              {formatIDR(summary.totalPortfolioIdr, hideBalance)}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              {summary.assetCount} aset aktif · {summary.transactionCount} transaksi · Kurs ref USD{' '}
              {formatIDR(data.usdRate, false)}
            </p>
          </div>

          <button
            type="button"
            onClick={onGoToAdd}
            className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold px-3 py-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800 transition"
          >
            + Catat
          </button>
        </div>

        {/* Safe / Beta vs High Risk / Alpha Allocation Progress Bar */}
        <div className="pt-3 border-t border-slate-100">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
              <Shield className="w-3.5 h-3.5" />
              Safe / Beta ({formatPercent(safePct, 1)})
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-orange-600">
              High Risk / Alpha ({formatPercent(alphaPct, 1)})
              <TrendingUp className="w-3.5 h-3.5" />
            </span>
          </div>

          <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden flex">
            <div
              className="h-full bg-emerald-500 transition-all duration-500"
              style={{ width: `${safePct}%` }}
            />
            <div
              className="h-full bg-orange-500 transition-all duration-500"
              style={{ width: `${alphaPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1.5">
            <span>Risk Score &le; 50</span>
            <span>Risk Score &gt; 50</span>
          </div>
        </div>
      </div>

      {/* 3. Dynamic Donut Chart */}
      <AssetDonutChart
        assets={assets}
        totalPortfolioIdr={summary.totalPortfolioIdr}
        hideBalance={hideBalance}
      />

      {/* 4. Dynamic Asset Breakdown Cards */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-slate-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Rincian Aset ({assets.length})
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">Urut nilai terbesar</span>
        </div>

        {assets.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-6 text-center">
            <p className="text-sm font-medium text-slate-600">Portofolio masih kosong</p>
            <p className="text-xs text-slate-400 mt-1">
              Tambahkan transaksi pertama untuk menyinkronkan ke Google Sheets.
            </p>
            <button
              type="button"
              onClick={onGoToAdd}
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-xl bg-slate-900 text-white"
            >
              Tambah Transaksi Pertama
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {assets.map((asset, index) => {
              const color = ASSET_COLORS[index % ASSET_COLORS.length];
              const riskMeta = getRiskLevel(asset.riskScore);
              return (
                <div
                  key={asset.asset}
                  className="bg-white rounded-2xl border border-slate-200/80 shadow-card p-4 transition hover:border-slate-300"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-xs shrink-0"
                        style={{ backgroundColor: color }}
                      >
                        {asset.asset.slice(0, 4).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-sm font-bold text-slate-900 truncate">
                            {asset.asset}
                          </h4>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${riskMeta.badgeClass}`}
                          >
                            Risk {asset.riskScore}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          {asset.kategori} · {asset.platform || '-'}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-sm font-bold text-slate-900 tabular-nums">
                        {formatIDR(asset.totalIdr, hideBalance)}
                      </p>
                      <p className="text-xs font-semibold text-slate-500 tabular-nums mt-0.5">
                        {formatPercent(asset.bobot, 2)}
                      </p>
                    </div>
                  </div>

                  {/* Weight bar & Unit details */}
                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-3">
                    <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.min(100, asset.bobot)}%`,
                          backgroundColor: color,
                        }}
                      />
                    </div>
                    <span className="text-[11px] font-medium text-slate-500 tabular-nums shrink-0">
                      {formatNumber(asset.totalUnit, 6)} unit ({asset.txCount}x)
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
