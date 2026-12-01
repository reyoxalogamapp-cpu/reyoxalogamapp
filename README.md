# Reyoxa Logam

Aplikasi web jual beli rongsok logam: nota beli, nota jual, dan transaksi langsung dalam kilogram; stok dan HPP rata-rata otomatis; audit stok dengan foto harian; buku besar stok, kas, dan neraca; laporan owner; PDF A4 yang bisa dikirim ke WhatsApp. Tampil rapi di HP, tablet, dan desktop, dan bisa dipasang di layar utama HP (PWA).

- Spesifikasi lengkap: [`docs/SPEC.md`](docs/SPEC.md). Aturan untuk agen koding: [`AGENTS.md`](AGENTS.md).
- Rujukan desain: [`docs/ui/`](docs/ui/).

## Stack

React + Vite + TypeScript, Tailwind CSS (token warna SPEC 8.2), React Router, TanStack Query, Supabase (Auth Google/email, Postgres dengan RLS, Storage), jsPDF, vite-plugin-pwa. Hosting: Render Static Site.

## Menjalankan di komputer

```bash
npm ci
cp .env.example .env         # isi URL proyek & publishable key Supabase
npm run dev                  # http://localhost:5173
```

| Perintah | Kegunaan |
| --- | --- |
| `npm run dev` | Server pengembangan |
| `npm run build` | Cek tipe + build produksi ke `dist/` |
| `npm test` | Unit test (format angka, rumus stok/HPP, terbilang, laporan) |
| `npm run test:db` | Uji database pgTAP (`supabase test db`, butuh Supabase lokal) |
| `npm run test:beda` | Bandingkan rumus layar dengan database lewat transaksi acak (butuh `supabase db reset` dulu) |
| `npm run db:types` | Buat ulang `src/types/database.ts` dari skema |

Variabel lingkungan (dibaca saat build, jadi deploy ulang setelah mengubahnya):

```
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<publishable key / anon key>
```

Kunci ini memang publik; data dijaga RLS. **Jangan pernah** memakai secret/service_role key di frontend atau di repo.

## Database (Supabase)

- Skema, fungsi, RLS, dan Storage ada di `supabase/migrations/` (0001–0007). Ubah lewat migration baru; jangan mengedit migration lama.
- Stok, HPP, nomor nota, dan total hanya diubah fungsi database: `simpan_nota`, `batal_nota`, `simpan_audit`, `set_saldo_awal`.
- Pasang migration ke proyek online: `supabase db push --linked`, lalu pastikan dengan `supabase migration list --linked` (perintah push kadang selesai tanpa menerapkan apa pun).
- `supabase/seed.sql` berisi contoh email; **jangan** dijalankan apa adanya ke proyek online. Daftarkan pengguna lewat Pengaturan → Pengguna.

## Deploy (Render Static Site)

Build `npm ci && npm run build`, publish `dist`, isi dua variabel `VITE_*` di atas. Wajib ada rewrite `/* → /index.html` (supaya refresh di `/nota/12` tidak 404) dan header `X-Frame-Options: DENY`. Lihat `render.yaml`. Setiap push ke `main` otomatis di-deploy.

## Menjaga Supabase tetap aktif

Proyek Supabase gratis berhenti sementara bila 7 hari tidak dipakai. Workflow [`.github/workflows/ping.yml`](.github/workflows/ping.yml) memanggil fungsi `ping()` setiap Senin dan Kamis pukul 09.00 WIB. Isi dua secret di GitHub (Settings → Secrets and variables → Actions):

- `SUPABASE_URL` = `https://<project-ref>.supabase.co`
- `SUPABASE_ANON_KEY` = publishable key (bukan secret key)

Jalankan sekali dari tab Actions (Run workflow) untuk memastikan berhasil. Catatan: GitHub menonaktifkan jadwal workflow bila repo tidak ada aktivitas 60 hari; aktifkan lagi dari tab Actions bila itu terjadi.

## Pasang di HP (PWA)

- Android (Chrome): buka situs → menu ⋮ → **Instal aplikasi** / **Tambahkan ke layar utama**.
- iPhone (Safari): tombol Bagikan → **Tambahkan ke Layar Utama**.

Ini bukan mode offline: data selalu diambil dari Supabase. Service worker hanya menyimpan berkas aplikasi supaya cepat dibuka. Saat ada versi baru, muncul pemberitahuan **"Versi baru aplikasi tersedia"** dengan tombol **Muat ulang** (halaman tidak dimuat ulang sendiri supaya nota yang sedang diketik tidak hilang).
