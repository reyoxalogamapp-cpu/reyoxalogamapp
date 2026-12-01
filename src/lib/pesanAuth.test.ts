import { describe, expect, it } from 'vitest'
import { PESAN_KONEKSI, cekPasswordBaru, galatDariUrl, pesanGalatAuth } from './pesanAuth'

describe('pesanGalatAuth', () => {
  it('menerjemahkan kode galat Supabase', () => {
    expect(pesanGalatAuth({ code: 'invalid_credentials', status: 400 })).toBe('Email atau password salah.')
    expect(pesanGalatAuth({ code: 'otp_expired' })).toMatch(/kedaluwarsa/)
  })

  it('mengenali internet putus', () => {
    expect(pesanGalatAuth({ name: 'AuthRetryableFetchError', status: 0 })).toBe(PESAN_KONEKSI)
    expect(pesanGalatAuth({ message: 'Failed to fetch' })).toBe(PESAN_KONEKSI)
  })

  it('memakai pesan umum untuk galat tak dikenal (tanpa membocorkan teks Inggris)', () => {
    expect(pesanGalatAuth({ code: 'kode_aneh', message: 'Something broke' })).toBe(
      'Terjadi kesalahan. Coba lagi sebentar lagi.',
    )
    expect(pesanGalatAuth(null)).toBe('Terjadi kesalahan. Coba lagi sebentar lagi.')
  })
})

describe('galatDariUrl', () => {
  it('membaca galat di hash (link atur password kedaluwarsa)', () => {
    const href =
      'https://reyoxa.onrender.com/atur-password#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid'
    expect(galatDariUrl(href)).toMatch(/kedaluwarsa/)
  })

  it('membaca galat di query string (masuk Google dibatalkan)', () => {
    expect(galatDariUrl('https://reyoxa.onrender.com/?error=access_denied&error_description=x')).toBe('Masuk dibatalkan.')
  })

  it('null bila tidak ada galat', () => {
    expect(galatDariUrl('https://reyoxa.onrender.com/nota/12?jenis=beli#atas')).toBeNull()
  })
})

describe('cekPasswordBaru', () => {
  it('minimal 8 karakter dan harus sama', () => {
    expect(cekPasswordBaru('pendek', 'pendek')).toBe('Password minimal 8 karakter.')
    expect(cekPasswordBaru('rahasia-123', 'rahasia-124')).toBe('Kedua password belum sama.')
    expect(cekPasswordBaru('rahasia-123', 'rahasia-123')).toBeNull()
  })
})
