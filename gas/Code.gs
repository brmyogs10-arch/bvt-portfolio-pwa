/**
 * ============================================================================
 * BVT Investment Portfolio PWA — Google Apps Script Web App Backend
 * Target Workbook : BVT's Finance (Google Sheets)
 * Arsitektur      : 100% Free / Zero-Cost Serverless API Bridge
 *
 * Fitur Utama:
 * 1. Keamanan Server-Side: Token disimpan di Script Properties (`PWA_ACCESS_TOKEN`)
 *    + Rate Limit Brute-Force via CacheService (maks 5x gagal -> kunci 10 menit).
 * 2. Single-Input 3-Tab Auto-Sync (`addTransaction`):
 *    - LockService.getScriptLock() mencegah race-condition & duplikasi.
 *    - Append transaksi ke `PWA_Database` (auto-increment ID `TX-XXX`).
 *    - Refresh formula dinamis di `PWA_Summary`.
 *    - Sinkronisasi blok historis & ringkasan risiko di `Investment Portfolio`
 *      (otomatis membuat blok baru di kanan jika aset baru belum memiliki blok).
 * 3. Dinamis & Extensible: `addRiskCategory` menambah kategori baru ke `Risk_Ref`.
 * ============================================================================
 */

var CONFIG = {
  SHEETS: {
    RISK_REF: 'Risk_Ref',
    DATABASE: 'PWA_Database',
    SUMMARY: 'PWA_Summary',
    PORTFOLIO: 'Investment Portfolio',
  },
  PROP_ACCESS_TOKEN: 'PWA_ACCESS_TOKEN',
  PROP_DEFAULT_USD_RATE: 'DEFAULT_USD_IDR_RATE',
  FALLBACK_USD_RATE: 16000,
  AUTH: {
    MAX_FAILED_ATTEMPTS: 5,
    LOCKOUT_SECONDS: 600, // 10 menit
    CACHE_KEY_FAILS: 'BVT_AUTH_FAIL_COUNT',
    CACHE_KEY_LOCKED: 'BVT_AUTH_LOCKED_UNTIL',
  },
  PORTFOLIO_LAYOUT: {
    META_ROW: 3,
    HEADER_ROW: 4,
    SERIES_START_ROW: 5,
    SERIES_END_ROW: 54, // Series 1..50
    FOOTER_SCAN_START: 55,
    FOOTER_SCAN_END: 110,
  },
  // Mapping alias untuk pencocokan nama aset ke header "Series <Nama>" di Investment Portfolio
  ASSET_ALIASES: {
    BTC: ['bitcoin', 'btc'],
    BITCOIN: ['bitcoin', 'btc'],
    ETH: ['ethereum', 'eth'],
    ETHEREUM: ['ethereum', 'eth'],
    SOL: ['solana', 'sol'],
    SOLANA: ['solana', 'sol'],
    XAUT: ['xaut', 'tether gold', 'gold'],
    PENGU: ['pengu', 'pudgy penguins'],
    USDT: ['usdt', 'tether'],
    USDC: ['usdc', 'usd coin'],
  },
};

var DEFAULT_RISK_REF_ROWS = [
  ['Cash / Stablecoin', 'Safe / Beta', 'IDR, USDT, USDC', 5],
  ['Komoditas / Emas', 'Safe / Beta', 'XAUT, Emas', 25],
  ['Forex Major', 'Safe / Beta', 'EUR/USD, USD/JPY', 40],
  ['Saham Bluechip', 'Safe / Beta', 'BBCA, BMRI, AAPL', 50],
  ['Saham Growth / Forex Minor', 'High Risk / Alpha', 'Tech Growth, GBP/JPY', 65],
  ['Crypto Large Cap', 'High Risk / Alpha', 'BTC, ETH, SOL', 75],
  ['Altcoin Mid/Small Cap', 'High Risk / Alpha', 'SUI, LINK, ARB', 85],
  ['Memecoin / Micro Cap', 'High Risk / Alpha', 'PENGU, PEPE, WIF', 95],
];

/* ============================================================================
 * HTTP ENTRYPOINTS (doGet & doPost)
 * ============================================================================ */

