import { createClient } from '@supabase/supabase-js'
import type { Database } from '../types/database'
import { kunciRahasia } from './kunci'
import { aturSinyal } from './sinyal'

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

/**
 * fetch yang sekaligus mencatat status sinyal (lib/sinyal.ts, RENCANA-TABLET 3.3):
 * - ada jawaban dari server (status apa pun) → online;
 * - gagal karena jaringan atau batas waktu → offline.
 * Dibatalkan sendiri oleh aplikasi (AbortError tanpa batas waktu) tidak mengubah status.
 */
export const fetchDenganSinyal: typeof fetch = async (input, init) => {
  try {
    const r = await fetch(input, init)
    aturSinyal('online')
    return r
  } catch (e) {
    const dibatalkan = e instanceof Error && e.name === 'AbortError' && init?.signal?.reason?.name !== 'TimeoutError'
    if (!dibatalkan) aturSinyal('offline')
    throw e
  }
}

// Nilai pengganti hanya agar tampilan tetap bisa dibuka sebelum .env diisi.
const alamat = supabaseSiap ? url : 'http://localhost:54321'

/** Kunci sesi login di localStorage (sama dengan bawaan supabase-js, jadi sesi lama tetap berlaku). */
export const KUNCI_SESI = `sb-${new URL(alamat).hostname.split('.')[0]}-auth-token`

export const supabase = createClient<Database>(
  alamat,
  supabaseSiap ? kunci : 'belum-diisi',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: KUNCI_SESI,
    },
    global: { fetch: fetchDenganSinyal },
  },
)
