# BVT Investment Portfolio PWA (`bvt-portfolio-pwa`)

Aplikasi web progresif (**Progressive Web App / PWA**) berbasis **Hybrid Architecture (100% Gratis / Zero-Cost)** untuk memantau risiko dan mencatat transaksi portofolio investasi yang terhubung langsung ke workbook Google Sheets **`BVT's Finance`** dan di-deploy otomatis ke **GitHub Pages**.

- **URL Live PWA (GitHub Pages):** `https://brmyogs10-arch.github.io/bvt-portfolio-pwa/`

---

## Arsitektur Sistem (100% Gratis — GitHub Pages + Google Sheets)

- **Hosting PWA:** **GitHub Pages** dengan auto-deploy otomatis melalui GitHub Actions (`.github/workflows/deploy.yml`) setiap kali push ke branch `main`.
- **Database & Calculation Engine:** Google Sheets workbook **`BVT's Finance`** (`Risk_Ref`, `PWA_Database`, `PWA_Summary`, `Investment Portfolio`).
- **Serverless API Bridge:** Google Apps Script Web App (`gas/Code.gs`) dengan sinkronisasi otomatis **1x input → 3 tab** (`PWA_Database`, `PWA_Summary`, `Investment Portfolio`).
- **Frontend Mobile-First PWA:** React + TypeScript + Vite + Tailwind CSS + `vite-plugin-pwa` (`base: '/bvt-portfolio-pwa/'`, Light Theme minimalis, installable di Chrome Android).

---

## Keamanan 3 Lapis (Tanpa Hardcode di Git)

1. **Server-Side Auth & Brute-Force Lockout (`gas/Code.gs`):**
   - Secret PIN/Passphrase disimpan hanya di **Script Properties** Google Apps Script (`PWA_ACCESS_TOKEN`), tidak pernah ditulis di kode sumber.
   - Semua permintaan `doGet` (query param `token`) dan `doPost` (`text/plain` JSON body) divalidasi di server dengan *constant-time comparison* dan batas 5x gagal → terkunci otomatis 10 menit via `CacheService`.
   - Fetch frontend tidak mengirim *custom HTTP headers* agar bebas CORS preflight dari GitHub Pages ke `script.google.com`.
2. **First-Time Endpoint Setup & PIN Lock Screen (`localStorage` + `sessionStorage`):**
   - URL Web App GAS tidak di-commit ke GitHub; cukup diisi 1x lewat tombol **"Atur Endpoint URL"** di Lock Screen HP Anda (tersimpan hanya di `localStorage` perangkat).
   - PIN akses wajib dimasukkan tiap sesi, disimpan hanya di `sessionStorage`, otomatis terkunci (**Auto-Lock**) setelah 15 menit tidak aktif, serta tersedia tombol **Lock** manual di header.
3. **Privacy Mode (Hide Balance):**
   - Toggle ikon mata di header untuk menyamarkan seluruh nominal Rupiah (`Rp •••••••`) secara instan tanpa menyembunyikan Risk Gauge dan persentase alokasi.

---

## Struktur Proyek

```text
bvt-portfolio-pwa/
├── .github/workflows/
│   └── deploy.yml                  # Auto-deploy ke GitHub Pages setiap push ke main
├── docs/
│   └── MULTI_LAPTOP_SYNC_HANDOFF.md # Panduan resmi sinkronisasi 2 laptop
├── gas/
│   ├── Code.gs                     # Backend Google Apps Script (doGet/doPost + 3-tab auto-sync)
│   └── README_GAS_SETUP.md         # Panduan langkah demi langkah pemasangan GAS
├── public/
│   ├── favicon.svg
│   ├── pwa-192x192.png
│   ├── pwa-512x512.png
│   └── apple-touch-icon.png
├── scripts/
│   └── bootstrap_laptop.ps1        # Bootstrap 1-perintah idempoten (Global Rules + npm ci + build)
├── src/
│   ├── components/             # LockScreen (+ Atur Endpoint URL), Header, BottomNav, RiskGauge, DonutChart, Views
│   ├── data/                   # Data simulasi untuk Mode Demo opsional
│   ├── hooks/                  # useAuthSession (sessionStorage + 15m auto-lock)
│   ├── services/               # Zero-CORS GAS client (GET query param & POST text/plain)
│   ├── types/                  # TypeScript schema portofolio
│   └── utils/                  # Formatter IDR, Risk Level, Live Risk Projection
├── .env.example                # Fallback opsional untuk pengujian lokal
├── GEMINI.md                   # Aturan kerja lokal & global BVT Workspace
└── README.md
```

---

## Cara Menggunakan Langsung di HP Android (Tanpa `localhost`)

1. Pasang backend [`gas/Code.gs`](./gas/Code.gs) di Google Sheets **`BVT's Finance`** dengan mengikuti panduan [`gas/README_GAS_SETUP.md`](./gas/README_GAS_SETUP.md), set `PWA_ACCESS_TOKEN`, lalu salin URL Web App (`/exec`).
2. Buka `https://brmyogs10-arch.github.io/bvt-portfolio-pwa/` di **Chrome Android**, lalu pilih **Install App / Tambahkan ke Layar Utama**.
3. Pada layar kunci (Lock Screen), ketuk **"Atur Endpoint URL"**, tempel URL Web App (`/exec`) lalu simpan (cukup 1x per perangkat).
4. Masukkan **PIN Akses** (`PWA_ACCESS_TOKEN`) Anda untuk membuka dashboard portofolio.

---

## Pengembangan Lokal (Opsional)

*(Di Windows PowerShell, gunakan `npm.cmd` agar bebas dari blokir `ExecutionPolicy` pada `npm.ps1`.)*

```powershell
npm.cmd ci
npm.cmd run dev
npm.cmd run build
```

---

## Sinkronisasi & Bootstrap 1-Perintah Multi-Laptop (Windows PowerShell)

Baca panduan lengkap sinkronisasi 2 laptop di [`docs/MULTI_LAPTOP_SYNC_HANDOFF.md`](docs/MULTI_LAPTOP_SYNC_HANDOFF.md), lalu jalankan:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "D:\Antigravity Project\bvt-portfolio-pwa\scripts\bootstrap_laptop.ps1" -ExpectedCommit "<COMMIT_PWA>" -ExpectedGlobalRulesCommit "<COMMIT_RULES>"
```
