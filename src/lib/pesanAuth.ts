/**
 * Pesan galat login dalam Bahasa Indonesia sederhana.
 * Fungsi murni (tanpa Supabase) supaya mudah diuji.
 */

export interface GalatAuth {
  code?: string
  status?: number
  name?: string
  message?: string
}

export const PESAN_KONEKSI = 'Tidak bisa terhubung ke server. Periksa internet lalu coba lagi.'
const PESAN_UMUM = 'Terjadi kesalahan. Coba lagi sebentar lagi.'

const PESAN_KODE: Record<string, string> = {
  invalid_credentials: 'Email atau password salah.',
  email_not_confirmed: 'Email ini belum dikonfirmasi. Buka email konfirmasi di kotak masuk Anda.',
  over_request_rate_limit: 'Terlalu sering mencoba. Tunggu beberapa menit lalu coba lagi.',
  over_email_send_rate_limit: 'Terlalu sering meminta email. Tunggu beberapa menit lalu coba lagi.',
  weak_password: 'Password terlalu lemah. Gunakan minimal 8 karakter, campur huruf dan angka.',
  same_password: 'Password baru harus berbeda dari password lama.',
  user_banned: 'Akun ini diblokir. Hubungi owner Reyoxa Logam.',
  email_address_invalid: 'Format email tidak valid.',
  validation_failed: 'Isian belum lengkap atau formatnya salah.',
  otp_expired: 'Link sudah kedaluwarsa atau sudah pernah dipakai. Minta link baru.',
  session_not_found: 'Sesi sudah berakhir. Silakan masuk lagi.',
  refresh_token_not_found: 'Sesi sudah berakhir. Silakan masuk lagi.',
  access_denied: 'Masuk dibatalkan.',
}

export function pesanGalatAuth(galat: GalatAuth | null | undefined): string {
  if (!galat) return PESAN_UMUM
  if (galat.code && PESAN_KODE[galat.code]) return PESAN_KODE[galat.code]
  // Jaringan putus / server tidak terjangkau (supabase-js: AuthRetryableFetchError, status 0)
  if (galat.name === 'AuthRetryableFetchError' || galat.status === 0 || galat.message === 'Failed to fetch') {
    return PESAN_KONEKSI
  }
  if (galat.status === 429) return PESAN_KODE.over_request_rate_limit
  return PESAN_UMUM
}

/**
 * Galat yang dikirim balik Supabase lewat alamat (mis. link atur password kedaluwarsa,
 * atau masuk Google dibatalkan): `?error=…&error_code=…` atau `#error=…`.
 */
export function galatDariUrl(href: string): string | null {
  const url = new URL(href)
  for (const bagian of [url.search, url.hash]) {
    const p = new URLSearchParams(bagian.replace(/^[?#]/, ''))
    const kode = p.get('error_code') ?? p.get('error')
    if (kode) return pesanGalatAuth({ code: kode, message: p.get('error_description') ?? undefined })
  }
  return null
}

/** Syarat password baru. Mengembalikan pesan galat, atau null bila sudah benar. */
export function cekPasswordBaru(password: string, ulangi: string): string | null {
  if (password.length < 8) return 'Password minimal 8 karakter.'
  if (password !== ulangi) return 'Kedua password belum sama.'
  return null
}
