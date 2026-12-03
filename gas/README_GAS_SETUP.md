# Panduan Setup Google Apps Script (`BVT's Finance`)

Panduan ini menjelaskan langkah pemasangan backend serverless **100% gratis** (`gas/Code.gs`) ke workbook Google Sheets **`BVT's Finance`** agar terhubung aman ke **BVT Investment Portfolio PWA**.

---

## 1. Buka Apps Script dari Workbook `BVT's Finance`
1. Buka Google Sheets **`BVT's Finance`** (versi original).
2. Pada menu atas, pilih **Extensions → Apps Script**.
3. Hapus isi default di file `Code.gs`, lalu salin seluruh isi file [`gas/Code.gs`](./Code.gs) dari repositori ini dan tempel ke editor Apps Script.
4. Klik ikon **Save** (`Ctrl + S`) dan beri nama proyek, misalnya `BVT Portfolio API`.

---

## 2. Konfigurasi Keamanan (`PWA_ACCESS_TOKEN`) di Script Properties
> **Penting:** Jangan pernah menuliskan PIN/Passphrase langsung di dalam kode `Code.gs`.

1. Di panel kiri Apps Script, klik ikon gerigi **Project Settings** (*Pengaturan Proyek*).
2. Gulir ke bagian **Script Properties** (*Properti Skrip*), klik **Add script property**.
3. Isi:
   - **Property:** `PWA_ACCESS_TOKEN`
   - **Value:** `<PIN atau Passphrase rahasia pilihan Anda>` (misal kombinasi 6–16 karakter yang kuat).
4. *(Opsional)* Tambahkan property `DEFAULT_USD_IDR_RATE` (misal `16200`) sebagai nilai cadangan jika sel kurs USD/USDT di tab `Investment Portfolio` sedang kosong.
5. Klik **Save script properties**.

### Proteksi Brute-Force Otomatis
- Setiap permintaan ke `doGet` maupun `doPost` wajib menyertakan `token` yang cocok dengan `PWA_ACCESS_TOKEN`.
- Jika gagal 5 kali berturut-turut, `CacheService` akan mengunci akses otomatis selama **10 menit** tanpa membocorkan data portofolio.

---

## 3. Verifikasi Tab Sheet (Opsional: `setupPWASheets`)
Workbook **`BVT's Finance`** menggunakan 4 tab utama:
1. `Risk_Ref` (`A1:D9`+)
2. `PWA_Database` (`A1:J`)
3. `PWA_Summary` (`A1:F`)
4. `Investment Portfolio` (`A1:T77`+)

Jika tab `Risk_Ref`, `PWA_Database`, atau `PWA_Summary` belum ada di workbook Anda:
1. Kembali ke tab **Editor** di Apps Script.
2. Pada dropdown fungsi di toolbar atas, pilih **`setupPWASheets`**.
3. Klik **Run** dan berikan izin akses Google Sheets pada akun Google Anda.

*(Jika tab sudah ada, fungsi `setupPWASheets` bersifat aman/idempoten — tidak akan menimpa data `Risk_Ref` atau `PWA_Database` yang sudah terisi).*

---

## 4. Deploy Sebagai Web App
1. Klik tombol biru **Deploy → New deployment** di kanan atas.
2. Klik ikon gerigi pada *Select type* dan pilih **Web app**.
3. Atur konfigurasi:
   - **Description:** `BVT Portfolio PWA API v1`
   - **Execute as:** **Me** (*akun Google pemilik spreadsheet*)
   - **Who has access:** **Anyone** *(wajib "Anyone" agar PWA dapat mengakses endpoint dari Android/browser tanpa login Google OAuth; keamanan tetap terlindungi oleh `PWA_ACCESS_TOKEN` + rate-limit 5x gagal)*.
4. Klik **Deploy**, lalu salin **Web app URL** yang berakhiran `/exec`.

> **Catatan Update Kode:** Jika di kemudian hari Anda mengubah `Code.gs`, klik **Deploy → Manage deployments → ikon pensil (Edit) → Version: New version → Deploy** agar URL tetap sama.

---

## 5. Hubungkan ke Frontend PWA
- **Lokal (Development):** Buat file `.env.local` di root proyek (file ini otomatis diabaikan oleh `.gitignore`):
  ```env
  VITE_GAS_API_URL=https://script.google.com/macros/s/AKfycb.../exec
  ```
- **Produksi (Netlify Gratis):** Masuk ke *Site configuration → Environment variables* lalu tambahkan key `VITE_GAS_API_URL` dengan URL Web App di atas, kemudian trigger redeploy.
- **Produksi (GitHub Pages Gratis):** Masuk ke *Repository Settings → Secrets and variables → Actions* lalu tambahkan secret `VITE_GAS_API_URL`.

---

## 6. Alur Auto-Sync 1x Input → 3 Tab
Setiap kali transaksi baru dikirim dari PWA (`action: "addTransaction"`):
1. **`PWA_Database`**: Menambahkan baris baru dengan ID otomatis (`TX-001`, `TX-002`, ...) di dalam `LockService.getScriptLock()`.
2. **`PWA_Summary`**: Memperbarui formula dinamis (`UNIQUE`, `SUMIF`, `INDEX/MATCH`, `SUMPRODUCT`, `IFS`) untuk seluruh aset unik.
3. **`Investment Portfolio`**:
   - Memindai header baris 4 untuk mencari blok aset (termasuk alias seperti `BTC` → `Series Bitcoin`).
   - Jika blok sudah ada: menulis ke baris kosong pertama pada rentang Series `1–50` (baris `5–54`), menghitung `Harga USD` (jika kolom tersedia), dan menghitung `Total` kumulatif.
   - Jika aset baru belum memiliki blok: otomatis membuat blok baru di kanan blok terakhir + 1 kolom pemisah kosong lengkap dengan nomor seri `1–50`.
   - Menyelaraskan blok ringkasan risiko di bagian bawah tab.