function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var token = params.token || '';
    var action = params.action || 'getDashboard';

    var auth = validateToken_(token);
    if (!auth.ok) {
      return jsonResponse_(auth);
    }

    if (action === 'verifyToken') {
      return jsonResponse_({ ok: true, valid: true });
    }

    if (action === 'getDashboard') {
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      return jsonResponse_({
        ok: true,
        data: getDashboardData_(ss),
      });
    }

    return jsonResponse_({ ok: false, error: 'Unknown action: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

function doPost(e) {
  try {
    var rawBody = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var body;
    try {
      body = JSON.parse(rawBody);
    } catch (parseErr) {
      return jsonResponse_({ ok: false, error: 'Invalid JSON payload' });
    }

    var token = body.token || '';
    var action = body.action || '';

    var auth = validateToken_(token);
    if (!auth.ok) {
      return jsonResponse_(auth);
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === 'verifyToken') {
      return jsonResponse_({ ok: true, valid: true });
    }

    if (action === 'getDashboard') {
      return jsonResponse_({
        ok: true,
        data: getDashboardData_(ss),
      });
    }

    if (action === 'addTransaction') {
      return withScriptLock_(function () {
        var result = addTransaction_(ss, body.payload || {});
        return jsonResponse_(result);
      });
    }

    if (action === 'addRiskCategory') {
      return withScriptLock_(function () {
        var result = addRiskCategory_(ss, body.payload || {});
        return jsonResponse_(result);
      });
    }

    return jsonResponse_({ ok: false, error: 'Unknown action: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

/* ============================================================================
 * SECURITY LAYER: SCRIPT PROPERTIES + BRUTE-FORCE RATE LIMIT (CACHESERVICE)
 * ============================================================================ */

function validateToken_(providedToken) {
  var cache = CacheService.getScriptCache();
  var lockedUntil = cache.get(CONFIG.AUTH.CACHE_KEY_LOCKED);

  if (lockedUntil) {
    var remainingSec = Math.max(1, Math.ceil((Number(lockedUntil) - Date.now()) / 1000));
    return {
      ok: false,
      error: 'Terlalu banyak percobaan gagal. Terkunci sementara (' + Math.ceil(remainingSec / 60) + ' menit).',
      locked: true,
      retryAfterSeconds: remainingSec,
    };
  }

  var expectedToken = PropertiesService.getScriptProperties().getProperty(CONFIG.PROP_ACCESS_TOKEN);
  if (!expectedToken) {
    return {
      ok: false,
      error: 'PWA_ACCESS_TOKEN belum dikonfigurasi di Script Properties Google Apps Script.',
    };
  }

  var candidate = String(providedToken || '').trim();
  if (!candidate || !constantTimeEquals_(candidate, String(expectedToken).trim())) {
    var currentFails = Number(cache.get(CONFIG.AUTH.CACHE_KEY_FAILS) || '0') + 1;
    cache.put(CONFIG.AUTH.CACHE_KEY_FAILS, String(currentFails), CONFIG.AUTH.LOCKOUT_SECONDS);

    if (currentFails >= CONFIG.AUTH.MAX_FAILED_ATTEMPTS) {
      var lockExpiryMs = Date.now() + CONFIG.AUTH.LOCKOUT_SECONDS * 1000;
      cache.put(CONFIG.AUTH.CACHE_KEY_LOCKED, String(lockExpiryMs), CONFIG.AUTH.LOCKOUT_SECONDS);
      cache.remove(CONFIG.AUTH.CACHE_KEY_FAILS);
      return {
        ok: false,
        error: 'Unauthorized',
        locked: true,
        retryAfterSeconds: CONFIG.AUTH.LOCKOUT_SECONDS,
      };
    }

    return {
      ok: false,
      error: 'Unauthorized',
      attemptsRemaining: CONFIG.AUTH.MAX_FAILED_ATTEMPTS - currentFails,
    };
  }

  // Valid -> reset counter gagal
  cache.remove(CONFIG.AUTH.CACHE_KEY_FAILS);
  return { ok: true };
}

function constantTimeEquals_(a, b) {
  var lenA = a.length;
  var lenB = b.length;
  var maxLen = Math.max(lenA, lenB);
  var diff = lenA ^ lenB;
  for (var i = 0; i < maxLen; i++) {
    var codeA = i < lenA ? a.charCodeAt(i) : 0;
    var codeB = i < lenB ? b.charCodeAt(i) : 0;
    diff |= codeA ^ codeB;
  }
  return diff === 0;
}

function withScriptLock_(fn) {
  var lock = LockService.getScriptLock();
  var acquired = lock.tryLock(15000);
  if (!acquired) {
    return jsonResponse_({
      ok: false,
      error: 'Server sedang sibuk memproses transaksi lain. Silakan coba lagi beberapa detik.',
    });
  }
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

/* ============================================================================
 * INITIALIZATION HELPER (Jalankan 1x Manual di Editor Apps Script Jika Perlu)
 * ============================================================================ */

function setupPWASheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. Risk_Ref
  var riskSheet = ss.getSheetByName(CONFIG.SHEETS.RISK_REF);
  if (!riskSheet) {
    riskSheet = ss.insertSheet(CONFIG.SHEETS.RISK_REF);
  }
  if (riskSheet.getLastRow() === 0) {
    riskSheet.getRange(1, 1, 1, 4).setValues([
      ['Kategori', 'Peran (Beta / Alpha)', 'Contoh Aset', 'Risk Score'],
    ]).setFontWeight('bold');
    riskSheet.getRange(2, 1, DEFAULT_RISK_REF_ROWS.length, 4).setValues(DEFAULT_RISK_REF_ROWS);
  }

  // 2. PWA_Database
  var dbSheet = ss.getSheetByName(CONFIG.SHEETS.DATABASE);
  if (!dbSheet) {
    dbSheet = ss.insertSheet(CONFIG.SHEETS.DATABASE);
  }
  if (dbSheet.getLastRow() === 0) {
    dbSheet.getRange(1, 1, 1, 10).setValues([[
      'ID',
      'Tanggal',
      'Asset',
      'Kategori',
      'Market_Type',
      'Platform',
      'Unit',
      'Harga_IDR',
      'Total_IDR',
      'Catatan',
    ]]).setFontWeight('bold');
  }

  // 3. PWA_Summary
  refreshSummary_(ss);
  SpreadsheetApp.flush();
}

/* ============================================================================
 * READ DASHBOARD DATA (Risk_Ref + PWA_Database + PWA_Summary + USD Rate)
 * ============================================================================ */

function getDashboardData_(ss) {
  var riskRef = readRiskRef_(ss);
  var transactions = readTransactions_(ss);
  var usdRate = readUsdIdrRate_(ss);

  // Bangun peta skor risiko per kategori
  var riskMap = {};
  for (var i = 0; i < riskRef.length; i++) {
    riskMap[normalizeKey_(riskRef[i].kategori)] = riskRef[i];
  }

  // Agregasi per aset dari PWA_Database sebagai sumber kebenaran yang konsisten
  var assetMap = {};
  var grandTotal = 0;

  for (var t = 0; t < transactions.length; t++) {
    var tx = transactions[t];
    var assetKey = normalizeKey_(tx.asset);
    if (!assetKey) continue;

    if (!assetMap[assetKey]) {
      var refInfo = riskMap[normalizeKey_(tx.kategori)];
      assetMap[assetKey] = {
        asset: tx.asset,
        totalIdr: 0,
        bobot: 0,
        riskScore: refInfo ? refInfo.riskScore : 50,
        kategori: tx.kategori,
        marketType: tx.marketType,
        platform: tx.platform,
        totalUnit: 0,
        txCount: 0,
      };
    }

    assetMap[assetKey].totalIdr += tx.totalIdr;
    assetMap[assetKey].totalUnit += tx.unit;
    assetMap[assetKey].txCount += 1;
    // Update metadata terbaru dari transaksi terakhir
    if (tx.kategori) {
      assetMap[assetKey].kategori = tx.kategori;
      var latestRef = riskMap[normalizeKey_(tx.kategori)];
      if (latestRef) assetMap[assetKey].riskScore = latestRef.riskScore;
    }
    if (tx.marketType) assetMap[assetKey].marketType = tx.marketType;
    if (tx.platform) assetMap[assetKey].platform = tx.platform;

    grandTotal += tx.totalIdr;
  }

  var assets = [];
  var weightedRiskSum = 0;
  var safeBetaWeight = 0;
  var highRiskAlphaWeight = 0;

  var keys = Object.keys(assetMap);
  for (var k = 0; k < keys.length; k++) {
    var item = assetMap[keys[k]];
    var weight = grandTotal > 0 ? (item.totalIdr / grandTotal) : 0;
    item.bobot = roundNumber_(weight * 100, 2);
    weightedRiskSum += weight * item.riskScore;
    if (item.riskScore <= 50) {
      safeBetaWeight += weight;
    } else {
      highRiskAlphaWeight += weight;
    }
    assets.push(item);
  }

  assets.sort(function (a, b) {
    return b.totalIdr - a.totalIdr;
  });

  var portfolioRiskScore = roundNumber_(weightedRiskSum, 2);
  var summary = {
    totalPortfolioIdr: roundNumber_(grandTotal, 2),
    portfolioRiskScore: portfolioRiskScore,
    riskLevel: classifyRiskLevel_(portfolioRiskScore),
    safeBetaPercent: roundNumber_(safeBetaWeight * 100, 2),
    highRiskAlphaPercent: roundNumber_(highRiskAlphaWeight * 100, 2),
    assetCount: assets.length,
    transactionCount: transactions.length,
  };

  return {
    summary: summary,
    assets: assets,
    transactions: transactions.slice().reverse(), // Terbaru di atas
    riskRef: riskRef,
    usdRate: usdRate,
    updatedAt: new Date().toISOString(),
  };
}

function readRiskRef_(ss) {
  var sheet = ss.getSheetByName(CONFIG.SHEETS.RISK_REF);
  if (!sheet || sheet.getLastRow() < 2) {
    return DEFAULT_RISK_REF_ROWS.map(function (r) {
      return {
        kategori: r[0],
        peran: r[1],
        contohAset: r[2],
        riskScore: Number(r[3]),
      };
    });
  }

  var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 4).getValues();
  var list = [];
  for (var i = 0; i < values.length; i++) {
    var kategori = String(values[i][0] || '').trim();
    if (!kategori) continue;
    list.push({
      kategori: kategori,
      peran: String(values[i][1] || '').trim(),
      contohAset: String(values[i][2] || '').trim(),
      riskScore: toNumber_(values[i][3]),
    });
  }
  return list;
}

function readTransactions_(ss) {
  var sheet = ss.getSheetByName(CONFIG.SHEETS.DATABASE);
  if (!sheet || sheet.getLastRow() < 2) {
    return [];
  }

  var tz = ss.getSpreadsheetTimeZone() || 'Asia/Jakarta';
  var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 10).getValues();
  var list = [];

  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var id = String(row[0] || '').trim();
    var asset = String(row[2] || '').trim();
    if (!id && !asset) continue;

    var rawDate = row[1];
    var tanggal = '';
    if (rawDate instanceof Date) {
      tanggal = Utilities.formatDate(rawDate, tz, 'yyyy-MM-dd');
    } else {
      tanggal = String(rawDate || '').trim();
    }

    var unit = toNumber_(row[6]);
    var hargaIdr = toNumber_(row[7]);
    var totalIdr = toNumber_(row[8]);
    if (!totalIdr && unit && hargaIdr) {
      totalIdr = unit * hargaIdr;
    }

    list.push({
      id: id,
      tanggal: tanggal,
      asset: asset,
      kategori: String(row[3] || '').trim(),
      marketType: String(row[4] || '').trim(),
      platform: String(row[5] || '').trim(),
      unit: unit,
      hargaIdr: hargaIdr,
      totalIdr: totalIdr,
      catatan: String(row[9] || '').trim(),
    });
  }

  return list;
}

/* ============================================================================
 * WRITE TRANSACTION: 1x INPUT -> 3-TAB AUTO-SYNC
 * ============================================================================ */

function addTransaction_(ss, payload) {
  var tanggal = String(payload.tanggal || '').trim() ||
    Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone() || 'Asia/Jakarta', 'yyyy-MM-dd');
  var asset = String(payload.asset || '').trim();
  var kategori = String(payload.kategori || '').trim();
  var marketType = String(payload.marketType || '').trim() || 'Crypto';
  var platform = String(payload.platform || '').trim() || '-';
  var unit = toNumber_(payload.unit);
  var hargaIdr = toNumber_(payload.hargaIdr);
  var totalIdr = toNumber_(payload.totalIdr);
  var catatan = String(payload.catatan || '').trim();

  if (!asset) {
    return { ok: false, error: 'Nama Asset wajib diisi.' };
  }
  if (!kategori) {
    return { ok: false, error: 'Kategori risiko wajib dipilih.' };
  }
  if (unit <= 0) {
    return { ok: false, error: 'Unit harus lebih besar dari 0.' };
  }
  if (hargaIdr <= 0 && totalIdr <= 0) {
    return { ok: false, error: 'Harga IDR atau Total IDR harus lebih besar dari 0.' };
  }

  if (totalIdr <= 0) {
    totalIdr = unit * hargaIdr;
  } else if (hargaIdr <= 0) {
    hargaIdr = totalIdr / unit;
  }

  // Pastikan tab PWA_Database ada
  var dbSheet = ss.getSheetByName(CONFIG.SHEETS.DATABASE);
  if (!dbSheet) {
    setupPWASheets();
    dbSheet = ss.getSheetByName(CONFIG.SHEETS.DATABASE);
  }

  // 1. Generate ID TX-XXX auto-increment dan append ke PWA_Database
  var nextId = generateNextTxId_(dbSheet);
  var newRow = [
    nextId,
    tanggal,
    asset,
    kategori,
    marketType,
    platform,
    unit,
    hargaIdr,
    totalIdr,
    catatan,
  ];
  dbSheet.appendRow(newRow);

  var tx = {
    id: nextId,
    tanggal: tanggal,
    asset: asset,
    kategori: kategori,
    marketType: marketType,
    platform: platform,
    unit: unit,
    hargaIdr: hargaIdr,
    totalIdr: totalIdr,
    catatan: catatan,
  };

  // 2. Auto-Update PWA_Summary (formula dinamis)
  refreshSummary_(ss);
  SpreadsheetApp.flush();

  // Hitung dashboard terbaru untuk sinkronisasi ringkasan risiko ke Investment Portfolio
  var dashboard = getDashboardData_(ss);

  // 3. Auto-Sync ke tab Investment Portfolio
  var syncInfo = syncToInvestmentPortfolio_(ss, tx, dashboard.summary);
  SpreadsheetApp.flush();

  return {
    ok: true,
    transaction: tx,
    syncInfo: syncInfo,
    dashboard: dashboard,
  };
}

function generateNextTxId_(dbSheet) {
  var lastRow = dbSheet.getLastRow();
  if (lastRow < 2) {
    return 'TX-001';
  }
  var ids = dbSheet.getRange(2, 1, lastRow - 1, 1).getValues();
  var maxNum = 0;
  for (var i = 0; i < ids.length; i++) {
    var val = String(ids[i][0] || '').trim();
    var match = val.match(/^TX-(\d+)$/i);
    if (match) {
      var n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  var nextNum = maxNum + 1;
  var padded = String(nextNum);
  while (padded.length < 3) {
    padded = '0' + padded;
  }
  return 'TX-' + padded;
}

/* ============================================================================
 * TAB 2: REFRESH PWA_SUMMARY (Dynamic Spreadsheet Formulas)
 * ============================================================================ */

function refreshSummary_(ss) {
  var sheet = ss.getSheetByName(CONFIG.SHEETS.SUMMARY);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.SHEETS.SUMMARY);
  }

  // KPI Header & Formulas (A1:B5)
  var kpiLabels = [
    ['Total Portfolio (IDR)'],
    ['Portfolio Risk Score'],
    ['Risk Level'],
    ['Safe / Beta Allocation (%)'],
    ['High Risk / Alpha Allocation (%)'],
  ];
  sheet.getRange('A1:A5').setValues(kpiLabels).setFontWeight('bold');

  sheet.getRange('B1').setFormula('=IFERROR(SUM(B8:B), 0)').setNumberFormat('#,##0');
  sheet.getRange('B2').setFormula('=IF(B1=0, 0, IFERROR(SUMPRODUCT(C8:C, D8:D), 0))').setNumberFormat('0.00');
  sheet.getRange('B3').setFormula(
    '=IFS(B2<=20,"Very Low Risk",B2<=40,"Low Risk",B2<=55,"Moderate Risk",B2<=70,"High Risk",B2<=85,"Very High Risk",TRUE,"Extreme High Risk")'
  );
  sheet.getRange('B4').setFormula('=IF(B1=0, 0, IFERROR(SUMIF(D8:D, "<=50", C8:C), 0))').setNumberFormat('0.00%');
  sheet.getRange('B5').setFormula('=IF(B1=0, 0, IFERROR(SUMIF(D8:D, ">50", C8:C), 0))').setNumberFormat('0.00%');

  // Dynamic Asset Table Header (A7:F7)
  sheet.getRange('A7:F7').setValues([[
    'Asset',
    'Total_IDR',
    'Bobot (%)',
    'Risk_Score',
    'Kategori',
    'Total_Unit',
  ]]).setFontWeight('bold');

  // Hitung jumlah aset unik di PWA_Database agar formula baris 8..N selalu sinkron
  var dbSheet = ss.getSheetByName(CONFIG.SHEETS.DATABASE);
  var uniqueAssetsCount = 0;
  if (dbSheet && dbSheet.getLastRow() >= 2) {
    var rawAssets = dbSheet.getRange(2, 3, dbSheet.getLastRow() - 1, 1).getValues();
    var seen = {};
    for (var i = 0; i < rawAssets.length; i++) {
      var a = String(rawAssets[i][0] || '').trim();
      if (a && !seen[a.toLowerCase()]) {
        seen[a.toLowerCase()] = true;
        uniqueAssetsCount++;
      }
    }
  }

  // Bersihkan baris lama pada tabel aset
  var maxClearRows = Math.max(sheet.getLastRow() - 7, 20);
  if (maxClearRows > 0) {
    sheet.getRange(8, 1, maxClearRows, 6).clearContent();
  }

  if (uniqueAssetsCount === 0) {
    return;
  }

  // Kolom A8 menggunakan UNIQUE dinamis dari PWA_Database!C2:C
  sheet.getRange('A8').setFormula('=IFERROR(UNIQUE(FILTER(PWA_Database!C2:C, PWA_Database!C2:C<>"")), "")');

  // Formula baris 8..(7 + uniqueAssetsCount) untuk B..F
  var formulas = [];
  for (var idx = 0; idx < uniqueAssetsCount; idx++) {
    var rowNum = 8 + idx;
    formulas.push([
      '=IF(A' + rowNum + '="","",SUMIF(PWA_Database!$C$2:$C,A' + rowNum + ',PWA_Database!$I$2:$I))',
      '=IF(A' + rowNum + '="","",IF($B$1=0,0,B' + rowNum + '/$B$1))',
      '=IF(A' + rowNum + '="","",IFERROR(INDEX(Risk_Ref!$D$2:$D,MATCH(E' + rowNum + ',Risk_Ref!$A$2:$A,0)),50))',
      '=IF(A' + rowNum + '="","",IFERROR(INDEX(PWA_Database!$D$2:$D,MATCH(A' + rowNum + ',PWA_Database!$C$2:$C,0)),""))',
      '=IF(A' + rowNum + '="","",SUMIF(PWA_Database!$C$2:$C,A' + rowNum + ',PWA_Database!$G$2:$G))',
    ]);
  }

  var targetRange = sheet.getRange(8, 2, uniqueAssetsCount, 5);
  targetRange.setFormulas(formulas);
  sheet.getRange(8, 2, uniqueAssetsCount, 1).setNumberFormat('#,##0');
  sheet.getRange(8, 3, uniqueAssetsCount, 1).setNumberFormat('0.00%');
  sheet.getRange(8, 4, uniqueAssetsCount, 1).setNumberFormat('0');
  sheet.getRange(8, 6, uniqueAssetsCount, 1).setNumberFormat('#,##0.########');
}

/* ============================================================================
 * TAB 3: AUTO-SYNC TO `Investment Portfolio`
 * ============================================================================ */

function syncToInvestmentPortfolio_(ss, tx, summary) {
  var sheet = ss.getSheetByName(CONFIG.SHEETS.PORTFOLIO);
  if (!sheet) {
    return { synced: false, reason: 'Tab "Investment Portfolio" tidak ditemukan.' };
  }

  var layout = CONFIG.PORTFOLIO_LAYOUT;
  var lastCol = Math.max(sheet.getLastColumn(), 20);
  var headerRowValues = sheet.getRange(layout.HEADER_ROW, 1, 1, lastCol).getValues()[0];
  var blocks = parseAssetBlocks_(headerRowValues);
  var usdRate = readUsdIdrRate_(ss);

  var matchedBlock = findMatchingBlock_(blocks, tx.asset);
  var createdNewBlock = false;

  if (!matchedBlock) {
    matchedBlock = createNewAssetBlock_(sheet, headerRowValues, tx);
    createdNewBlock = true;
  }

  // Cari baris kosong pertama di rentang Series 1..50 (baris 5..54) pada kolom Jumlah <Asset>
  var seriesCount = layout.SERIES_END_ROW - layout.SERIES_START_ROW + 1;
  var qtyValues = sheet.getRange(layout.SERIES_START_ROW, matchedBlock.qtyCol, seriesCount, 1).getValues();
  var targetRow = -1;

  for (var i = 0; i < qtyValues.length; i++) {
    var cellVal = qtyValues[i][0];
    if (cellVal === '' || cellVal === null || typeof cellVal === 'undefined') {
      targetRow = layout.SERIES_START_ROW + i;
      break;
    }
  }

  if (targetRow === -1) {
    // Jika 50 seri sudah penuh, tambahkan baris tepat di bawah baris terakhir seri
    targetRow = layout.SERIES_END_ROW + 1;
  }

  // Hitung Total kumulatif (Total baris sebelumnya + Total_IDR)
  var prevTotal = 0;
  if (targetRow > layout.SERIES_START_ROW && matchedBlock.totalCol > 0) {
    prevTotal = toNumber_(sheet.getRange(targetRow - 1, matchedBlock.totalCol).getValue());
  }
  var cumulativeTotal = prevTotal + tx.totalIdr;

  // Tulis nilai ke kolom blok
  if (matchedBlock.qtyCol > 0) {
    sheet.getRange(targetRow, matchedBlock.qtyCol).setValue(tx.unit);
  }
  if (matchedBlock.idrCol > 0) {
    sheet.getRange(targetRow, matchedBlock.idrCol).setValue(tx.totalIdr);
  }
  if (matchedBlock.priceIdrCol > 0) {
    sheet.getRange(targetRow, matchedBlock.priceIdrCol).setValue(tx.hargaIdr);
  }
  if (matchedBlock.priceUsdCol > 0 && usdRate > 0) {
    sheet.getRange(targetRow, matchedBlock.priceUsdCol).setValue(roundNumber_(tx.hargaIdr / usdRate, 4));
  }
  if (matchedBlock.totalCol > 0) {
    sheet.getRange(targetRow, matchedBlock.totalCol).setValue(cumulativeTotal);
  }

  // Sinkronkan ringkasan risiko bagian bawah Investment Portfolio agar konsisten dengan PWA_Summary
  syncPortfolioFooterSummary_(sheet, summary);

  return {
    synced: true,
    createdNewBlock: createdNewBlock,
    blockHeader: matchedBlock.seriesHeader,
    rowWritten: targetRow,
    seriesNumber: targetRow - layout.SERIES_START_ROW + 1,
    usdRateUsed: usdRate,
  };
}

function parseAssetBlocks_(headerRowValues) {
  var blocks = [];
  var col = 0;
  var len = headerRowValues.length;

  while (col < len) {
    var header = String(headerRowValues[col] || '').trim();
    if (/^series\b/i.test(header)) {
      var startCol = col + 1; // 1-based
      var endCol = startCol;
      var block = {
        seriesHeader: header,
        seriesCol: startCol,
        qtyCol: -1,
        idrCol: -1,
        priceIdrCol: -1,
        priceUsdCol: -1,
        totalCol: -1,
        qtyHeader: '',
      };

      var scan = col;
      while (scan < len) {
        var h = String(headerRowValues[scan] || '').trim();
        if (!h && scan > col) {
          break;
        }
        var col1 = scan + 1;
        endCol = col1;
        var lower = h.toLowerCase();

        if (scan > col) {
          if (lower.indexOf('jumlah') === 0 && lower.indexOf('idr') === -1) {
            block.qtyCol = col1;
            block.qtyHeader = h;
          } else if (lower === 'jumlah idr' || (lower.indexOf('jumlah') === 0 && lower.indexOf('idr') !== -1)) {
            block.idrCol = col1;
          } else if (lower.indexOf('harga') === 0 && lower.indexOf('idr') !== -1) {
            block.priceIdrCol = col1;
          } else if (lower.indexOf('harga') === 0 && lower.indexOf('usd') !== -1) {
            block.priceUsdCol = col1;
          } else if (lower === 'total') {
            block.totalCol = col1;
            scan++;
            break;
          }
        }
        scan++;
      }

      block.endCol = endCol;
      blocks.push(block);
      col = scan;
    } else {
      col++;
    }
  }

  return blocks;
}

function findMatchingBlock_(blocks, assetName) {
  var normAsset = normalizeKey_(assetName);
  var upperAsset = String(assetName || '').trim().toUpperCase();
  var candidateNames = [normAsset];

  if (CONFIG.ASSET_ALIASES[upperAsset]) {
    candidateNames = candidateNames.concat(CONFIG.ASSET_ALIASES[upperAsset]);
  }

  for (var i = 0; i < blocks.length; i++) {
    var b = blocks[i];
    var seriesSubject = normalizeKey_(b.seriesHeader.replace(/^series\s+/i, ''));
    var qtySubject = normalizeKey_(b.qtyHeader.replace(/^jumlah\s+/i, ''));

    for (var c = 0; c < candidateNames.length; c++) {
      var cand = normalizeKey_(candidateNames[c]);
      if (!cand) continue;
      if (seriesSubject === cand || qtySubject === cand) {
        return b;
      }
    }
  }

  return null;
}

function createNewAssetBlock_(sheet, headerRowValues, tx) {
  var layout = CONFIG.PORTFOLIO_LAYOUT;

  // Cari kolom terakhir yang terisi di baris 4
  var lastNonEmptyCol = 1;
  for (var i = headerRowValues.length - 1; i >= 0; i--) {
    if (String(headerRowValues[i] || '').trim() !== '') {
      lastNonEmptyCol = i + 1;
      break;
    }
  }

  // Mulai di kanan blok terakhir + 1 kolom pemisah kosong
  var startCol = lastNonEmptyCol === 1 ? 2 : lastNonEmptyCol + 2;

  // Pastikan jumlah kolom sheet mencukupi (6 kolom untuk blok baru)
  var neededCols = startCol + 5;
  if (sheet.getMaxColumns() < neededCols) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), neededCols - sheet.getMaxColumns());
  }

  // Baris 3: Platform & From <Tanggal>
  sheet.getRange(layout.META_ROW, startCol, 1, 2)
    .setValues([[tx.platform || 'Portfolio', 'From ' + tx.tanggal]])
    .setFontWeight('bold');

  // Baris 4: Header Blok 6 Kolom
  var headers = [
    'Series ' + tx.asset,
    'Jumlah ' + tx.asset,
    'Jumlah IDR',
    'Harga IDR',
    'Harga USD',
    'Total',
  ];
  sheet.getRange(layout.HEADER_ROW, startCol, 1, 6)
    .setValues([headers])
    .setFontWeight('bold')
    .setBackground('#F1F5F9');

  // Isi nomor seri 1..50 (baris 5..54)
  var seriesNumbers = [];
  for (var s = 1; s <= 50; s++) {
    seriesNumbers.push([s]);
  }
  sheet.getRange(layout.SERIES_START_ROW, startCol, 50, 1).setValues(seriesNumbers);

  // Format angka standar
  sheet.getRange(layout.SERIES_START_ROW, startCol + 1, 50, 1).setNumberFormat('#,##0.########');
  sheet.getRange(layout.SERIES_START_ROW, startCol + 2, 50, 2).setNumberFormat('#,##0');
  sheet.getRange(layout.SERIES_START_ROW, startCol + 4, 50, 1).setNumberFormat('#,##0.0000');
  sheet.getRange(layout.SERIES_START_ROW, startCol + 5, 50, 1).setNumberFormat('#,##0');

  return {
    seriesHeader: headers[0],
    seriesCol: startCol,
    qtyCol: startCol + 1,
    idrCol: startCol + 2,
    priceIdrCol: startCol + 3,
    priceUsdCol: startCol + 4,
    totalCol: startCol + 5,
    endCol: startCol + 5,
    qtyHeader: headers[1],
  };
}

