import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Loader2,
  Plus,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type {
  AssetSummary,
  DashboardData,
  NewTransactionPayload,
} from '../types/portfolio';
import {
  calculateProjectedRisk,
  formatIDR,
  formatPercent,
  getTodayISO,
} from '../utils/format';

interface AddTransactionViewProps {
  data: DashboardData;
  hideBalance: boolean;
  onSubmitTransaction: (payload: NewTransactionPayload) => Promise<boolean>;
}

const MARKET_TYPES = ['Crypto', 'Saham', 'Komoditas', 'Forex', 'Cash / Stablecoin', 'Lainnya'];
const PLATFORM_SUGGESTIONS = ['Pintu', 'Binance', 'Pluang', 'Bibit', 'Stockbit', 'Indodax', 'Bybit', 'Bank'];

export const AddTransactionView: React.FC<AddTransactionViewProps> = ({
  data,
  hideBalance,
  onSubmitTransaction,
}) => {
  const [tanggal, setTanggal] = useState(getTodayISO());
  const [assetQuery, setAssetQuery] = useState('');
  const [comboOpen, setComboOpen] = useState(false);
  const [kategori, setKategori] = useState(data.riskRef[0]?.kategori || '');
  const [marketType, setMarketType] = useState('Crypto');
  const [platform, setPlatform] = useState('Pintu');
  const [unitStr, setUnitStr] = useState('');
  const [hargaStr, setHargaStr] = useState('');
  const [totalStr, setTotalStr] = useState('');
  const [totalManuallyEdited, setTotalManuallyEdited] = useState(false);
  const [catatan, setCatatan] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const comboRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (comboRef.current && !comboRef.current.contains(event.target as Node)) {
        setComboOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredAssets = useMemo(() => {
    const q = assetQuery.trim().toLowerCase();
    if (!q) return data.assets;
    return data.assets.filter(
      (a) =>
        a.asset.toLowerCase().includes(q) ||
        a.kategori.toLowerCase().includes(q) ||
        a.platform.toLowerCase().includes(q),
    );
  }, [assetQuery, data.assets]);

  const exactExistingAsset = useMemo(() => {
    const q = assetQuery.trim().toLowerCase();
    if (!q) return null;
    return data.assets.find((a) => a.asset.trim().toLowerCase() === q) || null;
  }, [assetQuery, data.assets]);

  const isCreatingNewAsset = assetQuery.trim().length > 0 && !exactExistingAsset;

  const handleSelectExistingAsset = (item: AssetSummary) => {
    setAssetQuery(item.asset);
    if (item.kategori) setKategori(item.kategori);
    if (item.marketType) setMarketType(item.marketType);
    if (item.platform) setPlatform(item.platform);
    setComboOpen(false);
  };

  const handleSelectCreateNew = () => {
    setAssetQuery((prev) => prev.trim());
    setComboOpen(false);
  };

  const unit = parseFloat(unitStr) || 0;
  const hargaIdr = parseFloat(hargaStr) || 0;
  const computedTotalIdr = totalManuallyEdited
    ? parseFloat(totalStr) || 0
    : unit > 0 && hargaIdr > 0
      ? Math.round(unit * hargaIdr)
      : 0;

  useEffect(() => {
    if (!totalManuallyEdited) {
      if (unit > 0 && hargaIdr > 0) {
        setTotalStr(String(Math.round(unit * hargaIdr)));
      } else {
        setTotalStr('');
      }
    }
  }, [unit, hargaIdr, totalManuallyEdited]);

  // Live Risk Score Projection sebelum submit
  const projection = useMemo(
    () =>
      calculateProjectedRisk(data.summary, data.assets, data.riskRef, {
        asset: assetQuery.trim(),
        kategori,
        totalIdr: computedTotalIdr,
      }),
    [data.summary, data.assets, data.riskRef, assetQuery, kategori, computedTotalIdr],
  );

  const selectedRiskRef = useMemo(
    () => data.riskRef.find((r) => r.kategori === kategori),
    [data.riskRef, kategori],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanedAsset = assetQuery.trim();
    if (!cleanedAsset) {
      setFormError('Pilih aset eksisting atau ketik nama aset baru.');
      return;
    }
    if (!kategori) {
      setFormError('Pilih kategori risiko terlebih dahulu.');
      return;
    }
    if (unit <= 0) {
      setFormError('Jumlah Unit harus lebih besar dari 0.');
      return;
    }
    if (computedTotalIdr <= 0) {
      setFormError('Harga IDR atau Total IDR harus lebih besar dari 0.');
      return;
    }

    const effectiveHarga = hargaIdr > 0 ? hargaIdr : computedTotalIdr / unit;

    setSubmitting(true);
    try {
      const ok = await onSubmitTransaction({
        tanggal,
        asset: cleanedAsset,
        kategori,
        marketType: marketType || 'Crypto',
        platform: platform.trim() || '-',
        unit,
        hargaIdr: effectiveHarga,
        totalIdr: computedTotalIdr,
        catatan: catatan.trim(),
      });

      if (ok) {
        setUnitStr('');
        setHargaStr('');
        setTotalStr('');
        setTotalManuallyEdited(false);
        setCatatan('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Live Risk Preview Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-blue-600" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Live Preview Risiko Portofolio
            </h2>
          </div>
          <span
            className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${projection.projectedLevel.badgeClass}`}
          >
            {projection.projectedLevel.label}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 bg-slate-50 rounded-xl px-4 py-3 border border-slate-100">
          <div>
            <p className="text-[10px] uppercase font-semibold text-slate-400">Saat Ini</p>
            <p className="text-lg font-bold text-slate-700 tabular-nums">
              {projection.currentScore.toFixed(2)}
            </p>
          </div>

          <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />

          <div>
            <p className="text-[10px] uppercase font-semibold text-slate-400">Setelah Simpan</p>
            <div className="flex items-center gap-2">
              <p className="text-xl font-extrabold text-slate-900 tabular-nums">
                {projection.projectedScore.toFixed(2)}
              </p>
              {projection.deltaScore !== 0 && (
                <span
                  className={`inline-flex items-center gap-0.5 text-xs font-bold px-2 py-0.5 rounded-full ${
                    projection.deltaScore > 0
                      ? 'bg-orange-100 text-orange-700'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  {projection.deltaScore > 0 ? (
                    <TrendingUp className="w-3 h-3" />
                  ) : (
                    <TrendingDown className="w-3 h-3" />
                  )}
                  {projection.deltaScore > 0 ? '+' : ''}
                  {projection.deltaScore.toFixed(2)}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500">
          <span>
            Safe/Beta:{' '}
            <strong className="text-emerald-700">
              {formatPercent(projection.projectedSafeBeta, 1)}
            </strong>
          </span>
          <span>
            Alpha:{' '}
            <strong className="text-orange-600">
              {formatPercent(projection.projectedHighRiskAlpha, 1)}
            </strong>
          </span>
          <span>
            Est. Total:{' '}
            <strong className="text-slate-800">
              {formatIDR(projection.projectedTotalIdr, hideBalance)}
            </strong>
          </span>
        </div>
      </div>

      {/* Form Card */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200/80 shadow-card p-5 space-y-4"
      >
        <div>
          <h3 className="text-sm font-bold text-slate-900">Catat Transaksi &amp; Auto-Sync</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            1x simpan otomatis memperbarui <code>PWA_Database</code>, <code>PWA_Summary</code>, dan{' '}
            <code>Investment Portfolio</code>.
          </p>
        </div>

        {formError && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
            {formError}
          </div>
        )}

        {/* Creatable Asset Combobox */}
        <div ref={comboRef} className="relative">
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Asset <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <input
              type="text"
              value={assetQuery}
              onFocus={() => setComboOpen(true)}
              onChange={(e) => {
                setAssetQuery(e.target.value);
                setComboOpen(true);
              }}
              placeholder="Pilih aset eksisting (BTC, XAUT) atau ketik Aset Baru..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
            <button
              type="button"
              onClick={() => setComboOpen((v) => !v)}
              aria-label="Toggle daftar aset"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>

          {isCreatingNewAsset && (
            <p className="mt-1.5 text-[11px] font-medium text-blue-700 bg-blue-50 border border-blue-200/80 rounded-lg px-2.5 py-1.5">
              Aset baru <strong>&ldquo;{assetQuery.trim()}&rdquo;</strong> akan otomatis dibuatkan blok
              baru (Series 1–50) di tab <code>Investment Portfolio</code>.
            </p>
          )}

          {comboOpen && (
            <div className="absolute z-20 mt-1.5 w-full rounded-xl bg-white border border-slate-200 shadow-soft max-h-56 overflow-y-auto py-1">
              {filteredAssets.map((item) => {
                const isSelected =
                  item.asset.toLowerCase() === assetQuery.trim().toLowerCase();
                return (
                  <button
                    key={item.asset}
                    type="button"
                    onClick={() => handleSelectExistingAsset(item)}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 flex items-center justify-between gap-2 transition"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {item.asset}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {item.kategori} · {item.platform} (auto-fill)
                      </p>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
                  </button>
                );
              })}

              {isCreatingNewAsset && (
                <button
                  type="button"
                  onClick={handleSelectCreateNew}
                  className="w-full px-3.5 py-2.5 text-left bg-blue-50/70 hover:bg-blue-50 text-blue-700 flex items-center gap-2 border-t border-slate-100 text-xs font-semibold"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  Tambah Aset Baru &ldquo;{assetQuery.trim()}&rdquo;
                </button>
              )}

              {filteredAssets.length === 0 && !isCreatingNewAsset && (
                <p className="px-3.5 py-3 text-xs text-slate-400 text-center">
                  Ketik nama aset untuk menambahkan aset baru.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Tanggal & Kategori */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Tanggal <span className="text-rose-500">*</span>
            </label>
            <input
              type="date"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Kategori Risiko <span className="text-rose-500">*</span>
            </label>
            <select
              value={kategori}
              onChange={(e) => setKategori(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            >
              {data.riskRef.map((r) => (
                <option key={r.kategori} value={r.kategori}>
                  {r.kategori} (Skor {r.riskScore})
                </option>
              ))}
            </select>
            {selectedRiskRef && (
              <p className="text-[10px] text-slate-400 mt-1">
                Peran: {selectedRiskRef.peran} · Skor {selectedRiskRef.riskScore}/100
              </p>
            )}
          </div>
        </div>

        {/* Market_Type & Platform */}
        <div className="grid grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Market Type
            </label>
            <select
              value={marketType}
              onChange={(e) => setMarketType(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            >
              {MARKET_TYPES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Platform
            </label>
            <input
              type="text"
              list="bvt-platform-list"
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              placeholder="Pintu, Binance, Bibit..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
            <datalist id="bvt-platform-list">
              {PLATFORM_SUGGESTIONS.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </div>
        </div>

        {/* Unit & Harga IDR */}
        <div className="grid grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Unit <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              step="any"
              min="0"
              inputMode="decimal"
              value={unitStr}
              onChange={(e) => setUnitStr(e.target.value)}
              placeholder="0.005"
              required
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 tabular-nums focus:bg-white focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Harga per Unit (IDR) <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              step="any"
              min="0"
              inputMode="decimal"
              value={hargaStr}
              onChange={(e) => {
                setHargaStr(e.target.value);
                setTotalManuallyEdited(false);
              }}
              placeholder="1550000000"
              required
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 tabular-nums focus:bg-white focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          </div>
        </div>

        {/* Total IDR */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-slate-700">Total Nominal (IDR)</label>
            {totalManuallyEdited && (
              <button
                type="button"
                onClick={() => setTotalManuallyEdited(false)}
                className="text-[11px] font-semibold text-blue-600 hover:underline"
              >
                Hitung otomatis (Unit × Harga)
              </button>
            )}
          </div>
          <input
            type="number"
            step="any"
            min="0"
            inputMode="decimal"
            value={totalStr}
            onChange={(e) => {
              setTotalStr(e.target.value);
              setTotalManuallyEdited(true);
            }}
            placeholder="Otomatis dari Unit × Harga IDR"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-semibold text-slate-900 tabular-nums focus:bg-white focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
          />
          {computedTotalIdr > 0 && (
            <p className="text-[11px] text-slate-500 mt-1">
              Nilai transaksi: <strong>{formatIDR(computedTotalIdr, hideBalance)}</strong>
            </p>
          )}
        </div>

        {/* Catatan */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Catatan (Opsional)
          </label>
          <input
            type="text"
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            placeholder="Misal: DCA bulanan, beli saat koreksi..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
          />
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={submitting}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-[0.99] disabled:opacity-60 text-white font-semibold text-sm py-3.5 transition shadow-sm"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Menyimpan &amp; Sinkronisasi 3 Tab...
            </>
          ) : (
            <>
              <Plus className="w-4 h-4" />
              Simpan Transaksi
            </>
          )}
        </button>
      </form>
    </div>
  );
};
