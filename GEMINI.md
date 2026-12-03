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
- **Dilarang keras** menggunakan layanan berbayar, database berbayar, API berbayar, atau fitur yang memerlukan GCP billing.
- Arsitektur wajib menggunakan kombinasi 100% gratis:
  - **Database & Engine:** Google Sheets (`BVT's Finance`)
  - **Serverless API:** Google Apps Script Web App (`gas/Code.gs`)
  - **Hosting Static PWA:** Netlify Free Tier / Vercel Hobby / GitHub Pages
- Semua library frontend dan tooling wajib bersifat open-source dan bebas biaya langganan.

---

## 4. Aturan Konsistensi UI/UX
- Gaya desain: **Modern Minimalist** dengan **Light Theme** (`#F8FAFC` background, kartu putih bersih `#FFFFFF` dengan border halus `#E2E8F0`, tipografi rapi dan kontras nyaman dibaca).
- **Mobile-First Android PWA:** Prioritaskan tata letak layar ponsel dengan *bottom navigation bar*, area sentuh nyaman, dukungan *safe-area-inset*, manifest installable, dan Service Worker caching.
- Setiap nominal Rupiah wajib mendukung **Privacy Mode** (`Rp •••••••`) tanpa menyembunyikan indikator risiko (Risk Gauge) dan persentase alokasi.

---

## 5. Keamanan & Privasi Ketat
- **Dilarang keras** menaruh `VITE_GAS_API_URL` asli, `PWA_ACCESS_TOKEN` / PIN / Secret, atau data transaksi/portofolio pribadi ke dalam kode sumber maupun repositori Git.
- Pastikan `.gitignore` selalu mengecualikan `.env`, `.env.*` (kecuali `.env.example`), `credentials.json`, `token.json`, `node_modules/`, `dist/`, dan file besar (> 100 MB).
- Semua autentikasi wajib diverifikasi di sisi server (`PropertiesService` pada Google Apps Script) dan token klien hanya boleh disimpan di `sessionStorage` dengan auto-lock 15 menit.
