import { describe, expect, it } from 'vitest'
import { hariIniJakarta, tanggalJamNota, tanggalJamPendek, tanggalPanjangDari } from './tanggal'

describe('tanggal (Asia/Jakarta)', () => {
  it('kolom date dari database tidak bergeser hari', () => {
    expect(tanggalPanjangDari('2026-11-30')).toBe('30 November 2026')
    expect(tanggalPanjangDari('2027-01-01')).toBe('1 Januari 2027')
  })
  it('waktu nota: "29 November 2026 · 10.24" (SPEC 9), jam Jakarta', () => {
    expect(tanggalJamNota('2026-11-29T03:24:00Z')).toBe('29 November 2026 · 10.24')
    expect(tanggalJamNota('2026-11-30T17:05:00Z')).toBe('1 Desember 2026 · 00.05')
  })
  it('waktu ringkas untuk daftar nota', () => {
    expect(tanggalJamPendek('2026-12-01T07:52:00Z')).toBe('1 Des 2026 · 14.52')
  })
  it('hari ini menurut jam Jakarta', () => {
    // 30 Nov 2026 pukul 18.30 UTC = 1 Des 2026 pukul 01.30 WIB
    expect(hariIniJakarta(new Date('2026-11-30T18:30:00Z'))).toBe('2026-12-01')
    expect(hariIniJakarta(new Date('2026-11-30T16:59:00Z'))).toBe('2026-11-30')
  })
})
