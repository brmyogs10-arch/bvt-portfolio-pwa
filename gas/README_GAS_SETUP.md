# Panduan Setup Google Apps Script (`BVT's Finance`)

Panduan langkah demi langkah ini membantu Anda memasang backend serverless **100% gratis** (`gas/Code.gs`) di workbook Google Sheets **`BVT's Finance`** lalu langsung menghubungkannya ke **BVT Investment Portfolio PWA** di **GitHub Pages** tanpa perlu menyentuh `localhost`.

---

## Langkah 1 — Tempel Kode `Code.gs` di `BVT's Finance`
1. Buka Google Sheets **`BVT's Finance`** (versi original).
2. Pada menu atas, klik **Extensions → Apps Script**.
3. Hapus seluruh isi default di file `Code.gs`.
4. Salin seluruh isi file [`gas/Code.gs`](./Code.gs) dari repositori ini, lalu tempel ke editor Apps Script.
5. Tekan **`Ctrl + S`** (Save) dan beri nama proyek, misalnya `BVT Portfolio API`.

---

## Langkah 2 — Atur PIN Rahasia (`PWA_ACCESS_TOKEN`) di Script Properties
> **Keamanan Wajib:** Jangan pernah menulis PIN/Passphrase langsung di dalam kode `Code.gs`.

1. Di bilah kiri editor Apps Script, klik ikon gerigi **Project Settings** (*Pengaturan Proyek*).
2. Gulir ke bawah ke bagian **Script Properties**, lalu klik **Add script property**.
3. Isi kolom berikut:
   - **Property:** `PWA_ACCESS_TOKEN`
   - **Value:** `<PIN atau Passphrase rahasia pilihan Anda>` (misal 6–16 karakter yang kuat).
4. *(Opsional)* Tambahkan property `DEFAULT_USD_IDR_RATE` (misal `16200`) sebagai cadangan kurs USD jika sel referensi kurs di tab `Investment Portfolio` sedang kosong.
5. Klik **Save script properties**.

### Proteksi Otomatis di Server
- Setiap panggilan `doGet` maupun `doPost` wajib menyertakan `token` yang cocok dengan `PWA_ACCESS_TOKEN`.
- Jika token kosong atau salah, server langsung mengembalikan `{ "ok": false, "error": "Unauthorized" }` tanpa membocorkan data apa pun.
- Jika gagal 5x berturut-turut, `CacheService` otomatis mengunci validasi selama **10 menit**.

---

## Langkah 3 — Cek Tab Sheet (Opsional: Jalankan `setupPWASheets`)
Workbook **`BVT's Finance`** menggunakan 4 tab:
1. `Risk_Ref` (`A1:D9`+)
2. `PWA_Database` (`A1:J`)
3. `PWA_Summary` (`A1:F`)
4. `Investment Portfolio` (`A1:T77`+)

Jika tab `Risk_Ref`, `PWA_Database`, atau `PWA_Summary` belum tersedia di workbook Anda:
1. Kembali ke tab **Editor** di Apps Script.
2. Pilih fungsi **`setupPWASheets`** pada dropdown toolbar atas, lalu klik **Run**.
3. Berikan izin akses akun Google Anda saat diminta (klik *Advanced → Go to BVT Portfolio API (unsafe)* karena skrip milik Anda sendiri).

*(Aman dijalankan: tidak menimpa data `Risk_Ref` atau `PWA_Database` yang sudah ada).*

---

## Langkah 4 — Deploy Sebagai Web App
1. Klik tombol biru **Deploy → New deployment** di pojok kanan atas.
2. Klik ikon gerigi pada *Select type* → pilih **Web app**.
3. Isi pengaturan berikut dengan tepat:
   - **Description:** `BVT Portfolio PWA API v1`
   - **Execute as:** **Me** *(akun Google pemilik workbook)*
   - **Who has access:** **Anyone** *(wajib "Anyone" agar GitHub Pages PWA bisa mengakses endpoint tanpa blokir OAuth; data tetap terlindungi penuh oleh `PWA_ACCESS_TOKEN` + brute-force lockout 5x gagal)*.
4. Klik **Deploy**, lalu salin **Web app URL** (format: `https://script.google.com/macros/s/.../exec`).

> **Tips Update Kode:** Jika nanti Anda memperbarui `Code.gs`, pilih **Deploy → Manage deployments → ikon pensil (Edit) → Version: New version → Deploy** agar URL `/exec` tetap sama dan tidak perlu diganti di HP.

---

## Langkah 5 — Hubungkan Langsung di HP Android (GitHub Pages PWA)
Tidak perlu mengedit `.env` atau menyentuh `localhost`:
1. Buka URL live PWA di Chrome Android:
   `https://brmyogs10-arch.github.io/bvt-portfolio-pwa/`
2. Pilih menu Chrome (⋮) → **Install app** (*Tambahkan ke layar utama*) agar tampil seperti aplikasi native.
3. Di **Lock Screen**, ketuk tombol **"Atur Endpoint URL"**.
4. Tempel **Web app URL** (`/exec`) dari Langkah 4 lalu klik **Simpan Endpoint** (tersimpan secara lokal di `localStorage` HP Anda saja — tidak pernah di-upload ke GitHub).
5. Masukkan **PIN Akses** (`PWA_ACCESS_TOKEN`) Anda lalu tekan **Buka Portofolio**.

---

## Alur Auto-Sync 1x Input → 3 Tab
Setiap kali Anda mencatat transaksi baru di PWA (`action: "addTransaction"`):
1. **`PWA_Database`**: Menambah baris transaksi dengan `ID` otomatis (`TX-001`, `TX-002`, ...) di dalam `LockService.getScriptLock()`.
2. **`PWA_Summary`**: Memperbarui formula dinamis (`UNIQUE`, `SUMIF`, `INDEX/MATCH`, `SUMPRODUCT`, `IFS`) melalui `refreshSummary()`.
3. **`Investment Portfolio`**: Melalui `syncToInvestmentPortfolio(tx)`:
   - Mencocokkan blok aset di baris 4 (mendukung alias `BTC` → `Series Bitcoin` serta case-insensitive `Series <Asset>`).
   - Menulis ke baris kosong pertama pada rentang Series `1–50` (baris `5–54`), menghitung `Harga USD` (bila blok memiliki kolom tersebut), dan menghitung `Total` kumulatif.
   - Jika aset baru belum memiliki blok, otomatis membuat blok baru di kanan blok terakhir + 1 kolom pemisah kosong beserta nomor seri `1–50`.
   - Menyelaraskan blok ringkasan risiko di bagian bawah tab.
