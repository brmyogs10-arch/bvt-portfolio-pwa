# BVT Investment Portfolio PWA (`bvt-portfolio-pwa`)

Aplikasi web progresif (**Progressive Web App / PWA**) berbasis **Hybrid Architecture (100% Zero-Cost)** untuk memantau, menganalisis risiko, dan mencatat transaksi portofolio investasi yang terhubung langsung ke workbook Google Sheets **`BVT's Finance`**.

---

## Arsitektur Sistem (100% Gratis)

- **Database & Calculation Engine:** Google Sheets workbook **`BVT's Finance`** (`Risk_Ref`, `PWA_Database`, `PWA_Summary`, `Investment Portfolio`).
- **Serverless API Bridge:** Google Apps Script Web App (`gas/Code.gs`) dengan sinkronisasi otomatis **1x input → 3 tab** (`PWA_Database`, `PWA_Summary`, `Investment Portfolio`).
- **Frontend Mobile-First PWA:** React + TypeScript + Vite + Tailwind CSS + `vite-plugin-pwa` (Light Theme minimalis, installable di Android).
- **Keamanan 3 Lapis:**
  1. Server-side token validation via Google Apps Script `PropertiesService` (`PWA_ACCESS_TOKEN`) + brute-force lockout via `CacheService` (maksimal 5x salah → kunci 10 menit).
  2. PWA Lock Screen dengan penyimpanan token eksklusif di `sessionStorage` + Auto-Lock 15 menit tidak aktif + tombol **Lock Sekarang**.
  3. Privacy Mode (toggle ikon mata) untuk menyamarkan seluruh nominal Rupiah (`Rp •••••••`) tanpa menyembunyikan Risk Gauge dan persentase alokasi.

---

## Struktur Proyek

```text
bvt-portfolio-pwa/
├── gas/
│   ├── Code.gs                 # Backend Google Apps Script (doGet/doPost + 3-tab auto-sync)
│   └── README_GAS_SETUP.md     # Panduan lengkap pemasangan GAS di BVT's Finance
├── public/
│   ├── favicon.svg
│   ├── pwa-192x192.png
│   ├── pwa-512x512.png
│   └── apple-touch-icon.png
├── src/
│   ├── components/             # LockScreen, Header, BottomNav, RiskGauge, DonutChart, Views
│   ├── data/                   # Mock data lokal (Demo Mode saat VITE_GAS_API_URL kosong)
│   ├── hooks/                  # useAuthSession (sessionStorage + 15m auto-lock)
│   ├── services/               # Client API GAS (CORS-safe text/plain POST)
│   ├── types/                  # TypeScript schema portofolio
│   └── utils/                  # Formatter IDR, Risk Level, Live Risk Projection
├── .env.example                # Template environment variable (jangan commit .env asli)
├── netlify.toml                # Konfigurasi deploy gratis di Netlify
├── .github/workflows/          # Workflow deploy gratis di GitHub Pages
├── GEMINI.md                   # Aturan kerja lokal & global BVT Workspace
└── README.md
```

---

## Menjalankan Secara Lokal

1. Instal dependensi:
   ```bash
   npm install
   ```
2. Salin `.env.example` menjadi `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
   - Jika `VITE_GAS_API_URL` dibiarkan kosong, aplikasi otomatis berjalan dalam **Mode Demo (Lokal)** menggunakan mock data (`PIN Demo: 1234`).
   - Untuk terhubung ke Google Sheets **`BVT's Finance`**, ikuti panduan di [`gas/README_GAS_SETUP.md`](./gas/README_GAS_SETUP.md) lalu isi `VITE_GAS_API_URL` dengan URL Web App GAS Anda.
3. Jalankan dev server:
   ```bash
   npm run dev
   ```
4. Build produksi:
   ```bash
   npm run build
   ```

---

## Hosting Gratis (Zero-Cost)

- **Netlify (Direkomendasikan):** Hubungkan repositori ini ke Netlify (`netlify.toml` sudah tersedia) dan tambahkan environment variable `VITE_GAS_API_URL` di *Site Configuration > Environment variables*.
- **GitHub Pages:** Aktifkan GitHub Pages dengan source *GitHub Actions* dan tambahkan repository secret `VITE_GAS_API_URL`.
