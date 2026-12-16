import { describe, expect, it } from 'vitest'
import {
  bulanIni,
  geserBulan,
  geserHari,
  hariIniJakarta,
  jam,
  mundurBulan,
  namaBulan,
  namaBulanSaja,
  rentangBulan,
  sapaan,
  tanggalCap,
  tanggalHariBulan,
  tanggalJamNota,
  tanggalJamPendek,
  tanggalPanjangDari,
  tanggalPendekDari,
} from './tanggal'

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

describe('bulan & tanggal pendek (Audit, Laporan)', () => {
  it('bulan berjalan menurut jam Jakarta', () => {
    expect(bulanIni(new Date('2026-11-30T17:30:00Z'))).toBe('2026-12')
    expect(bulanIni(new Date('2026-11-30T16:30:00Z'))).toBe('2026-11')
  })
  it('geser bulan melewati tahun', () => {
    expect(geserBulan('2026-12', 1)).toBe('2027-01')
    expect(geserBulan('2027-01', -1)).toBe('2026-12')
    expect(geserBulan('2026-11', -13)).toBe('2025-10')
  })
  it('nama bulan', () => {
    expect(namaBulan('2026-11')).toBe('November 2026')
    expect(namaBulanSaja('2027-01')).toBe('Januari')
  })
  it('rentang bulan untuk query (akhir tidak termasuk)', () => {
    expect(rentangBulan('2026-12')).toEqual({
      awal: '2026-12-01T00:00:00+07:00',
      akhir: '2027-01-01T00:00:00+07:00',
      tglAwal: '2026-12-01',
      tglAkhir: '2027-01-01',
    })
  })
  it('geser hari', () => {
    expect(geserHari('2026-11-30', 1)).toBe('2026-12-01')
    expect(geserHari('2026-03-01', -1)).toBe('2026-02-28')
  })
  it('tanggal pendek, hari-bulan, dan jam (Jakarta)', () => {
    expect(tanggalPendekDari('2026-11-29')).toBe('Minggu, 29 Nov 2026')
    expect(tanggalHariBulan('2026-11-28T18:00:00Z')).toBe('29 Nov')
    expect(jam('2026-12-01T07:52:00Z')).toBe('14.52')
  })
})

describe('mundurBulan', () => {
  it('mundur n bulan; hari dipotong ke akhir bulan; lintas tahun', () => {
    expect(mundurBulan('2026-12-03', 3)).toBe('2026-09-03')
    expect(mundurBulan('2026-12-03', 12)).toBe('2025-12-03')
    expect(mundurBulan('2026-05-31', 3)).toBe('2026-02-28')
    expect(mundurBulan('2028-05-31', 3)).toBe('2028-02-29')
    expect(mundurBulan('2027-01-15', 1)).toBe('2026-12-15')
    expect(mundurBulan('2026-03-31', 1)).toBe('2026-02-28')
  })
})

describe('tanggalCap & sapaan', () => {
  it('tanggal cap LUNAS huruf besar', () => {
    expect(tanggalCap('2026-12-16')).toBe('16 DES 2026')
    expect(tanggalCap('2027-05-01')).toBe('1 MEI 2027')
    expect(tanggalCap('2027-08-31')).toBe('31 AGU 2027')
  })
  it('sapaan menurut jam Jakarta (UTC+7)', () => {
    expect(sapaan(new Date('2026-12-15T21:30:00Z'))).toBe('Selamat pagi') // 04.30
    expect(sapaan(new Date('2026-12-16T03:59:00Z'))).toBe('Selamat pagi') // 10.59
    expect(sapaan(new Date('2026-12-16T04:00:00Z'))).toBe('Selamat siang') // 11.00
    expect(sapaan(new Date('2026-12-16T08:00:00Z'))).toBe('Selamat sore') // 15.00
    expect(sapaan(new Date('2026-12-16T11:00:00Z'))).toBe('Selamat malam') // 18.00
    expect(sapaan(new Date('2026-12-15T20:59:00Z'))).toBe('Selamat malam') // 03.59
  })
})
