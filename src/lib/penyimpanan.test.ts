import { describe, expect, it } from 'vitest'
import { bulatkanPerkiraan, hitungPemakaian, teksPersen, ukuranFile } from './penyimpanan'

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
