# Blueprint Sinkronisasi 2 Laptop — BVT Investment Portfolio PWA (`bvt-portfolio-pwa`)

Dokumen ini adalah panduan resmi (human & agent-readable) agar **Laptop Utama (`DESKTOP-IP8U1HQ`)** dan **Laptop Pasangan (`DESKTOP-P5RQBEA`)** selalu sinkron 100% untuk proyek **`bvt-portfolio-pwa`** serta **Aturan & Skill Global Antigravity (`_BVT-Global-Rules`)**, dengan biaya **\$0/bulan**, bebas kebocoran endpoint/PIN, dan ter-deploy otomatis ke **GitHub Pages**.

---

## 1. Arsitektur Pembagian Sinkronisasi

| Jenis Data / Layanan | Jalur Sinkronisasi / Eksekusi | Lokasi / File | Keterangan |
| :--- | :--- | :--- | :--- |
| **Aturan & Skill Global Antigravity** | **GitHub (`bvt-antigravity-rules` / `master`)** | `D:\Antigravity Project\_BVT-Global-Rules` → `~/.gemini/` | Otomatis disinkronkan 1-perintah lewat `_BVT-Global-Rules\sync.ps1` (verifikasi SHA-256). |
| **Kode Frontend PWA, GAS, & Auto-Deploy** | **GitHub (`bvt-portfolio-pwa` / `main`)** | `src/`, `public/`, `gas/Code.gs`, `.github/workflows/deploy.yml`, `scripts/`, `docs/` | Setiap `git push origin main` otomatis memicu build & deploy ke **GitHub Pages** (`https://brmyogs10-arch.github.io/bvt-portfolio-pwa/`). |
| **Endpoint & Kredensial Produksi** | **Terisolasi di Perangkat & Google Apps Script (TIDAK di Git)** | `localStorage` browser (`GAS_API_URL`) & `PropertiesService` GAS (`PWA_ACCESS_TOKEN`) | Tidak pernah di-hardcode di kode sumber. URL Web App GAS cukup diatur 1x melalui tombol **"Atur Endpoint URL"** di Lock Screen perangkat. |
| **Build, Dependensi, & `.env` Opsional** | **Lokal Masing-Masing Laptop (TIDAK di-push ke Git)** | `node_modules/`, `dist/`, `.env` | Di-ignore `.gitignore`. Skrip bootstrap **tidak pernah menimpa `.env` asli** jika sudah ada dan tidak membutuhkan Syncthing maupun daemon lokal. |

---

## 2. Cara Menjalankan Bootstrap 1-Perintah di Laptop Pasangan

1. Pastikan proyek berada di `D:\Antigravity Project\bvt-portfolio-pwa` (jika belum ada, clone terlebih dahulu):
   ```powershell
   New-Item -ItemType Directory -Path "D:\Antigravity Project" -Force | Out-Null
   git clone https://github.com/brmyogs10-arch/bvt-portfolio-pwa.git "D:\Antigravity Project\bvt-portfolio-pwa"
   ```
2. Jalankan skrip master bootstrap (otomatis menyinkronkan `_BVT-Global-Rules` + `GEMINI.md` + `bvt-project-bootstrapper`, memverifikasi commit `bvt-portfolio-pwa`, memasang dependensi via `npm.cmd ci`, memeriksa `.gitignore` untuk `.env`, menjalankan build produksi `tsc -b && vite build`, dan memeriksa workflow GitHub Pages):
   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File "D:\Antigravity Project\bvt-portfolio-pwa\scripts\bootstrap_laptop.ps1" -ExpectedCommit "<COMMIT_PWA>" -ExpectedGlobalRulesCommit "<COMMIT_RULES>"
   ```

> **Catatan Windows PowerShell:** Skrip bootstrap sengaja memakai `npm.cmd` (bukan `npm` / `npm.ps1`) agar tidak pernah terblokir oleh `ExecutionPolicy` bawaan PowerShell di Windows.

---

## 3. Catatan Penting Saat Mengubah Backend `gas/Code.gs`

GitHub Actions hanya men-deploy frontend PWA ke GitHub Pages. Jika Anda mengubah file [`gas/Code.gs`](../gas/Code.gs) di salah satu laptop:
1. Tetap commit & push perubahan `gas/Code.gs` ke GitHub (`origin main`) agar kedua laptop selalu punya salinan kode backend yang sama.
2. Buka Google Sheets **`BVT's Finance`** → **Extensions → Apps Script**, tempel isi terbaru `gas/Code.gs`, simpan, lalu pilih **Deploy → Manage deployments → Edit (ikon pensil) → Version: New version → Deploy** (agar URL Web App `/exec` tetap sama dan tidak perlu mengatur ulang endpoint di HP).

---

## 4. Checklist Verifikasi Wajib untuk Antigravity di Laptop Pasangan

1. `_BVT-Global-Rules` (`bvt-antigravity-rules`, branch `master`) mencapai commit target dan `sync.ps1` lulus verifikasi SHA-256 ke `~/.gemini/`.
2. `bvt-portfolio-pwa` (`origin/main`) sudah mencapai (atau mencakup sebagai ancestor) commit target terbaru.
3. `node.exe` & `npm.cmd` terdeteksi dan `npm.cmd ci` selesai tanpa error.
4. `.env` (jika ada) tidak ditimpa, dan `git check-ignore -q .env` lulus (`exit code 0`).
5. `npm.cmd run build` (`tsc -b && vite build`) lulus 100% dan menghasilkan `dist/index.html` serta `dist/sw.js`.
6. Workflow GitHub Actions (`.github/workflows/deploy.yml`) terkonfirmasi aktif di GitHub Pages.

---

## 5. Disiplin Kerja Harian di Kedua Laptop

* **Sebelum mulai bekerja di laptop mana pun:** jalankan `git pull --rebase origin main`.
* **Setelah selesai mengubah kode:** jalankan `npm.cmd run build` untuk memastikan TypeScript & bundle PWA bebas error, lalu `git status` → `git add .` → `git commit -m "..."` → `git push origin main`.
* **Jika ada update aturan/skill global baru:** jalankan `powershell.exe -NoProfile -ExecutionPolicy Bypass -File "D:\Antigravity Project\_BVT-Global-Rules\sync.ps1"` di laptop satunya.
