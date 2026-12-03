import { describe, expect, it } from 'vitest'
import { bulatkanPerkiraan, fotoSebelum, hitungPemakaian, teksPersen, ukuranFile } from './penyimpanan'

describe('pemakaian penyimpanan', () => {
  it('ukuran file: KB / MB / GB desimal', () => {
    expect(ukuranFile(0)).toBe('0 KB')
    expect(ukuranFile(400)).toBe('0 KB')
    expect(ukuranFile(86093)).toBe('86 KB')
    expect(ukuranFile(999_499)).toBe('999 KB')
    expect(ukuranFile(999_500)).toBe('1,0 MB')
    expect(ukuranFile(12_345_678)).toBe('12,3 MB')
    expect(ukuranFile(999_949_999)).toBe('999,9 MB')
    expect(ukuranFile(1_000_000_000)).toBe('1 GB')
    expect(ukuranFile(1_020_000_000)).toBe('1,02 GB')
  })
  it('persen: kecil sekali, satu desimal dibulatkan ke bawah, maksimal 100%', () => {
    expect(teksPersen(0)).toBe('0%')
    expect(teksPersen(0.0086)).toBe('kurang dari 0,1%')
    expect(teksPersen(12.39)).toBe('12,3%')
    expect(teksPersen(99.99)).toBe('99,9%')
    expect(teksPersen(130)).toBe('100%')
  })
  it('foto proyek sekarang: 1 foto 86 KB → muat ±11.600 foto lagi, aman', () => {
    const p = hitungPemakaian({ foto_byte: 86093, foto_jumlah: 1, lain_byte: 0 })
    expect(p.terpakai).toBe(86093)
    expect(p.sisa).toBe(1_000_000_000 - 86093)
    expect(p.perFoto).toBe(86093)
    expect(p.muatLagi).toBe(11_600)
    expect(p.status).toBe('aman')
  })
  it('logo ikut dihitung; belum ada foto → tanpa perkiraan', () => {
    const p = hitungPemakaian({ foto_byte: 0, foto_jumlah: 0, lain_byte: 52_000 })
    expect(p.terpakai).toBe(52_000)
    expect(p.perFoto).toBeNull()
    expect(p.muatLagi).toBeNull()
  })
  it('status: ≥ 80% hampir penuh, ≥ 100% penuh (sisa tidak minus)', () => {
    expect(hitungPemakaian({ foto_byte: 799_999_999, foto_jumlah: 4000, lain_byte: 0 }).status).toBe('aman')
    expect(hitungPemakaian({ foto_byte: 800_000_000, foto_jumlah: 4000, lain_byte: 0 }).status).toBe('hampir')
    const penuh = hitungPemakaian({ foto_byte: 1_000_000_000, foto_jumlah: 5000, lain_byte: 10 })
    expect(penuh.status).toBe('penuh')
    expect(penuh.sisa).toBe(0)
    expect(penuh.muatLagi).toBe(0)
  })
  it('angka dari database bisa berupa string (bigint) → tetap dihitung', () => {
    const p = hitungPemakaian({ foto_byte: '200000' as unknown as number, foto_jumlah: 2, lain_byte: '0' as unknown as number })
    expect(p.terpakai).toBe(200000)
    expect(p.perFoto).toBe(100000)
  })
  it('perkiraan dibulatkan ke bawah', () => {
    expect(bulatkanPerkiraan(11_614.7)).toBe(11_600)
    expect(bulatkanPerkiraan(642)).toBe(640)
    expect(bulatkanPerkiraan(7.9)).toBe(7)
    expect(bulatkanPerkiraan(-3)).toBe(0)
  })
})

describe('hapus foto lama', () => {
  const perHari = [
    { tanggal: '2026-06-01', foto: 3, byte: 600_000 },
    { tanggal: '2026-09-02', foto: 2, byte: 300_000 },
    { tanggal: '2026-09-03', foto: 1, byte: 100_000 },
    { tanggal: '2026-12-02', foto: 1, byte: 86_093 },
    { tanggal: 'bukan-tanggal', foto: 9, byte: 9 },
  ]
  it('hanya tanggal SEBELUM batas (batas tidak ikut), folder aneh diabaikan', () => {
    expect(fotoSebelum(perHari, '2026-09-03')).toEqual({ hari: ['2026-06-01', '2026-09-02'], foto: 5, byte: 900_000 })
    expect(fotoSebelum(perHari, '2026-12-03')).toEqual({ hari: ['2026-06-01', '2026-09-02', '2026-09-03', '2026-12-02'], foto: 7, byte: 1_086_093 })
    expect(fotoSebelum(perHari, '2026-01-01')).toEqual({ hari: [], foto: 0, byte: 0 })
  })
  it('angka bigint dari database (string) tetap dijumlah', () => {
    expect(fotoSebelum([{ tanggal: '2026-01-02', foto: '2' as unknown as number, byte: '1000' as unknown as number }], '2026-02-01').byte).toBe(1000)
  })
})
