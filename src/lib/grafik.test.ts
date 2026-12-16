import { describe, expect, it } from 'vitest'
import { perHari, persenBanding, rpRingkas, sumbuRapi, tujuhHari, untungPerLogam } from './grafik'

describe('format & sumbu grafik', () => {
  it('rupiah ringkas', () => {
    expect(rpRingkas(7245000)).toBe('7,2 jt')
    expect(rpRingkas(850000)).toBe('850 rb')
    expect(rpRingkas(1200000000)).toBe('1,2 M')
    expect(rpRingkas(-350233)).toBe('−350,2 rb')
    expect(rpRingkas(0)).toBe('0')
  })
  it('sumbu rapi 1/2/2,5/5 × 10^k, atas ≥ maks', () => {
    expect(sumbuRapi(7245000)).toEqual([0, 2000000, 4000000, 6000000, 8000000])
    expect(sumbuRapi(100)).toEqual([0, 25, 50, 75, 100])
    expect(sumbuRapi(0)).toEqual([0])
  })
})

describe('per hari (Jakarta)', () => {
  const nota = [
    { jenis: 'beli', total: 2189000, total_berat: 41, tanggal: '2026-12-01T03:00:00Z' },
    { jenis: 'jual', total: 7245000, total_berat: 57.5, tanggal: '2026-12-01T04:00:00Z' },
    { jenis: 'beli', total: 100000, total_berat: 0.1, tanggal: '2026-11-30T18:00:00Z' }, // 1 Des 01.00 WIB
    { jenis: 'beli', total: 50000, total_berat: 0.2, tanggal: '2026-12-02T03:00:00Z' },
    { jenis: 'langsung', total: 5040000, total_berat: 40, tanggal: '2026-12-01T05:00:00Z' },
  ]
  it('bulan berjalan sampai hari ini; tanggal ikut jam Jakarta; langsung tidak dihitung', () => {
    const h = perHari(nota, '2026-12', new Date('2026-12-02T10:00:00Z'))
    expect(h.map((x) => x.tanggal)).toEqual(['2026-12-01', '2026-12-02'])
    expect(h[0]).toEqual({ tanggal: '2026-12-01', beli: 2289000, jual: 7245000, kgBeli: 41.1, kgJual: 57.5 })
    expect(h[1].beli).toBe(50000)
  })
  it('bulan lalu: semua hari dalam bulan', () => {
    expect(perHari([], '2026-11', new Date('2026-12-02T10:00:00Z'))).toHaveLength(30)
  })
  it('7 hari terakhir, lama → baru', () => {
    const t = tujuhHari(nota, new Date('2026-12-02T10:00:00Z'))
    expect(t.map((x) => x.tanggal)).toEqual(['2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02'])
    expect(t[5].jual).toBe(7245000)
  })
})

describe('untung per logam', () => {
  const barang = [
    { id: 1, nama: 'Tembaga', warna: '#B4632F' },
    { id: 2, nama: 'Aluminium', warna: '#9AA3AD' },
    { id: 3, nama: 'Kuningan', warna: '#C9A227' },
  ]
  it('jual = jumlah − HPP keluar; langsung = jumlah − jumlah beli; urut terbesar (S4 + S5)', () => {
    const u = untungPerLogam(
      [
        { barang_id: 1, jenis: 'jual', jumlah: 7245000, jumlah_beli: 0, hpp_keluar: 6905359 },
        { barang_id: 1, jenis: 'langsung', jumlah: 5040000, jumlah_beli: 4800000, hpp_keluar: 0 },
        { barang_id: 2, jenis: 'jual', jumlah: 100000, jumlah_beli: 0, hpp_keluar: 120000 },
      ],
      barang,
    )
    expect(u.map((x) => [x.nama, x.untung])).toEqual([
      ['Tembaga', 579641],
      ['Aluminium', -20000],
    ])
  })
  it('lebih dari maks → "Lainnya", jumlah total tetap', () => {
    const item = [1, 2, 3].map((id) => ({ barang_id: id, jenis: 'jual', jumlah: id * 1000, jumlah_beli: 0, hpp_keluar: 0 }))
    const u = untungPerLogam(item, barang, 2)
    expect(u.map((x) => x.nama)).toEqual(['Kuningan', 'Lainnya (2 logam)'])
    expect(u.reduce((s, x) => s + x.untung, 0)).toBe(6000)
  })
})

describe('persenBanding (hari ini vs kemarin)', () => {
  it('persen bulat, naik/turun; kemarin 0 → null', () => {
    expect(persenBanding(100, 80)).toBe(25)
    expect(persenBanding(60, 80)).toBe(-25)
    expect(persenBanding(80, 80)).toBe(0)
    expect(persenBanding(0, 80)).toBe(-100)
    expect(persenBanding(1, 3)).toBe(-67)
    expect(persenBanding(500, 0)).toBeNull()
    expect(persenBanding(0, 0)).toBeNull()
  })
})
