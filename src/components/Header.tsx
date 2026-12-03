import React from 'react';
import { Eye, EyeOff, Lock, RefreshCw } from 'lucide-react';
import { IS_DEMO_MODE } from '../services/api';

interface HeaderProps {
  hideBalance: boolean;
  onTogglePrivacy: () => void;
  onRefresh: () => void;
  onLockNow: () => void;
  refreshing: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  hideBalance,
  onTogglePrivacy,
  onRefresh,
  onLockNow,
  refreshing,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80 pt-safe">
      <div className="max-w-lg mx-auto px-4 h-14 flex items-center justify-between gap-2">
        {/* Left: Brand */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-slate-900 text-white font-extrabold text-xs tracking-wider flex items-center justify-center shrink-0">
            BVT
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="text-sm font-bold text-slate-900 truncate">BVT Portfolio</h1>
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full border ${
                  IS_DEMO_MODE
                    ? 'bg-blue-50 text-blue-700 border-blue-200'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    IS_DEMO_MODE ? 'bg-blue-500' : 'bg-emerald-500'
                  }`}
                />
                {IS_DEMO_MODE ? 'Demo' : 'Live'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 truncate">BVT&apos;s Finance Sync</p>
          </div>
        </div>

        {/* Right: Privacy Mode, Refresh, Lock Sekarang */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onTogglePrivacy}
            title={hideBalance ? 'Tampilkan Nominal' : 'Mode Privasi (Sembunyikan Nominal)'}
            aria-label={hideBalance ? 'Tampilkan Nominal' : 'Mode Privasi'}
            className={`p-2 rounded-xl border transition ${
              hideBalance
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
          >
            {hideBalance ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            title="Sinkronkan ulang dari Google Sheets"
            aria-label="Refresh Data"
            className="p-2 rounded-xl bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100 disabled:opacity-50 transition"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={onLockNow}
            title="Lock Sekarang"
            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 text-xs font-semibold transition"
          >
            <Lock className="w-3.5 h-3.5" />
            <span className="hidden xs:inline sm:inline">Lock</span>
          </button>
        </div>
      </div>
    </header>
  );
};
