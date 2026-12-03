import type { AssetSummary, PortfolioSummary, RiskCategory, Transaction } from '../types/portfolio';

export const ASSET_COLORS = [
  '#2563EB', // Blue 600
  '#10B981', // Emerald 500
  '#F59E0B', // Amber 500
  '#8B5CF6', // Violet 500
  '#EC4899', // Pink 500
  '#06B6D4', // Cyan 500
  '#F97316', // Orange 500
  '#14B8A6', // Teal 500
  '#6366F1', // Indigo 500
  '#84CC16', // Lime 500
];

export function formatIDR(amount: number, hideBalance = false): string {
  if (hideBalance) {
    return 'Rp •••••••';
  }
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Math.round(safe));
}

export function formatNumber(value: number, maxFractionDigits = 6): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: maxFractionDigits,
  }).format(safe);
}

export function formatPercent(value: number, fractionDigits = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toFixed(fractionDigits)}%`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface RiskLevelMeta {
  label: string;
  hex: string;
  badgeClass: string;
  dotClass: string;
  barClass: string;
}

export function getRiskLevel(score: number): RiskLevelMeta {
  const s = Number.isFinite(score) ? score : 0;
  if (s <= 20) {
    return {
      label: 'Very Low Risk',
      hex: '#10B981',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      dotClass: 'bg-emerald-500',
      barClass: 'bg-emerald-500',
    };
  }
  if (s <= 40) {
    return {
      label: 'Low Risk',
      hex: '#22C55E',
      badgeClass: 'bg-green-50 text-green-700 border-green-200',
      dotClass: 'bg-green-500',
      barClass: 'bg-green-500',
    };
  }
  if (s <= 55) {
    return {
      label: 'Moderate Risk',
      hex: '#EAB308',
      badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
      dotClass: 'bg-amber-500',
      barClass: 'bg-amber-500',
    };
  }
  if (s <= 70) {
    return {
      label: 'High Risk',
      hex: '#F97316',
      badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
      dotClass: 'bg-orange-500',
      barClass: 'bg-orange-500',
    };
  }
  if (s <= 85) {
    return {
      label: 'Very High Risk',
      hex: '#EF4444',
      badgeClass: 'bg-red-50 text-red-700 border-red-200',
      dotClass: 'bg-red-500',
      barClass: 'bg-red-500',
    };
  }
  return {
    label: 'Extreme High Risk',
    hex: '#DC2626',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    dotClass: 'bg-rose-600',
    barClass: 'bg-rose-600',
  };
}

export function roundTo(num: number, decimals = 2): number {
  const factor = Math.pow(10, decimals);
  return Math.round((Number(num) || 0) * factor) / factor;
}

export function computePortfolioFromTransactions(
  transactions: Transaction[],
  riskRef: RiskCategory[],
): { summary: PortfolioSummary; assets: AssetSummary[] } {
  const riskMap = new Map<string, RiskCategory>();
  for (const r of riskRef) {
    riskMap.set(r.kategori.trim().toLowerCase(), r);
  }

  const assetMap = new Map<string, AssetSummary>();
  let grandTotal = 0;

  for (const tx of transactions) {
    const key = tx.asset.trim().toLowerCase();
    if (!key) continue;

    const ref = riskMap.get(tx.kategori.trim().toLowerCase());
    const existing = assetMap.get(key);

    if (!existing) {
      assetMap.set(key, {
        asset: tx.asset.trim(),
        totalIdr: tx.totalIdr,
        bobot: 0,
        riskScore: ref ? ref.riskScore : 50,
        kategori: tx.kategori,
        marketType: tx.marketType,
        platform: tx.platform,
        totalUnit: tx.unit,
        txCount: 1,
      });
    } else {
      existing.totalIdr += tx.totalIdr;
      existing.totalUnit += tx.unit;
      existing.txCount += 1;
      if (tx.kategori) {
        existing.kategori = tx.kategori;
        if (ref) existing.riskScore = ref.riskScore;
      }
      if (tx.marketType) existing.marketType = tx.marketType;
      if (tx.platform) existing.platform = tx.platform;
    }

    grandTotal += tx.totalIdr;
  }

  let weightedRisk = 0;
  let safeWeight = 0;
  let alphaWeight = 0;

  const assets = Array.from(assetMap.values()).map((item) => {
    const weight = grandTotal > 0 ? item.totalIdr / grandTotal : 0;
    weightedRisk += weight * item.riskScore;
    if (item.riskScore <= 50) {
      safeWeight += weight;
    } else {
      alphaWeight += weight;
    }
    return {
      ...item,
      bobot: roundTo(weight * 100, 2),
    };
  });

  assets.sort((a, b) => b.totalIdr - a.totalIdr);

  const portfolioRiskScore = roundTo(weightedRisk, 2);

  return {
    assets,
    summary: {
      totalPortfolioIdr: roundTo(grandTotal, 2),
      portfolioRiskScore,
      riskLevel: getRiskLevel(portfolioRiskScore).label,
      safeBetaPercent: roundTo(safeWeight * 100, 2),
      highRiskAlphaPercent: roundTo(alphaWeight * 100, 2),
      assetCount: assets.length,
      transactionCount: transactions.length,
    },
  };
}

export interface ProjectedRiskResult {
  currentScore: number;
  projectedScore: number;
  deltaScore: number;
  projectedLevel: RiskLevelMeta;
  projectedSafeBeta: number;
  projectedHighRiskAlpha: number;
  projectedTotalIdr: number;
}

export function calculateProjectedRisk(
  currentSummary: PortfolioSummary,
  currentAssets: AssetSummary[],
  riskRef: RiskCategory[],
  draft: { asset: string; kategori: string; totalIdr: number },
): ProjectedRiskResult {
  const addIdr = Number.isFinite(draft.totalIdr) && draft.totalIdr > 0 ? draft.totalIdr : 0;
  const matchedCat = riskRef.find(
    (r) => r.kategori.trim().toLowerCase() === draft.kategori.trim().toLowerCase(),
  );
  const draftRiskScore = matchedCat ? matchedCat.riskScore : 50;

  if (addIdr <= 0 || !draft.asset.trim()) {
    return {
      currentScore: currentSummary.portfolioRiskScore,
      projectedScore: currentSummary.portfolioRiskScore,
      deltaScore: 0,
      projectedLevel: getRiskLevel(currentSummary.portfolioRiskScore),
      projectedSafeBeta: currentSummary.safeBetaPercent,
      projectedHighRiskAlpha: currentSummary.highRiskAlphaPercent,
      projectedTotalIdr: currentSummary.totalPortfolioIdr,
    };
  }

  const simulated = currentAssets.map((a) => ({
    key: a.asset.trim().toLowerCase(),
    totalIdr: a.totalIdr,
    riskScore: a.riskScore,
  }));

  const draftKey = draft.asset.trim().toLowerCase();
  const existing = simulated.find((a) => a.key === draftKey);
  if (existing) {
    existing.totalIdr += addIdr;
    existing.riskScore = draftRiskScore;
  } else {
    simulated.push({
      key: draftKey,
      totalIdr: addIdr,
      riskScore: draftRiskScore,
    });
  }

  const totalIdr = simulated.reduce((acc, item) => acc + item.totalIdr, 0);
  let weighted = 0;
  let safeW = 0;
  let alphaW = 0;

  for (const item of simulated) {
    const w = totalIdr > 0 ? item.totalIdr / totalIdr : 0;
    weighted += w * item.riskScore;
    if (item.riskScore <= 50) safeW += w;
    else alphaW += w;
  }

  const projectedScore = roundTo(weighted, 2);
  const deltaScore = roundTo(projectedScore - currentSummary.portfolioRiskScore, 2);

  return {
    currentScore: currentSummary.portfolioRiskScore,
    projectedScore,
    deltaScore,
    projectedLevel: getRiskLevel(projectedScore),
    projectedSafeBeta: roundTo(safeW * 100, 2),
    projectedHighRiskAlpha: roundTo(alphaW * 100, 2),
    projectedTotalIdr: roundTo(totalIdr, 2),
  };
}
