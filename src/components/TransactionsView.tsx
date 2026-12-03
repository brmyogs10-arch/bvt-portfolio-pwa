import React, { useMemo, useState } from 'react';
import { Calendar, Filter, Search, Tag } from 'lucide-react';
import type { Transaction } from '../types/portfolio';
import { formatIDR, formatNumber } from '../utils/format';

interface TransactionsViewProps {
  transactions: Transaction[];
  hideBalance: boolean;
}

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  transactions,
  hideBalance,
}) => {
  const [search, setSearch] = useState('');
  const [assetFilter, setAssetFilter] = useState('ALL');
  const [platformFilter, setPlatformFilter] = useState('ALL');

  const uniqueAssets = useMemo(() => {
    const set = new Set<string>();
    transactions.forEach((t) => {
      if (t.asset) set.add(t.asset);
    });
    return Array.from(set).sort();
  }, [transactions]);

  const uniquePlatforms = useMemo(() => {
    const set = new Set<string>();
    transactions.forEach((t) => {
      if (t.platform) set.add(t.platform);
    });
    return Array.from(set).sort();
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (assetFilter !== 'ALL' && tx.asset !== assetFilter) return false;
      if (platformFilter !== 'ALL' && tx.platform !== platformFilter) return false;
      if (!q) return true;
      return (
        tx.id.toLowerCase().includes(q) ||
        tx.asset.toLowerCase().includes(q) ||
        tx.kategori.toLowerCase().includes(q) ||
        tx.platform.toLowerCase().includes(q) ||
        tx.catatan.toLowerCase().includes(q)
      );
    });
  }, [transactions, search, assetFilter, platformFilter]);

  const filteredTotalIdr = useMemo(
    () => filtered.reduce((sum, tx) => sum + tx.totalIdr, 0),
    [filtered],
  );

  return (
    <div className="space-y-4">
      {/* Filter Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Filter className="w-4 h-4 text-slate-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Riwayat Transaksi (PWA_Database)
            </h2>
          </div>
          <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full">
            {filtered.length} / {transactions.length}
          </span>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari ID, aset, kategori, catatan..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-slate-900 focus:outline-none"
          />
        </div>

        {/* Dropdown Filters */}
        <div className="grid grid-cols-2 gap-2.5">
          <select
            value={assetFilter}
            onChange={(e) => setAssetFilter(e.target.value)}
            aria-label="Filter berdasarkan Aset"
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700 focus:bg-white focus:border-slate-900 focus:outline-none"
          >
            <option value="ALL">Semua Aset</option>
            {uniqueAssets.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>

          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            aria-label="Filter berdasarkan Platform"
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700 focus:bg-white focus:border-slate-900 focus:outline-none"
          >
            <option value="ALL">Semua Platform</option>
            {uniquePlatforms.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        {/* Filtered Subtotal */}
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
          <span className="text-slate-500">Total nilai filter:</span>
          <span className="font-bold text-slate-900 tabular-nums">
            {formatIDR(filteredTotalIdr, hideBalance)}
          </span>
        </div>
      </div>

      {/* Transaction List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center">
          <p className="text-sm font-medium text-slate-600">Tidak ada transaksi yang cocok.</p>
          <p className="text-xs text-slate-400 mt-1">
            Ubah filter pencarian atau tambahkan transaksi baru.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((tx) => (
            <div
              key={tx.id}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-card p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                      {tx.id}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900">{tx.asset}</h3>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
                      {tx.platform || '-'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5 flex-wrap">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      {tx.tanggal}
                    </span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Tag className="w-3 h-3 text-slate-400" />
                      {tx.kategori}
                    </span>
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-sm font-bold text-slate-900 tabular-nums">
                    {formatIDR(tx.totalIdr, hideBalance)}
                  </p>
                  <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                    {formatNumber(tx.unit, 6)} unit
                  </p>
                </div>
              </div>

              <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                <span>
                  Harga: <strong className="text-slate-700">{formatIDR(tx.hargaIdr, hideBalance)}</strong>
                </span>
                <span className="text-slate-400 truncate max-w-[55%] text-right">
                  {tx.catatan || tx.marketType}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
