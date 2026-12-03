import React, { useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, AlertCircle, Loader2 } from 'lucide-react';
import { IS_DEMO_MODE, verifyToken } from '../services/api';

interface LockScreenProps {
  autoLockedMessage: string | null;
  onUnlock: (verifiedToken: string) => void;
}

export const LockScreen: React.FC<LockScreenProps> = ({ autoLockedMessage, onUnlock }) => {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pin.trim();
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

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center px-5 py-10">
      <div className="w-full max-w-sm">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-7">
          <div className="w-14 h-14 rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-soft mb-4">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            BVT Investment Portfolio
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Masukkan PIN / Passphrase untuk membuka data portofolio
          </p>
        </div>

        {/* Main Card */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft p-6">
          {autoLockedMessage && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>{autoLockedMessage}</span>
            </div>
          )}

          {error && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="bvt-access-pin"
                className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5"
              >
                PIN / Passphrase
              </label>
              <div className="relative">
                <input
                  id="bvt-access-pin"
                  type={showPin ? 'text' : 'password'}
                  autoComplete="current-password"
                  autoFocus
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="Masukkan akses rahasia..."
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

          {IS_DEMO_MODE && (
            <div className="mt-4 rounded-xl bg-blue-50/80 border border-blue-200/80 px-3.5 py-2.5 text-xs text-blue-800">
              <p className="font-semibold">Mode Demo (Lokal)</p>
              <p className="mt-0.5 text-blue-700/90">
                <code>VITE_GAS_API_URL</code> belum diisi. Gunakan PIN demo{' '}
                <span className="font-mono font-bold bg-white/80 px-1.5 py-0.5 rounded border border-blue-200">
                  1234
                </span>{' '}
                untuk mencoba aplikasi secara lokal.
              </p>
            </div>
          )}
        </div>

        {/* Security Footer */}
        <p className="mt-5 text-center text-[11px] text-slate-400 leading-relaxed">
          Token hanya disimpan sementara di <code>sessionStorage</code> dan terkunci otomatis
          setelah 15 menit tidak aktif.
        </p>
      </div>
    </div>
  );
};
