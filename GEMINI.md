# Aturan Kerja Lokal & Global (`GEMINI.md`) — BVT Investment Portfolio PWA

Aturan berikut bersifat **wajib** dan mengikat seluruh sesi pengembangan di repositori `bvt-portfolio-pwa`.

---

## 1. Bahasa & Gaya Kerja (Global BVT Workspace)
- Gunakan **Bahasa Indonesia** yang lugas, jelas, dan terstruktur dalam setiap penjelasan dan komunikasi.
- Selalu baca dan pelajari struktur folder serta file yang sudah ada terlebih dahulu sebelum membuat atau mengubah kode agar tidak terjadi miskomunikasi.
- **Jangan menghapus atau mengubah logika inti kode** yang sudah berjalan dengan baik tanpa izin eksplisit dari pengguna.

---

## 2. Standar Alur Sinkronisasi Git (Wajib di Setiap Sesi)
- **Di AWAL setiap percakapan/tugas dalam proyek:** wajib jalankan `git pull origin main` terlebih dahulu sebelum menyentuh, membuat, atau mengubah file apa pun.
- **Gunakan pesan commit terstruktur** (Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`).
- **Di AKHIR setiap penyelesaian tugas:** wajib jalankan urutan berikut dan laporkan status push-nya ke `origin main`:
  1. `git status`
  2. `git add .`
  3. `git commit -m "<pesan deskriptif>"`
  4. `git push origin main`

---

## 3. Prinsip 100% Free / Zero-Cost Architecture
- **Dilarang keras** menggunakan **Netlify**, **Vercel**, database berbayar, API berbayar, atau layanan dengan GCP billing.
- Arsitektur wajib menggunakan kombinasi 100% gratis berikut:
  - **Hosting PWA:** **GitHub Pages** (auto-deploy via GitHub Actions `.github/workflows/deploy.yml`).
  - **Database & Calculation Engine:** **Google Sheets** (`BVT's Finance`).
  - **Serverless API Bridge:** **Google Apps Script Web App** (`gas/Code.gs`).
- Semua library frontend dan tooling wajib bersifat open-source dan bebas biaya langganan.

---

## 4. Aturan Konsistensi UI/UX
- Gaya desain: **Modern Minimalist**, **Light Theme** (`#F8FAFC` background, kartu putih bersih `#FFFFFF` dengan border halus `#E2E8F0`, tipografi rapi dan kontras nyaman dibaca).
- **Mobile-First Android PWA:** Prioritaskan tata letak layar ponsel dengan *bottom navigation bar*, area sentuh nyaman, dukungan *safe-area-inset*, manifest installable (`192x192` & `512x512`), dan Service Worker caching untuk subpath `/bvt-portfolio-pwa/`.
- Setiap nominal Rupiah wajib mendukung **Privacy Mode** (`Rp •••••••`) tanpa menyembunyikan indikator risiko (Risk Gauge) dan persentase alokasi.

---

## 5. Keamanan & Privasi Ketat (Tanpa Hardcode)
- **Dilarang keras** menaruh `GAS_API_URL` asli, `PWA_ACCESS_TOKEN` / `PIN/Token`, atau data transaksi/portofolio pribadi ke dalam kode sumber maupun repositori Git.
- Pastikan `.gitignore` selalu mengecualikan `.env`, `.env.*` (kecuali `.env.example`), `credentials.json`, `token.json`, `node_modules/`, `dist/`, dan file besar (> 100 MB).
- URL Web App GAS diatur langsung dari tombol **"Atur Endpoint URL"** di Lock Screen PWA dan disimpan lokal di `localStorage` perangkat pengguna (bukan di Git).
- Semua autentikasi wajib diverifikasi di sisi server (`PropertiesService` pada Google Apps Script + brute-force lockout `CacheService`), dan token sesi klien hanya boleh disimpan di `sessionStorage` dengan auto-lock 15 menit.

---

## 6. Standar Sinkronisasi & Anti-Bentrok Multi-Laptop
- **Lokasi Seragam:** Seluruh proyek wajib ditempatkan secara konsisten di `D:\Antigravity Project\<nama-proyek>` (`D:\Antigravity Project\bvt-portfolio-pwa`), dengan repositori aturan & skill global di `D:\Antigravity Project\_BVT-Global-Rules`.
- **Estafet Git Anti-Bentrok:** Dilarang mengedit branch utama (`main`/`master`) di kedua laptop secara bersamaan tanpa sinkronisasi; patuhi disiplin `git pull origin main` di awal sesi dan `git push origin main` di akhir sesi (gunakan branch terpisah bila bekerja paralel).
- **Pemisahan 3 Jalur Data:**
  1. *Kode Frontend PWA, Google Apps Script (`gas/Code.gs`), Workflow CI/CD GitHub Pages, Skrip (`scripts/`), & Dokumentasi (`docs/`)* disinkronkan melalui **GitHub (`origin/main`)**.
  2. *Media / File Berukuran Besar (> 100 MB)* dikecualikan oleh `.gitignore` — dilarang masuk Git.
  3. *Kredensial, Endpoint, & Build Lokal (`.env`, `node_modules/`, `dist/`, serta URL Web App GAS di `localStorage` perangkat & `PWA_ACCESS_TOKEN` di `PropertiesService` Google Apps Script)* tetap **lokal/terisolasi** dan tidak pernah di-commit ke Git maupun ditimpa oleh skrip bootstrap jika `.env` lokal sudah terisi.
- **Standar Handoff Lintas Laptop:** Proyek dilengkapi skrip bootstrap 1-perintah yang idempoten di `scripts/bootstrap_laptop.ps1` serta dokumen panduan sinkronisasi di `docs/MULTI_LAPTOP_SYNC_HANDOFF.md`.
