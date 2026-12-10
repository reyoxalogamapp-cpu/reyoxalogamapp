import { antrean } from './antrean'
import { hapusCachePerangkat } from './cachePerangkat'
import { pesanGalatAuth } from './pesanAuth'
import { queryClient } from './queryClient'
import { pesanTolakKeluar } from './statusAntrean'
import { supabase } from './supabase'

/**
 * Aksi login (SPEC 6). Semua mengembalikan pesan galat berbahasa Indonesia, atau null bila berhasil.
 */

/** Google = cara masuk utama. Browser pindah ke Google, lalu kembali ke Beranda. */
export async function masukGoogle(): Promise<string | null> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin + '/',
      // Selalu tampilkan pilihan akun, penting di HP/komputer yang dipakai bersama.
      queryParams: { prompt: 'select_account' },
    },
  })
  return error ? pesanGalatAuth(error) : null
}

/** Email + password = cara masuk cadangan. */
export async function masukEmail(email: string, password: string): Promise<string | null> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password })
  return error ? pesanGalatAuth(error) : null
}

/** Kirim link "atur password" ke email. Link membuka /atur-password. */
export async function kirimLinkAturPassword(email: string): Promise<string | null> {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: window.location.origin + '/atur-password',
  })
  return error ? pesanGalatAuth(error) : null
}

export async function simpanPasswordBaru(password: string): Promise<string | null> {
  const { error } = await supabase.auth.updateUser({ password })
  return error ? pesanGalatAuth(error) : null
}

/**
 * Keluar dari perangkat ini saja. (Bawaan supabase-js `global` ikut mengeluarkan
 * akun yang sama di HP/komputer lain.)
 */
export async function keluar(): Promise<void> {
  await supabase.auth.signOut({ scope: 'local' })
  queryClient.clear()
  await hapusCachePerangkat()
}

/**
 * Keluar, kecuali antrean perangkat belum kosong (RENCANA-TABLET 3.4): nota yang belum terkirim
 * akan terkirim atas nama akun yang masuk berikutnya. Mengembalikan pesan penolakan, atau null.
 */
export async function cobaKeluar(): Promise<string | null> {
  let sisa: Awaited<ReturnType<typeof antrean.daftar>> = []
  try {
    sisa = await antrean.daftar()
  } catch {
    // Penyimpanan perangkat tidak bisa dibaca: jangan mengunci tombol Keluar.
  }
  const tolak = pesanTolakKeluar(sisa)
  if (tolak) return tolak
  await keluar()
  return null
}
