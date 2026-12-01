import { pesanGalatAuth } from './pesanAuth'
import { queryClient } from './queryClient'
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
}
