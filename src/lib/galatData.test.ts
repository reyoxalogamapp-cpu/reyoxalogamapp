import { describe, expect, it } from 'vitest'
import { PESAN_GAGAL_SIMPAN, PESAN_TANPA_IZIN, pesanGalatData } from './galatData'
import { PESAN_KONEKSI } from './pesanAuth'

describe('pesanGalatData', () => {
  it('data kembar memakai pesan khusus', () => {
    expect(pesanGalatData({ code: '23505', message: 'duplicate key' }, 'Nama customer sudah ada.')).toBe(
      'Nama customer sudah ada.',
    )
  })
  it('tanpa izin (RLS / izin kolom)', () => {
    expect(pesanGalatData({ code: '42501', message: 'permission denied for table barang' })).toBe(PESAN_TANPA_IZIN)
  })
  it('pesan dari fungsi database diteruskan apa adanya', () => {
    const m = 'Stok awal hanya bisa diisi sebelum ada nota atau audit. Gunakan Audit stok.'
    expect(pesanGalatData({ code: 'P0001', message: m })).toBe(m)
  })
  it('internet putus', () => {
    expect(pesanGalatData({ message: 'TypeError: Failed to fetch' })).toBe(PESAN_KONEKSI)
  })
  it('galat lain tidak membocorkan teks Inggris', () => {
    expect(pesanGalatData({ code: 'XX000', message: 'internal error' })).toBe(PESAN_GAGAL_SIMPAN)
    expect(pesanGalatData(null)).toBe(PESAN_GAGAL_SIMPAN)
  })
})
