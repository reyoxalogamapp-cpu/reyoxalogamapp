# AGENTS.md — Reyoxa Logam (aplikasi jual beli rongsok logam)

- Spesifikasi lengkap: `docs/SPEC.md`. Baca seluruhnya sebelum mengubah kode, terutama Bagian 4 (rumus) dan Bagian 8 (UI/UX).
- Rujukan desain: `docs/ui/*.png` (screenshot mockup) dan `docs/ui/mockup-src/*.dc.html` (sumber mockup: salin warna, ukuran, teks, dan logika `renderVals()`; file ini tidak dijalankan atau di-build). Logo: `public/logo-reyoxa.png`.
- Stack: React + Vite + TypeScript + Tailwind, Supabase (Auth Google/email, Postgres, Storage), deploy Render Static Site.
- Kerjakan hanya fase yang diminta (SPEC Bagian 13), lalu berhenti dan laporkan apa yang dibuat, apa yang belum, dan langkah manual.
- Teks UI: Bahasa Indonesia sederhana. Tema hitam-emas sesuai token SPEC 8.2. HP, tablet, dan desktop wajib rapi; tombol minimal 44 px.
- Stok, HPP, nomor nota, dan total hanya lewat RPC `simpan_nota`, `batal_nota`, `simpan_audit`, `set_saldo_awal`. Jangan menulis langsung ke tabel nota/mutasi/stok.
- Keamanan: semua tabel memakai RLS (`is_staff()` / `is_owner()`). Jangan pernah memakai service_role key di frontend.
- Uang = integer Rupiah; berat = 1 desimal. Format tampilan `Rp 1.464.000` dan `12,5 kg`. Zona waktu Asia/Jakarta.
- Database: ubah lewat migration baru di `supabase/migrations/`; jangan mengedit migration lama.
- Perintah: `npm run dev`, `npm run build`, `npm test`.
