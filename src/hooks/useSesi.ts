import type { Session } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import { hapusCachePerangkat } from '../lib/cachePerangkat'
import { queryClient } from '../lib/queryClient'
import { KUNCI_SESI, supabase } from '../lib/supabase'

/**
 * Status login dari Supabase Auth. Sesi disimpan supabase-js di perangkat,
 * jadi tidak perlu login ulang setiap hari (SPEC 6).
 *
 * `pemulihan` = pengguna datang dari link "atur password" di email.
 */
export type Sesi =
  | { status: 'memuat' }
  | { status: 'keluar' }
  | { status: 'masuk'; sesi: Session; email: string; pemulihan: boolean }

let sekarang: Sesi = { status: 'memuat' }
let pemulihan = false
const pendengar = new Set<() => void>()

function umumkan() {
  for (const f of pendengar) f()
}

/**
 * Sesi yang tersimpan di perangkat. Dipakai bila aplikasi dibuka saat sinyal putus dan token
 * login (1 jam) sudah habis: supabase-js gagal memperbarui token karena jaringan, tidak menghapus
 * sesinya, tetapi melaporkan "tanpa sesi". Pengguna tetap dianggap masuk supaya bisa menulis
 * nota ke antrean (RENCANA-TABLET 3.3); token diperbarui otomatis begitu sinyal kembali, dan
 * server tetap memeriksa izin setiap kiriman. Sesi yang benar-benar ditolak server sudah dihapus
 * supabase-js dari penyimpanan, jadi tidak ikut terbaca di sini.
 */
export function sesiTersimpan(simpanan: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): Session | null {
  try {
    const s = JSON.parse(simpanan?.getItem(KUNCI_SESI) ?? 'null') as Session | null
    return s && s.access_token && s.refresh_token && s.user?.email ? s : null
  } catch {
    return null
  }
}

supabase.auth.onAuthStateChange((event, sesiBaru) => {
  let session = sesiBaru
  if (!session && event === 'INITIAL_SESSION') session = sesiTersimpan()
  if (event === 'PASSWORD_RECOVERY') pemulihan = true
  if (event === 'SIGNED_OUT') {
    pemulihan = false
    // Data pengguna sebelumnya tidak boleh terlihat oleh akun berikutnya (juga cache di perangkat).
    queryClient.clear()
    void hapusCachePerangkat()
  }
  sekarang = session
    ? { status: 'masuk', sesi: session, email: (session.user.email ?? '').toLowerCase(), pemulihan }
    : { status: 'keluar' }
  umumkan()
})

/**
 * Token habis saat sinyal putus: supabase-js mencoba memperbarui token sampai ±30 detik sebelum
 * melapor. Jangan tahan layar "Memuat…" selama itu: setelah 2 detik pakai sesi tersimpan.
 * Permintaan ke server tetap menunggu token diperbarui supabase-js; bila sesi ternyata ditolak,
 * supabase-js menghapusnya dan pengguna diarahkan ke halaman masuk seperti biasa.
 */
export const TUNGGU_SESI_MS = 2_000
if (typeof window !== 'undefined') {
  setTimeout(() => {
    if (sekarang.status !== 'memuat') return
    const s = sesiTersimpan()
    if (!s) return
    sekarang = { status: 'masuk', sesi: s, email: (s.user.email ?? '').toLowerCase(), pemulihan }
    umumkan()
  }, TUNGGU_SESI_MS)
}

/** Dipanggil setelah password baru tersimpan. */
export function selesaiPemulihan() {
  pemulihan = false
  if (sekarang.status === 'masuk') {
    sekarang = { ...sekarang, pemulihan: false }
    umumkan()
  }
}

function langganan(f: () => void) {
  pendengar.add(f)
  return () => pendengar.delete(f)
}

export function useSesi(): Sesi {
  return useSyncExternalStore(langganan, () => sekarang)
}