function readUsdIdrRate_(ss) {
  var sheet = ss.getSheetByName(CONFIG.SHEETS.PORTFOLIO);
  if (sheet) {
    var maxRow = Math.min(sheet.getLastRow(), CONFIG.PORTFOLIO_LAYOUT.FOOTER_SCAN_END);
    var startRow = CONFIG.PORTFOLIO_LAYOUT.FOOTER_SCAN_START;
    if (maxRow >= startRow) {
      var numCols = Math.min(Math.max(sheet.getLastColumn(), 20), 26);
      var grid = sheet.getRange(startRow, 1, maxRow - startRow + 1, numCols).getValues();

      for (var r = 0; r < grid.length; r++) {
        for (var c = 0; c < grid[r].length; c++) {
          var label = String(grid[r][c] || '').trim().toUpperCase();
          if (label === 'USD' || label === 'USDT' || label === 'KURS USD' || label === 'USD/IDR' || label === 'USDT/IDR') {
            // Cek sel sebelah kanan, lalu sel bawahnya
            var rightVal = (c + 1 < grid[r].length) ? toNumber_(grid[r][c + 1]) : 0;
            if (rightVal > 1000) return rightVal;
            var right2Val = (c + 2 < grid[r].length) ? toNumber_(grid[r][c + 2]) : 0;
            if (right2Val > 1000) return right2Val;
            var belowVal = (r + 1 < grid.length) ? toNumber_(grid[r + 1][c]) : 0;
            if (belowVal > 1000) return belowVal;
          }
        }
      }
    }
  }

  var propRate = toNumber_(PropertiesService.getScriptProperties().getProperty(CONFIG.PROP_DEFAULT_USD_RATE));
  return propRate > 1000 ? propRate : CONFIG.FALLBACK_USD_RATE;
}

