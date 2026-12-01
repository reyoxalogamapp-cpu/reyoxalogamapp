import { describe, expect, it } from 'vitest'
import { hariIniJakarta, tanggalPanjangDari } from './tanggal'

describe('tanggal (Asia/Jakarta)', () => {
  it('kolom date dari database tidak bergeser hari', () => {
    expect(tanggalPanjangDari('2026-11-30')).toBe('30 November 2026')
    expect(tanggalPanjangDari('2027-01-01')).toBe('1 Januari 2027')
  })
  it('hari ini menurut jam Jakarta', () => {
    // 30 Nov 2026 pukul 18.30 UTC = 1 Des 2026 pukul 01.30 WIB
    expect(hariIniJakarta(new Date('2026-11-30T18:30:00Z'))).toBe('2026-12-01')
    expect(hariIniJakarta(new Date('2026-11-30T16:59:00Z'))).toBe('2026-11-30')
  })
})
