import {
  buildMockDashboard,
  DEFAULT_RISK_REF,
  INITIAL_MOCK_TRANSACTIONS,
} from '../data/mockData';
import type {
  AuthResponse,
  DashboardData,
  NewRiskCategoryPayload,
  NewTransactionPayload,
  RiskCategory,
  SyncInfo,
  Transaction,
} from '../types/portfolio';

const API_URL = (import.meta.env.VITE_GAS_API_URL || '').trim();
export const IS_DEMO_MODE = API_URL.length === 0;

// Demo mode local state (hanya digunakan saat VITE_GAS_API_URL kosong untuk testing lokal)
const DEMO_PIN = '1234';
const DEMO_STORAGE_TX = 'bvt_demo_transactions_v1';
const DEMO_STORAGE_RISK = 'bvt_demo_risk_ref_v1';
const DEMO_FAIL_KEY = 'bvt_demo_auth_fails';
const DEMO_LOCK_KEY = 'bvt_demo_auth_lock_until';

function loadDemoState(): { transactions: Transaction[]; riskRef: RiskCategory[] } {
  try {
    const rawTx = localStorage.getItem(DEMO_STORAGE_TX);
    const rawRisk = localStorage.getItem(DEMO_STORAGE_RISK);
    return {
      transactions: rawTx ? (JSON.parse(rawTx) as Transaction[]) : [...INITIAL_MOCK_TRANSACTIONS],
      riskRef: rawRisk ? (JSON.parse(rawRisk) as RiskCategory[]) : [...DEFAULT_RISK_REF],
    };
  } catch {
    return {
      transactions: [...INITIAL_MOCK_TRANSACTIONS],
      riskRef: [...DEFAULT_RISK_REF],
    };
  }
}

function saveDemoState(transactions: Transaction[], riskRef: RiskCategory[]): void {
  try {
    localStorage.setItem(DEMO_STORAGE_TX, JSON.stringify(transactions));
    localStorage.setItem(DEMO_STORAGE_RISK, JSON.stringify(riskRef));
  } catch {
    // Abaikan jika storage penuh
  }
}

function validateDemoToken(token: string): AuthResponse {
  const lockedUntil = Number(sessionStorage.getItem(DEMO_LOCK_KEY) || '0');
  if (lockedUntil > Date.now()) {
    const sec = Math.ceil((lockedUntil - Date.now()) / 1000);
    return {
      ok: false,
      error: `Terlalu banyak percobaan gagal. Terkunci sementara (${Math.ceil(sec / 60)} menit).`,
      locked: true,
      retryAfterSeconds: sec,
    };
  }

  if (token.trim() !== DEMO_PIN) {
    const fails = Number(sessionStorage.getItem(DEMO_FAIL_KEY) || '0') + 1;
    sessionStorage.setItem(DEMO_FAIL_KEY, String(fails));
    if (fails >= 5) {
      sessionStorage.setItem(DEMO_LOCK_KEY, String(Date.now() + 10 * 60 * 1000));
      sessionStorage.removeItem(DEMO_FAIL_KEY);
      return {
        ok: false,
        error: 'Unauthorized',
        locked: true,
        retryAfterSeconds: 600,
      };
    }
    return {
      ok: false,
      error: 'Unauthorized',
      attemptsRemaining: 5 - fails,
    };
  }

  sessionStorage.removeItem(DEMO_FAIL_KEY);
  sessionStorage.removeItem(DEMO_LOCK_KEY);
  return { ok: true, valid: true };
}

/**
 * Mengirim POST CORS-safe ke Google Apps Script Web App.
 * Menggunakan Content-Type: text/plain;charset=utf-8 agar tidak memicu preflight OPTIONS.
 */
async function postToGas<T>(body: Record<string, unknown>): Promise<T> {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(body),
    redirect: 'follow',
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: Gagal menghubungi Google Apps Script.`);
  }

  const text = await response.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error('Respons server bukan JSON valid. Pastikan Web App GAS diakses dengan izin "Anyone".');
  }
}

export async function verifyToken(token: string): Promise<AuthResponse> {
  if (IS_DEMO_MODE) {
    await new Promise((r) => setTimeout(r, 250));
    return validateDemoToken(token);
  }

  return postToGas<AuthResponse>({
    action: 'verifyToken',
    token,
  });
}

export async function fetchDashboard(
  token: string,
): Promise<{ ok: boolean; data?: DashboardData; error?: string; locked?: boolean }> {
  if (IS_DEMO_MODE) {
    await new Promise((r) => setTimeout(r, 200));
    const auth = validateDemoToken(token);
    if (!auth.ok) {
      return { ok: false, error: auth.error, locked: auth.locked };
    }
    const { transactions, riskRef } = loadDemoState();
    return {
      ok: true,
      data: buildMockDashboard(transactions, riskRef),
    };
  }

  return postToGas<{ ok: boolean; data?: DashboardData; error?: string; locked?: boolean }>({
    action: 'getDashboard',
    token,
  });
}

export async function addTransaction(
  token: string,
  payload: NewTransactionPayload,
): Promise<{
  ok: boolean;
  transaction?: Transaction;
  syncInfo?: SyncInfo;
  dashboard?: DashboardData;
  error?: string;
}> {
  if (IS_DEMO_MODE) {
    await new Promise((r) => setTimeout(r, 350));
    const auth = validateDemoToken(token);
    if (!auth.ok) {
      return { ok: false, error: auth.error };
    }

    const { transactions, riskRef } = loadDemoState();
    const maxNum = transactions.reduce((max, t) => {
      const m = t.id.match(/^TX-(\d+)$/i);
      return m ? Math.max(max, parseInt(m[1], 10)) : max;
    }, 0);
    const nextId = `TX-${String(maxNum + 1).padStart(3, '0')}`;

    const existedBefore = transactions.some(
      (t) => t.asset.trim().toLowerCase() === payload.asset.trim().toLowerCase(),
    );

    const newTx: Transaction = {
      id: nextId,
      ...payload,
      totalIdr: payload.totalIdr > 0 ? payload.totalIdr : payload.unit * payload.hargaIdr,
    };

    const updated = [...transactions, newTx];
    saveDemoState(updated, riskRef);

    return {
      ok: true,
      transaction: newTx,
      syncInfo: {
        synced: true,
        createdNewBlock: !existedBefore,
        blockHeader: `Series ${newTx.asset}`,
      },
      dashboard: buildMockDashboard(updated, riskRef),
    };
  }

  return postToGas({
    action: 'addTransaction',
    token,
    payload,
  });
}

export async function addRiskCategory(
  token: string,
  payload: NewRiskCategoryPayload,
): Promise<{
  ok: boolean;
  riskRef?: RiskCategory[];
  error?: string;
}> {
  if (IS_DEMO_MODE) {
    await new Promise((r) => setTimeout(r, 250));
    const auth = validateDemoToken(token);
    if (!auth.ok) {
      return { ok: false, error: auth.error };
    }

    const { transactions, riskRef } = loadDemoState();
    const exists = riskRef.some(
      (r) => r.kategori.trim().toLowerCase() === payload.kategori.trim().toLowerCase(),
    );
    if (exists) {
      return { ok: false, error: `Kategori "${payload.kategori}" sudah ada.` };
    }

    const updatedRisk = [...riskRef, payload];
    saveDemoState(transactions, updatedRisk);
    return {
      ok: true,
      riskRef: updatedRisk,
    };
  }

  return postToGas({
    action: 'addRiskCategory',
    token,
    payload,
  });
}
