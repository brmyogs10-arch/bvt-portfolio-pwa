import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import {
  addRiskCategory,
  addTransaction,
  fetchDashboard,
} from './services/api';
import { useAuthSession } from './hooks/useAuthSession';
import type {
  ActiveTab,
  DashboardData,
  NewRiskCategoryPayload,
  NewTransactionPayload,
} from './types/portfolio';
import { LockScreen } from './components/LockScreen';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { DashboardView } from './components/DashboardView';
import { TransactionsView } from './components/TransactionsView';
import { AddTransactionView } from './components/AddTransactionView';
import { RiskMatrixView } from './components/RiskMatrixView';

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

export const App: React.FC = () => {
  const { token, isUnlocked, autoLockedMessage, unlockWithToken, lockNow } = useAuthSession();
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [hideBalance, setHideBalance] = useState(false);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(id);
  }, [toast]);

  const loadData = useCallback(
    async (authToken: string, isBackgroundRefresh = false) => {
      if (isBackgroundRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setLoadError(null);

      try {
        const res = await fetchDashboard(authToken);
        if (!res.ok) {
          if (res.error === 'Unauthorized' || res.locked) {
            lockNow('Sesi tidak valid atau telah berakhir. Silakan masukkan PIN kembali.');
            return;
          }
          setLoadError(res.error || 'Gagal memuat data portofolio.');
          return;
        }
        if (res.data) {
          setDashboard(res.data);
        }
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : 'Gagal terhubung ke Google Sheets.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [lockNow],
  );

  useEffect(() => {
    if (token) {
      loadData(token, false);
    } else {
      setDashboard(null);
    }
  }, [token, loadData]);

  const handleSubmitTransaction = async (payload: NewTransactionPayload): Promise<boolean> => {
    if (!token) return false;
    try {
      const res = await addTransaction(token, payload);
      if (!res.ok) {
        showToast('error', res.error || 'Gagal menyimpan transaksi.');
        return false;
      }

      if (res.dashboard) {
        setDashboard(res.dashboard);
      } else {
        await loadData(token, true);
      }

      const blockNote = res.syncInfo?.createdNewBlock
        ? ` Blok baru "${res.syncInfo.blockHeader}" dibuat otomatis!`
        : '';
      showToast(
        'success',
        `Transaksi ${res.transaction?.id || ''} tersimpan & tersinkronisasi ke 3 tab.${blockNote}`,
      );
      setActiveTab('dashboard');
      return true;
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan.');
      return false;
    }
  };

  const handleAddRiskCategory = async (payload: NewRiskCategoryPayload): Promise<boolean> => {
    if (!token) return false;
    try {
      const res = await addRiskCategory(token, payload);
      if (!res.ok) {
        showToast('error', res.error || 'Gagal menambah kategori risiko.');
        return false;
      }

      if (res.riskRef && dashboard) {
        setDashboard({
          ...dashboard,
          riskRef: res.riskRef,
        });
      } else {
        await loadData(token, true);
      }
      showToast('success', `Kategori "${payload.kategori}" berhasil ditambahkan ke Risk_Ref.`);
      return true;
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal menambah kategori.');
      return false;
    }
  };

  if (!isUnlocked) {
    return (
      <LockScreen
        autoLockedMessage={autoLockedMessage}
        onUnlock={unlockWithToken}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 pb-24">
      <Header
        hideBalance={hideBalance}
        onTogglePrivacy={() => setHideBalance((v) => !v)}
        onRefresh={() => token && loadData(token, true)}
        onLockNow={() => lockNow('Aplikasi dikunci secara manual.')}
        refreshing={refreshing}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-16 inset-x-0 z-40 px-4 pointer-events-none">
          <div
            className={`max-w-lg mx-auto rounded-2xl border px-4 py-3 shadow-soft flex items-start gap-2.5 text-xs font-medium pointer-events-auto ${
              toast.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="max-w-lg mx-auto px-4 pt-4">
        {loading && !dashboard ? (
          <div className="py-20 flex flex-col items-center justify-center text-slate-500 gap-3">
            <Loader2 className="w-7 h-7 animate-spin text-slate-900" />
            <p className="text-sm font-medium">Memuat data BVT&apos;s Finance...</p>
          </div>
        ) : loadError && !dashboard ? (
          <div className="bg-white rounded-2xl border border-red-200 p-6 text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
            <p className="text-sm font-bold text-slate-900">Gagal Memuat Portofolio</p>
            <p className="text-xs text-slate-500">{loadError}</p>
            <button
              type="button"
              onClick={() => token && loadData(token, false)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-xl bg-slate-900 text-white"
            >
              Coba Lagi
            </button>
          </div>
        ) : dashboard ? (
          <>
            {activeTab === 'dashboard' && (
              <DashboardView
                data={dashboard}
                hideBalance={hideBalance}
                onGoToAdd={() => setActiveTab('add')}
              />
            )}
            {activeTab === 'transactions' && (
              <TransactionsView
                transactions={dashboard.transactions}
                hideBalance={hideBalance}
              />
            )}
            {activeTab === 'add' && (
              <AddTransactionView
                data={dashboard}
                hideBalance={hideBalance}
                onSubmitTransaction={handleSubmitTransaction}
              />
            )}
            {activeTab === 'risk' && (
              <RiskMatrixView
                riskRef={dashboard.riskRef}
                onAddRiskCategory={handleAddRiskCategory}
              />
            )}
          </>
        ) : null}
      </main>

      <BottomNav activeTab={activeTab} onChange={setActiveTab} />
    </div>
  );
};

export default App;
