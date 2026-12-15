import { describe, expect, it } from 'vitest'
import {
  akhirBulan,
  cocokPilihan,
  jumlahHari,
  ketukTanggal,
  kisiBulan,
  pilihanCepat,
  posisiDalamRentang,
  tanggalLengkap,
  teksRentang,
} from './kalender'

describe('kisiBulan', () => {
  it('Desember 2026 mulai Selasa: 1 sel kosong di depan, selalu 42 sel', () => {
    const k = kisiBulan('2026-12')
    expect(k).toHaveLength(42)
    expect(k[0]).toBeNull()
    expect(k[1]).toBe('2026-12-01')
    expect(k[31]).toBe('2026-12-31')
    expect(k[32]).toBeNull()
    expect(k.filter(Boolean)).toHaveLength(31)
  })
  it('bulan yang mulai Senin tidak punya sel kosong di depan; Februari kabisat 29 hari', () => {
    expect(kisiBulan('2027-02')[0]).toBe('2027-02-01')
    expect(kisiBulan('2028-02').filter(Boolean)).toHaveLength(29)
    // 1 Feb 2026 = Minggu → kolom ke-7
    expect(kisiBulan('2026-02')[6]).toBe('2026-02-01')
  })
})

describe('pilihan cepat', () => {
  const p = pilihanCepat('2026-12-16')
  it('hari ini, kemarin, 7 hari, bulan ini, bulan lalu', () => {
    expect(p.map((x) => [x.id, x.dari, x.sampai])).toEqual([
      ['hari-ini', '2026-12-16', '2026-12-16'],
      ['kemarin', '2026-12-15', '2026-12-15'],
      ['7-hari', '2026-12-10', '2026-12-16'],
      ['bulan-ini', '2026-12-01', '2026-12-16'],
      ['bulan-lalu', '2026-11-01', '2026-11-30'],
    ])
  })
  it('awal Januari: bulan lalu = Desember tahun sebelumnya', () => {
    const j = pilihanCepat('2027-01-01')
    expect(j.find((x) => x.id === 'bulan-lalu')).toMatchObject({ dari: '2026-12-01', sampai: '2026-12-31' })
    expect(j.find((x) => x.id === 'kemarin')).toMatchObject({ dari: '2026-12-31' })
  })
  it('cocokPilihan mengenali rentang yang sama', () => {
    expect(cocokPilihan({ dari: '2026-12-01', sampai: '2026-12-16' }, '2026-12-16')?.teks).toBe('Bulan ini')
    expect(cocokPilihan({ dari: '2026-12-02', sampai: '2026-12-16' }, '2026-12-16')).toBeUndefined()
  })
  it('akhirBulan', () => {
    expect(akhirBulan('2026-02')).toBe('2026-02-28')
    expect(akhirBulan('2028-02')).toBe('2028-02-29')
    expect(akhirBulan('2026-12')).toBe('2026-12-31')
  })
})

describe('teks rentang', () => {
  it('berbagai bentuk', () => {
    expect(teksRentang({ dari: null, sampai: null })).toBe('Semua tanggal')
    expect(teksRentang({ dari: '2026-12-15', sampai: '2026-12-15' })).toBe('Selasa, 15 Des 2026')
    expect(teksRentang({ dari: '2026-12-01', sampai: '2026-12-15' })).toBe('1–15 Des 2026')
    expect(teksRentang({ dari: '2026-11-28', sampai: '2026-12-15' })).toBe('28 Nov – 15 Des 2026')
    expect(teksRentang({ dari: '2025-12-28', sampai: '2026-01-03' })).toBe('28 Des 2025 – 3 Jan 2026')
    expect(teksRentang({ dari: '2026-12-01', sampai: null })).toBe('Sejak 1 Des 2026')
    expect(teksRentang({ dari: null, sampai: '2026-12-15' })).toBe('Sampai 15 Des 2026')
  })
  it('label lengkap & jumlah hari', () => {
    expect(tanggalLengkap('2026-12-15')).toBe('Selasa, 15 Desember 2026')
    expect(jumlahHari('2026-12-01', '2026-12-16')).toBe(16)
    expect(jumlahHari('2026-12-16', '2026-12-16')).toBe(1)
    expect(jumlahHari('2026-02-27', '2026-03-02')).toBe(4)
  })
})

describe('ketukTanggal', () => {
  it('ketukan pertama memulai, kedua menyelesaikan (ditukar bila lebih awal)', () => {
    const a = ketukTanggal({ dari: null, sampai: null }, '2026-12-10')
    expect(a).toEqual({ dari: '2026-12-10', sampai: null, selesai: false })
    expect(ketukTanggal(a, '2026-12-14')).toEqual({ dari: '2026-12-10', sampai: '2026-12-14', selesai: true })
    expect(ketukTanggal(a, '2026-12-03')).toEqual({ dari: '2026-12-03', sampai: '2026-12-10', selesai: true })
    expect(ketukTanggal(a, '2026-12-10')).toEqual({ dari: '2026-12-10', sampai: '2026-12-10', selesai: true })
  })
  it('rentang lengkap lalu diketuk lagi → mulai rentang baru', () => {
    expect(ketukTanggal({ dari: '2026-12-01', sampai: '2026-12-05' }, '2026-12-09')).toEqual({ dari: '2026-12-09', sampai: null, selesai: false })
  })
})

describe('posisiDalamRentang', () => {
  it('ujung, dalam, luar; sampai kosong = pratinjau satu hari', () => {
    expect(posisiDalamRentang('2026-12-01', '2026-12-01', '2026-12-05')).toBe('awal')
    expect(posisiDalamRentang('2026-12-03', '2026-12-01', '2026-12-05')).toBe('dalam')
    expect(posisiDalamRentang('2026-12-05', '2026-12-01', '2026-12-05')).toBe('akhir')
    expect(posisiDalamRentang('2026-12-06', '2026-12-01', '2026-12-05')).toBeNull()
    expect(posisiDalamRentang('2026-12-01', '2026-12-01', null)).toBe('tunggal')
    expect(posisiDalamRentang('2026-12-01', null, null)).toBeNull()
  })
  it('pratinjau ke belakang (arah sebelum awal) tetap benar', () => {
    expect(posisiDalamRentang('2026-11-28', '2026-12-01', '2026-11-28')).toBe('awal')
    expect(posisiDalamRentang('2026-12-01', '2026-12-01', '2026-11-28')).toBe('akhir')
  })
})
