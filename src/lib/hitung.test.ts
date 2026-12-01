import { describe, expect, it } from 'vitest'
import { kaliKgHarga } from './hitung'

describe('kaliKgHarga (sama dengan round() di database)', () => {
  it('angka SPEC 4 & 12', () => {
    expect(kaliKgHarga(245.5, 120000)).toBe(29460000)
    expect(kaliKgHarga(1250, 25000)).toBe(31250000)
    expect(kaliKgHarga(12.0, 122000)).toBe(1464000)
    expect(kaliKgHarga(29, 25000)).toBe(725000)
  })
  it('tanpa galat pecahan & pembulatan ,5 ke atas', () => {
    // 12,3 × 100.005 = 1.230.061,5 → 1.230.062 (floating point biasa memberi 1.230.061)
    expect(kaliKgHarga(12.3, 100005)).toBe(1230062)
    expect(kaliKgHarga(0.1, 3)).toBe(0)
    expect(kaliKgHarga(0.5, 3)).toBe(2)
  })
})
