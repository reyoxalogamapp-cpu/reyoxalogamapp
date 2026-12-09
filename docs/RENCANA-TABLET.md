# Rencana: Tablet Kasir & Tahan Sinyal Putus

Rencana ini mengikuti **kode yang sudah ada di repo** (commit `bf191b3`, migration sampai `0013_saldo_customer`). Rancangan lain di luar repo tidak dipakai.

> **Jangan** menyalin `SPEC.md` Bagian 16–17 dan `0005_tahan_sinyal.sql` dari "kit v2". Keduanya disusun sebelum repo ini ada, dan nomor `0005` sudah terpakai oleh `0005_izin_tabel.sql`. Yang dipakai hanya dokumen ini dan `0014_tahan_sinyal.sql`.

## 1. Tampilan tablet = web yang sudah ada

- Tidak ada desain baru. Tablet memakai `AppShell` yang sudah ada:
  - **Tablet landscape 1280 px** (mis. tablet Android 10–11 inci) → **sidebar hitam** (≥ 1200 px), sama seperti desktop.
  - **768–1199 px** (tablet tegak / iPad landscape) → **rail kiri 96 px**.
- Semua halaman (Beranda, Nota baru, Daftar nota, Belum lunas, Saldo customer, Audit, Buku besar & neraca, Laporan, Pengaturan) dipakai apa adanya. Contoh tampilannya ada di canvas "Gambaran Aplikasi Jual Beli Rongsok Logam", bagian **Tablet = web asli**.
- Perubahan tampilan hanya untuk status sinyal (Bagian 3.4). Pakai komponen yang sudah ada (`Pesan`, `Badge`, `Tombol`, token warna di `src/index.css`); jangan membuat gaya baru.

## 2. Pemasangan di tablet (tanpa kode baru)

- Pasang sebagai PWA dari Chrome, lewat menu ⋮ lalu **Instal aplikasi**. `vite.config.ts` sudah menyiapkan manifest.
- Opsional, langkah manual di Android: **Sematkan layar** (pin aplikasi) supaya tablet hanya membuka Reyoxa Logam.
- Print A4 tetap lewat tombol **Print A4** yang sudah ada, ke printer Wi-Fi atau layanan print Android.

## 3. Tahan sinyal putus sesaat

Tujuannya: kalau internet putus beberapa detik sampai beberapa jam, kasir tetap bisa menyimpan nota. Nota masuk antrean di perangkat dan terkirim otomatis saat sinyal kembali. Ini **bukan** mode offline penuh. Server tetap menghitung stok, HPP, nomor nota, saldo, dan sisa.

### 3.1 Database: `supabase/migrations/0014_tahan_sinyal.sql` (sudah diuji)

- Kolom `client_id uuid unique` di `nota` dan `audit`.
- `simpan_nota` = versi **0013** (DP, potong saldo) ditambah tiga hal:
  - `client_id` yang sama mengembalikan nota lama dengan `sudah_ada: true`, bukan membuat nota baru;
  - `tanggal` dari perangkat dipakai bila tertahan kurang dari 48 jam;
  - `penjual_nama` / `pembeli_nama` untuk customer baru yang diketik saat offline.
- `simpan_audit` = versi 0002 ditambah `client_id`.
- Fungsi baru `cari_atau_buat_customer(nama)`. Izinnya per fungsi, mengikuti aturan 0005.
- Tanpa `client_id`, semua perilaku sama persis dengan 0013.

Sudah diuji di Postgres dengan migration 0001–0013 milik repo:
- kirim dua kali dengan `client_id` yang sama tetap tercatat satu nota, dan saldo dipotong sekali;
- "Bu Ning" dan " bu ning " menjadi satu customer;
- tanggal lebih dari 48 jam diganti waktu server;
- audit tidak dobel;
- stok kurang tetap ditolak;
- neraca tetap seimbang.

Tambahkan `supabase/tests/tahan_sinyal_0014.test.sql` (pgTAP) untuk skenario yang sama.

### 3.2 Yang boleh dan tidak boleh dilakukan saat offline

| Bisa saat sinyal putus | Tetap butuh internet |
| --- | --- |
| Nota baru beli/jual/langsung, termasuk DP dan potong saldo (memakai saldo terakhir yang tersimpan) | Catat saldo (`/saldo/catat`), pelunasan sisa DP |
| Simpan audit | Batal nota, hapus pelunasan/saldo |
| Foto stok (antre unggah) | Pengaturan, Laporan, Buku besar & neraca |
| Melihat stok, HPP, harga terakhir, customer, saldo, dan nota terakhir dari data terakhir | Login pertama / login ulang |

### 3.3 Kode

- **`src/lib/antrean.ts`**: antrean di IndexedDB (pakai `indexedDB` bawaan, tanpa dependency baru).
  - Item: `{ client_id, jenis: 'nota' | 'audit' | 'foto', payload, dibuat, status: 'menunggu' | 'mengirim' | 'perlu_dicek', percobaan, pesan_error? }`.
  - Item ditulis ke IndexedDB **sebelum** dikirim.
