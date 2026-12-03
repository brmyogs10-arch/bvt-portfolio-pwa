import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Link2,
  Loader2,
  Lock,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  getActiveEndpointUrl,
  getStoredEndpointUrl,
  isDemoMode,
  saveEndpointUrl,
  setDemoMode,
  verifyToken,
} from '../services/api';

interface LockScreenProps {
  autoLockedMessage: string | null;
  onUnlock: (verifiedToken: string) => void;
}

export const LockScreen: React.FC<LockScreenProps> = ({ autoLockedMessage, onUnlock }) => {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const [demoEnabled, setDemoEnabled] = useState<boolean>(() => isDemoMode());
  const [activeEndpoint, setActiveEndpoint] = useState<string>(() => getActiveEndpointUrl());
  const [endpointInput, setEndpointInput] = useState<string>(() => getStoredEndpointUrl());
  const [showEndpointPanel, setShowEndpointPanel] = useState<boolean>(
    () => !getActiveEndpointUrl() && !isDemoMode(),
  );

  const handleSaveEndpoint = () => {
    setError(null);
    setInfoMsg(null);
    const cleaned = endpointInput.trim();
    if (!cleaned) {
      setError('Tempel URL Web App Google Apps Script terlebih dahulu.');
      return;
    }
    if (!/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/i.test(cleaned)) {
      setError(
        'Format URL kurang tepat. Pastikan URL berawalan https://script.google.com/macros/s/... dan berakhiran /exec.',
      );
      return;
    }

    saveEndpointUrl(cleaned);
    setDemoEnabled(false);
    setActiveEndpoint(getActiveEndpointUrl());
    setShowEndpointPanel(false);
    setInfoMsg('Endpoint GAS tersimpan lokal di perangkat ini. Silakan masukkan PIN Akses.');
  };

  const handleClearEndpoint = () => {
    saveEndpointUrl('');
    setEndpointInput('');
    setActiveEndpoint(getActiveEndpointUrl());
    setInfoMsg('Endpoint tersimpan telah dihapus dari perangkat ini.');
    setError(null);
  };

  const handleToggleDemo = () => {
    const next = !demoEnabled;
    setDemoMode(next);
    setDemoEnabled(next);
    setError(null);
    if (next) {
      setShowEndpointPanel(false);
      setInfoMsg('Mode Demo aktif. Gunakan PIN demo: 1234 untuk mencoba aplikasi.');
    } else {
      setInfoMsg(null);
      if (!getActiveEndpointUrl()) {
        setShowEndpointPanel(true);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInfoMsg(null);
    const cleaned = pin.trim();

    if (!demoEnabled && !getActiveEndpointUrl()) {
      setShowEndpointPanel(true);
      setError('Atur Endpoint URL Google Apps Script terlebih dahulu sebelum masuk.');
      return;
    }

    if (!cleaned) {
      setError('Masukkan PIN atau Passphrase akses terlebih dahulu.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await verifyToken(cleaned);
      if (res.ok) {
        onUnlock(cleaned);
      } else if (res.locked) {
        const mins = res.retryAfterSeconds ? Math.ceil(res.retryAfterSeconds / 60) : 10;
        setError(`Akses dikunci sementara (${mins} menit) karena terlalu banyak percobaan gagal.`);
      } else {
        const remainText =
          typeof res.attemptsRemaining === 'number'
            ? ` Sisa percobaan: ${res.attemptsRemaining}x.`
            : '';
        setError(`PIN / Passphrase salah.${remainText}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memverifikasi akses ke server.');
    } finally {
      setLoading(false);
    }
  };

  const isConnectedLive = !demoEnabled && Boolean(activeEndpoint);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center px-5 py-10">
      <div className="w-full max-w-sm">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-soft mb-4">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            BVT Investment Portfolio
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Masukkan PIN Akses untuk membuka portofolio
          </p>

          {/* Connection Status Pill */}
          <div className="mt-3">
            {demoEnabled ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                Mode Demo Aktif (PIN: 1234)
              </span>
            ) : isConnectedLive ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Endpoint GAS Terhubung di Perangkat
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                Endpoint Belum Diatur (Setup 1x)
              </span>
            )}
          </div>
        </div>

        {/* Main Card */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft p-6 space-y-4">
          {autoLockedMessage && (
            <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>{autoLockedMessage}</span>
            </div>
          )}

          {infoMsg && (
            <div className="flex items-start gap-2.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span>{infoMsg}</span>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
              <span>{error}</span>
            </div>
          )}

          {/* PIN Access Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="bvt-access-pin"
                className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5"
              >
                PIN Akses
              </label>
              <div className="relative">
                <input
                  id="bvt-access-pin"
                  type={showPin ? 'text' : 'password'}
                  autoComplete="current-password"
                  autoFocus={isConnectedLive || demoEnabled}
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder={demoEnabled ? 'Ketik 1234 untuk Mode Demo...' : 'Masukkan PIN rahasia...'}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((v) => !v)}
                  aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                >
                  {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-[0.99] disabled:opacity-60 text-white font-semibold text-sm py-3 transition shadow-sm"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Memverifikasi...
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  Buka Portofolio
                </>
              )}
            </button>
          </form>

          {/* Toggle Button: Atur Endpoint URL */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowEndpointPanel((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {showEndpointPanel ? 'Tutup Pengaturan URL' : 'Atur Endpoint URL'}
            </button>

            <button
              type="button"
              onClick={handleToggleDemo}
              className="text-[11px] font-medium text-blue-600 hover:text-blue-800 transition"
            >
              {demoEnabled ? 'Keluar Mode Demo' : 'Coba Mode Demo'}
            </button>
          </div>

          {/* Collapsible First-Time Endpoint Setup Panel */}
          {showEndpointPanel && (
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-3">
              <div className="flex items-start gap-2">
                <Link2 className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-slate-800">
                    Endpoint Web App Google Apps Script
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                    Cukup diisi 1x di perangkat ini (tersimpan di <code>localStorage</code> HP,
                    tidak pernah dikirim ke GitHub).
                  </p>
                </div>
              </div>

              <input
                type="url"
                value={endpointInput}
                onChange={(e) => setEndpointInput(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-mono text-slate-800 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
              />

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveEndpoint}
                  className="flex-1 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2.5 transition"
                >
                  Simpan Endpoint
                </button>
                {getStoredEndpointUrl() && (
                  <button
                    type="button"
                    onClick={handleClearEndpoint}
                    title="Hapus Endpoint dari perangkat ini"
                    className="inline-flex items-center justify-center p-2.5 rounded-xl bg-white border border-slate-200 text-rose-600 hover:bg-rose-50 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Security Footer */}
        <p className="mt-5 text-center text-[11px] text-slate-400 leading-relaxed">
          Token sesi hanya disimpan sementara di <code>sessionStorage</code> dan terkunci otomatis
          setelah 15 menit tidak aktif.
        </p>
      </div>
    </div>
  );
};
