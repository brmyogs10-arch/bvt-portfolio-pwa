export interface RiskCategory {
  kategori: string;
  peran: string;
  contohAset: string;
  riskScore: number;
}

export interface Transaction {
  id: string;
  tanggal: string; // YYYY-MM-DD
  asset: string;
  kategori: string;
  marketType: string;
  platform: string;
  unit: number;
  hargaIdr: number;
  totalIdr: number;
  catatan: string;
}

export interface AssetSummary {
  asset: string;
  totalIdr: number;
  bobot: number; // 0 - 100
  riskScore: number; // 0 - 100
  kategori: string;
  marketType: string;
  platform: string;
  totalUnit: number;
  txCount: number;
}

export interface PortfolioSummary {
  totalPortfolioIdr: number;
  portfolioRiskScore: number; // 0 - 100
  riskLevel: string;
  safeBetaPercent: number; // 0 - 100
  highRiskAlphaPercent: number; // 0 - 100
  assetCount: number;
  transactionCount: number;
}

export interface DashboardData {
  summary: PortfolioSummary;
  assets: AssetSummary[];
  transactions: Transaction[];
  riskRef: RiskCategory[];
  usdRate: number;
  updatedAt: string;
}

export interface NewTransactionPayload {
  tanggal: string;
  asset: string;
  kategori: string;
  marketType: string;
  platform: string;
  unit: number;
  hargaIdr: number;
  totalIdr: number;
  catatan: string;
}

export interface NewRiskCategoryPayload {
  kategori: string;
  peran: string;
  contohAset: string;
  riskScore: number;
}

export interface SyncInfo {
  synced: boolean;
  createdNewBlock?: boolean;
  blockHeader?: string;
  rowWritten?: number;
  seriesNumber?: number;
  usdRateUsed?: number;
  reason?: string;
}

export interface AuthResponse {
  ok: boolean;
  valid?: boolean;
  error?: string;
  locked?: boolean;
  retryAfterSeconds?: number;
  attemptsRemaining?: number;
}

export type ActiveTab = 'dashboard' | 'transactions' | 'add' | 'risk';
