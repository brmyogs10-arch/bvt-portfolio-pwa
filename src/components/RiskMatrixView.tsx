import React, { useState } from 'react';
import { Loader2, Plus, ShieldAlert, X } from 'lucide-react';
import type { NewRiskCategoryPayload, RiskCategory } from '../types/portfolio';
import { getRiskLevel } from '../utils/format';

interface RiskMatrixViewProps {
  riskRef: RiskCategory[];
  onAddRiskCategory: (payload: NewRiskCategoryPayload) => Promise<boolean>;
}

export const RiskMatrixView: React.FC<RiskMatrixViewProps> = ({
  riskRef,
  onAddRiskCategory,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [kategori, setKategori] = useState('');
  const [contohAset, setContohAset] = useState('');
  const [riskScoreStr, setRiskScoreStr] = useState('50');
  const [peran, setPeran] = useState('Safe / Beta');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedScore = Math.max(0, Math.min(100, Number(riskScoreStr) || 0));

  const handleScoreChange = (val: string) => {
    setRiskScoreStr(val);
    const num = Number(val);
    if (Number.isFinite(num)) {
      setPeran(num <= 50 ? 'Safe / Beta' : 'High Risk / Alpha');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!kategori.trim()) {
      setError('Nama kategori wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      const ok = await onAddRiskCategory({
        kategori: kategori.trim(),
        peran,
        contohAset: contohAset.trim() || '-',
        riskScore: parsedScore,
      });

      if (ok) {
        setKategori('');
        setContohAset('');
        setRiskScoreStr('50');
        setPeran('Safe / Beta');
        setShowForm(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const sorted = [...riskRef].sort((a, b) => a.riskScore - b.riskScore);

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <ShieldAlert className="w-4 h-4 text-slate-400" />
              Master Risk Matrix (Risk_Ref)
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Skala 0–100 menentukan bobot risiko portofolio dan rasio Safe/Beta (&le;50) vs High
              Risk/Alpha (&gt;50).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold px-3 py-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800 transition"
          >
            {showForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {showForm ? 'Tutup' : 'Kategori'}
          </button>
        </div>

        {/* Add Category Form */}
        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="mt-4 pt-4 border-t border-slate-100 space-y-3"
          >
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Tambah Kategori Risiko Baru ke Risk_Ref
            </h3>

            {error && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Kategori <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={kategori}
                onChange={(e) => setKategori(e.target.value)}
                placeholder="Misal: Obligasi Negara / SBN"
                required
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Risk Score (0–100)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={riskScoreStr}
                  onChange={(e) => handleScoreChange(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm font-bold text-slate-900 tabular-nums focus:bg-white focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Peran (Beta / Alpha)
                </label>
                <select
                  value={peran}
                  onChange={(e) => setPeran(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-slate-900 focus:outline-none"
                >
                  <option value="Safe / Beta">Safe / Beta</option>
                  <option value="High Risk / Alpha">High Risk / Alpha</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Contoh Aset
              </label>
              <input
                type="text"
                value={contohAset}
                onChange={(e) => setContohAset(e.target.value)}
                placeholder="Misal: SBN, FR, ORI, SR"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-slate-900 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold py-2.5 transition"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Menyimpan ke Risk_Ref...
                </>
              ) : (
                'Simpan Kategori Risiko'
              )}
            </button>
          </form>
        )}
      </div>

      {/* Category Cards */}
      <div className="space-y-2.5">
        {sorted.map((item) => {
          const meta = getRiskLevel(item.riskScore);
          const isBeta = item.riskScore <= 50;
          return (
            <div
              key={item.kategori}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-card p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900">{item.kategori}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Contoh: <span className="text-slate-700">{item.contohAset || '-'}</span>
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full border tabular-nums ${meta.badgeClass}`}
                  >
                    {item.riskScore} / 100
                  </span>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-3">
                <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${meta.barClass}`}
                    style={{ width: `${Math.min(100, item.riskScore)}%` }}
                  />
                </div>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                    isBeta
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-orange-50 text-orange-700'
                  }`}
                >
                  {item.peran || (isBeta ? 'Safe / Beta' : 'High Risk / Alpha')}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