function syncPortfolioFooterSummary_(sheet, summary) {
  if (!summary) return;
  var startRow = CONFIG.PORTFOLIO_LAYOUT.FOOTER_SCAN_START;
  var maxRow = Math.min(sheet.getLastRow(), CONFIG.PORTFOLIO_LAYOUT.FOOTER_SCAN_END);
  if (maxRow < startRow) return;

  var numCols = Math.min(Math.max(sheet.getLastColumn(), 20), 26);
  var range = sheet.getRange(startRow, 1, maxRow - startRow + 1, numCols);
  var values = range.getValues();
  var formulas = range.getFormulas();

  var labelToValue = {
    'total portfolio (idr)': summary.totalPortfolioIdr,
    'total portfolio': summary.totalPortfolioIdr,
    'portfolio risk score': summary.portfolioRiskScore,
    'risk score': summary.portfolioRiskScore,
    'risk level': summary.riskLevel,
    'safe / beta allocation (%)': summary.safeBetaPercent / 100,
    'safe / beta': summary.safeBetaPercent / 100,
    'high risk / alpha allocation (%)': summary.highRiskAlphaPercent / 100,
    'high risk / alpha': summary.highRiskAlphaPercent / 100,
  };

  for (var r = 0; r < values.length; r++) {
    for (var c = 0; c < values[r].length - 1; c++) {
      var lbl = String(values[r][c] || '').trim().toLowerCase();
      if (Object.prototype.hasOwnProperty.call(labelToValue, lbl)) {
        // Jangan menimpa jika sel target sudah memiliki formula aktif
        var existingFormula = formulas[r][c + 1];
        if (!existingFormula) {
          sheet.getRange(startRow + r, c + 2).setValue(labelToValue[lbl]);
        }
      }
    }
  }
}

