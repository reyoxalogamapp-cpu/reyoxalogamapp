import { createClient } from '@supabase/supabase-js'
import type { Database } from '../types/database'
import { kunciRahasia } from './kunci'

/**
 * Klien Supabase untuk seluruh aplikasi.
 *
 * Kunci yang dipakai HANYA kunci publik (anon / publishable). Keamanan data
 * dijaga Row Level Security di database (SPEC 5.3), bukan oleh kerahasiaan kunci.
 *
 * Tipe tabel & RPC dari `src/types/database.ts`. Setelah menambah migration,
 * buat ulang dengan `npm run db:types` (butuh Supabase lokal berjalan).
 */

const url = import.meta.env.VITE_SUPABASE_URL?.trim() ?? ''
const kunci = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? ''

if (kunciRahasia(kunci)) {
  throw new Error(
    'VITE_SUPABASE_ANON_KEY berisi kunci rahasia (service_role). Ganti dengan anon / publishable key.',
  )
}

/** `false` bila .env belum diisi. Halaman login (Fase 2) memakai ini untuk memberi pesan. */
export const supabaseSiap = url !== '' && kunci !== ''

if (!supabaseSiap) {
  console.warn(
    'Supabase belum diatur: salin .env.example menjadi .env lalu isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY.',
  )
}

export const supabase = createClient<Database>(
  // Nilai pengganti hanya agar tampilan tetap bisa dibuka sebelum .env diisi.
  supabaseSiap ? url : 'http://localhost:54321',
  supabaseSiap ? kunci : 'belum-diisi',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
)
