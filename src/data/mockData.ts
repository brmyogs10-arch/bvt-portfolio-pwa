import type { DashboardData, RiskCategory, Transaction } from '../types/portfolio';
import { computePortfolioFromTransactions } from '../utils/format';

export const DEFAULT_RISK_REF: RiskCategory[] = [
  {
    kategori: 'Cash / Stablecoin',
    peran: 'Safe / Beta',
    contohAset: 'IDR, USDT, USDC',
    riskScore: 5,
  },
  {
    kategori: 'Komoditas / Emas',
    peran: 'Safe / Beta',
    contohAset: 'XAUT, Emas',
    riskScore: 25,
  },
  {
    kategori: 'Forex Major',
    peran: 'Safe / Beta',
    contohAset: 'EUR/USD, USD/JPY',
    riskScore: 40,
  },
  {
    kategori: 'Saham Bluechip',
    peran: 'Safe / Beta',
    contohAset: 'BBCA, BMRI, AAPL',
    riskScore: 50,
  },
  {
    kategori: 'Saham Growth / Forex Minor',
    peran: 'High Risk / Alpha',
    contohAset: 'Tech Growth, GBP/JPY',
    riskScore: 65,
  },
  {
    kategori: 'Crypto Large Cap',
    peran: 'High Risk / Alpha',
    contohAset: 'BTC, ETH, SOL',
    riskScore: 75,
  },
  {
    kategori: 'Altcoin Mid/Small Cap',
    peran: 'High Risk / Alpha',
    contohAset: 'SUI, LINK, ARB',
    riskScore: 85,
  },
  {
    kategori: 'Memecoin / Micro Cap',
    peran: 'High Risk / Alpha',
    contohAset: 'PENGU, PEPE, WIF',
    riskScore: 95,
  },
];

export const INITIAL_MOCK_TRANSACTIONS: Transaction[] = [
  {
    id: 'TX-001',
    tanggal: '2026-01-12',
    asset: 'BTC',
    kategori: 'Crypto Large Cap',
    marketType: 'Crypto',
    platform: 'Pintu',
    unit: 0.0052,
    hargaIdr: 1520000000,
    totalIdr: 7904000,
    catatan: 'DCA Series 1 Bitcoin',
  },
  {
    id: 'TX-002',
    tanggal: '2026-01-20',
    asset: 'XAUT',
    kategori: 'Komoditas / Emas',
    marketType: 'Komoditas',
    platform: 'Pintu',
    unit: 0.145,
    hargaIdr: 44800000,
    totalIdr: 6496000,
    catatan: 'Lindung nilai emas digital',
  },
  {
    id: 'TX-003',
    tanggal: '2026-02-02',
    asset: 'Pengu',
    kategori: 'Memecoin / Micro Cap',
    marketType: 'Crypto',
    platform: 'Binance',
    unit: 6500,
    hargaIdr: 410,
    totalIdr: 2665000,
    catatan: 'Alokasi alpha kecil',
  },
  {
    id: 'TX-004',
    tanggal: '2026-02-18',
    asset: 'BTC',
    kategori: 'Crypto Large Cap',
    marketType: 'Crypto',
    platform: 'Pintu',
    unit: 0.0038,
    hargaIdr: 1580000000,
    totalIdr: 6004000,
    catatan: 'DCA Series 2 Bitcoin',
  },
  {
    id: 'TX-005',
    tanggal: '2026-03-01',
    asset: 'XAUT',
    kategori: 'Komoditas / Emas',
    marketType: 'Komoditas',
    platform: 'Pintu',
    unit: 0.11,
    hargaIdr: 46200000,
    totalIdr: 5082000,
    catatan: 'Akumulasi Safe / Beta',
  },
];

export function buildMockDashboard(
  transactions: Transaction[],
  riskRef: RiskCategory[],
): DashboardData {
  const { summary, assets } = computePortfolioFromTransactions(transactions, riskRef);
  return {
    summary,
    assets,
    transactions: [...transactions].reverse(),
    riskRef,
    usdRate: 16250,
    updatedAt: new Date().toISOString(),
  };
}