/* ============================================================================
 * ADD NEW RISK CATEGORY TO `Risk_Ref`
 * ============================================================================ */

function addRiskCategory_(ss, payload) {
  var kategori = String(payload.kategori || '').trim();
  var peran = String(payload.peran || '').trim();
  var contohAset = String(payload.contohAset || '').trim();
  var riskScore = toNumber_(payload.riskScore);

  if (!kategori) {
    return { ok: false, error: 'Nama kategori risiko wajib diisi.' };
  }
  if (isNaN(riskScore) || riskScore < 0 || riskScore > 100) {
    return { ok: false, error: 'Risk Score harus di antara 0 sampai 100.' };
  }
  if (!peran) {
    peran = riskScore <= 50 ? 'Safe / Beta' : 'High Risk / Alpha';
  }

  var sheet = ss.getSheetByName(CONFIG.SHEETS.RISK_REF);
  if (!sheet) {
    setupPWASheets();
    sheet = ss.getSheetByName(CONFIG.SHEETS.RISK_REF);
  }

  var existing = readRiskRef_(ss);
  var normNew = normalizeKey_(kategori);
  for (var i = 0; i < existing.length; i++) {
    if (normalizeKey_(existing[i].kategori) === normNew) {
      return { ok: false, error: 'Kategori "' + kategori + '" sudah ada di Risk_Ref.' };
    }
  }

  sheet.appendRow([kategori, peran, contohAset || '-', riskScore]);
  SpreadsheetApp.flush();

  return {
    ok: true,
    riskRef: readRiskRef_(ss),
  };
}

