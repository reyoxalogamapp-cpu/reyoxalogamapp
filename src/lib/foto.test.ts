import { describe, expect, it } from 'vitest'
import { GalatFoto, LANGKAH_KOMPRES, pathFoto, pathKecil, pesanGalatFoto, ukuranTarget } from './foto'
import { PESAN_KONEKSI } from './pesanAuth'

describe('foto stok (SPEC 5.4)', () => {
  it('sisi terpanjang 1600 px, tidak pernah diperbesar', () => {
    expect(ukuranTarget(4000, 3000, 1600)).toEqual({ lebar: 1600, tinggi: 1200 })
    expect(ukuranTarget(3000, 4000, 1600)).toEqual({ lebar: 1200, tinggi: 1600 })
    expect(ukuranTarget(800, 600, 1600)).toEqual({ lebar: 800, tinggi: 600 })
    expect(ukuranTarget(4000, 1, 360)).toEqual({ lebar: 360, tinggi: 1 })
  })
  it('kompres dimulai 1600 px / JPEG 0,7 lalu turun bertahap', () => {
    expect(LANGKAH_KOMPRES[0]).toEqual({ sisi: 1600, kualitas: 0.7 })
    for (let i = 1; i < LANGKAH_KOMPRES.length; i++) {
      const a = LANGKAH_KOMPRES[i - 1]
      const b = LANGKAH_KOMPRES[i]
      expect(b.sisi * b.kualitas).toBeLessThan(a.sisi * a.kualitas)
    }
  })
  it('path per tanggal: foto-stok/<tanggal>/<uuid>.jpg dan foto kecil di sampingnya', () => {
    const p = pathFoto('2026-12-01', '3f2a')
    expect(p).toBe('2026-12-01/3f2a.jpg')
    expect(pathKecil(p)).toBe('2026-12-01/3f2a_kecil.jpg')
  })
  it('pesan galat dalam Bahasa Indonesia', () => {
    expect(pesanGalatFoto(new GalatFoto('File ini bukan foto.'))).toBe('File ini bukan foto.')
    expect(pesanGalatFoto({ message: 'Failed to fetch' })).toBe(PESAN_KONEKSI)
    expect(pesanGalatFoto({ statusCode: '413', message: 'The object exceeded the maximum allowed size' })).toBe('Ukuran foto terlalu besar.')
    expect(pesanGalatFoto({ statusCode: '415', message: 'mime type image/png is not supported' })).toBe(
      'Jenis file tidak didukung. Pakai foto JPEG.',
    )
    expect(pesanGalatFoto({ statusCode: '403', message: 'new row violates row-level security policy' })).toBe(
      'Anda tidak punya izin untuk perubahan ini.',
    )
  })
})