- **`src/hooks/queries/nota.ts` · `useSimpanNota`**:
  - `client_id` dibuat sekali per penekanan Simpan, di `NotaBaru` lewat `useRef` di samping `sedangSimpan`. Ketukan ganda memakai id yang sama.
  - Online → seperti sekarang.
  - Galat jaringan → item masuk antrean dan fungsi mengembalikan `{ antre: true, client_id }`.
- **`NotaBaru.tsx`**:
  - Hasil antre → form dikosongkan dan muncul `Pesan` kuning: "Sinyal putus. Nota disimpan di perangkat dan dikirim otomatis saat sinyal kembali." Tidak pindah ke `/nota/:id` karena nomornya belum ada.
  - Customer baru saat offline dikirim sebagai nama, lewat `CustomerPicker` dengan baris "+ Buat nama baru".
- **`useSimpanAudit`** dan unggah foto (`hooks/queries/foto.ts`) memakai pola yang sama. Path foto dibuat dari `client_id` supaya unggah ulang tidak dobel.
- **`src/lib/kirimAntrean.ts`**: pengirim antrean.
  - Jalan saat aplikasi dibuka, saat event `online`, saat `visibilitychange`, setelah setiap simpan, dan setiap 15 detik selama antrean tidak kosong.
  - Mengirim satu per satu sesuai urutan, dengan kunci `navigator.locks`.
  - Galat jaringan → coba lagi dengan jeda 2 → 5 → 15 → 30 → 60 detik.
  - Ditolak database (pesan `raise exception`, mis. stok tidak cukup atau saldo kurang) → status `perlu_dicek`, tidak dicoba ulang otomatis.
  - Sesi habis → `supabase.auth.refreshSession()` sekali, lalu coba lagi.
  - Setelah terkirim → `invalidateQueries` dengan kunci yang sama seperti `useSimpanNota`.
- **Cache data**: `@tanstack/react-query-persist-client` + persister IndexedDB.
  - Kunci yang disimpan: `barang`, `customer`, `pengaturan`, `saldo`, `nota` (terakhir).
  - `networkMode: 'offlineFirst'` untuk query tersebut.
- **Status online**: jangan hanya percaya `navigator.onLine`. Anggap offline bila permintaan terakhir gagal karena jaringan, dan anggap online lagi setelah `rpc('ping')` berhasil.

### 3.4 Tampilan status (memakai komponen yang ada)

- **Banner di atas konten `AppShell`**, hanya muncul bila perlu:
  - kuning "Sinyal putus · 2 nota menunggu dikirim";
  - kuning "Mengirim 2 nota…" dengan tombol **Kirim sekarang**;
  - merah "1 nota perlu dicek" yang menaut ke Daftar nota.
- **Daftar nota (`/nota`)**: di atas daftar ada bagian **Belum terkirim** dan **Perlu dicek**.
  - Isinya: jenis, customer, logam, total, dan pesan dari server.
  - Tombolnya: **Ubah & kirim ulang** (buka `NotaBaru` terisi) dan **Hapus draft**.
- **Beranda**: kartu kecil "Belum terkirim: n nota", tampil hanya bila n > 0.
- **Keluar akun**: ditolak bila antrean belum kosong. Pesannya: "Masih ada 2 nota belum terkirim."

### 3.5 Batas yang disengaja

- Laporan, buku besar, neraca, saldo, dan sisa hanya menghitung nota yang sudah sampai di server.
- Dua perangkat yang sama-sama offline bisa memakai stok atau saldo yang sama. Server menolak yang kedua, dan nota itu masuk "Perlu dicek".
- Nota yang dicetak saat offline belum punya nomor. Karena itu tombol WA, Print, dan PDF baru aktif setelah nota terkirim.

## 4. Uji di tablet sebelum serah terima

| # | Langkah | Hasil |
| --- | --- | --- |
| T1 | Matikan Wi-Fi, simpan 2 nota beli | Banner "Sinyal putus · 2 nota menunggu"; data tetap ada walau aplikasi ditutup lalu dibuka lagi |
| T2 | Nyalakan Wi-Fi | ±15 detik kemudian keduanya terkirim berurutan, dapat nomor resmi, banner hilang |
| T3 | Putuskan sinyal tepat saat Simpan, lalu kirim ulang | Tetap satu nota (`sudah_ada: true`) |
| T4 | Saat offline, jual melebihi stok yang sudah terjual di perangkat lain | Masuk "Perlu dicek" dengan pesan stok tidak cukup |
| T5 | Saat offline, potong saldo pembeli lebih dari saldo server | Masuk "Perlu dicek" |
| T6 | Customer baru "Bu Ning" diketik saat offline | Setelah sync ada tepat satu "Bu Ning" |
| T7 | Tablet 1280×800 landscape dan 800×1280 tegak | Tampilan sama dengan web (sidebar / rail) |