/* ============================================================================
 * PUBLIC NAMED HELPERS (Sesuai Spesifikasi: refreshSummary & syncToInvestmentPortfolio)
 * ============================================================================ */

function refreshSummary() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  refreshSummary_(ss);
  SpreadsheetApp.flush();
}

function syncToInvestmentPortfolio(tx) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var dashboard = getDashboardData_(ss);
  var result = syncToInvestmentPortfolio_(ss, tx, dashboard.summary);
  SpreadsheetApp.flush();
  return result;
}

/* ============================================================================
 * UTILITIES
 * ============================================================================ */

function classifyRiskLevel_(score) {
  if (score <= 20) return 'Very Low Risk';
  if (score <= 40) return 'Low Risk';
  if (score <= 55) return 'Moderate Risk';
  if (score <= 70) return 'High Risk';
  if (score <= 85) return 'Very High Risk';
  return 'Extreme High Risk';
}

function normalizeKey_(str) {
  return String(str || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function toNumber_(val) {
  if (typeof val === 'number') {
    return isFinite(val) ? val : 0;
  }
  if (typeof val === 'string') {
    var cleaned = val.replace(/[^0-9.,-]/g, '').trim();
    if (!cleaned) return 0;
    // Tangani format angka Indonesia atau internasional secara aman
    if (cleaned.indexOf(',') !== -1 && cleaned.indexOf('.') !== -1) {
      if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
        cleaned = cleaned.replace(/\./g, '').replace(',', '.');
      } else {
        cleaned = cleaned.replace(/,/g, '');
      }
    } else if (cleaned.indexOf(',') !== -1) {
      var parts = cleaned.split(',');
      if (parts[1] && parts[1].length <= 2) {
        cleaned = cleaned.replace(',', '.');
      } else {
        cleaned = cleaned.replace(/,/g, '');
      }
    }
    var n = parseFloat(cleaned);
    return isFinite(n) ? n : 0;
  }
  return 0;
}

function roundNumber_(num, decimals) {
  var factor = Math.pow(10, decimals || 2);
  return Math.round((Number(num) || 0) * factor) / factor;
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
