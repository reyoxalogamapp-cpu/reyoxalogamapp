import { describe, expect, it } from 'vitest'
import {
  arahKasBayar,
  arahKasCatat,
  cekBayarHutang,
  cekCatatHutang,
  judulBayar,
  judulCatatan,
  PIHAK_ARAH,
  teksCaraCatat,
} from './hutangPiutang'

describe('hutang/piutang tanpa nota (0015)', () => {
  it('piutang dikelompokkan dengan sisa pembeli, hutang dengan sisa ke penjual', () => {
    expect(PIHAK_ARAH).toEqual({ piutang: 'pembeli', hutang: 'penjual' })
  })
  it('kas saat dicatat: piutang = uang keluar, hutang = uang masuk, hutang lama = tetap', () => {
    expect(arahKasCatat('piutang', true)).toBe('keluar')
    expect(arahKasCatat('hutang', true)).toBe('masuk')
    expect(arahKasCatat('piutang', false)).toBeNull()
    expect(arahKasCatat('hutang', false)).toBeNull()
  })
  it('kas saat dibayar: piutang dibayar = masuk, hutang dibayar = keluar', () => {
    expect(arahKasBayar('piutang')).toBe('masuk')
    expect(arahKasBayar('hutang')).toBe('keluar')
    expect(judulBayar('piutang')).toBe('Terima pembayaran')
    expect(judulBayar('hutang')).toBe('Bayar hutang')
  })
  it('judul & pilihan cara catat', () => {
    expect(judulCatatan({ arah: 'piutang', lewat_kas: true })).toBe('Piutang tanpa nota')
    expect(judulCatatan({ arah: 'hutang', lewat_kas: false })).toBe('Hutang lama')
    expect(teksCaraCatat('piutang', true).judul).toBe('Uang dipinjamkan sekarang')
    expect(teksCaraCatat('hutang', true).judul).toBe('Uang dipinjam sekarang')
    expect(teksCaraCatat('hutang', false)).toEqual({ judul: 'Hutang lama', keterangan: 'Sudah ada sebelum dicatat di aplikasi. Kas tidak berubah.' })
  })
  it('cekCatatHutang (pesan sama dengan simpan_hutang_piutang)', () => {
    expect(cekCatatHutang(false, 1000)).toBe('Pilih nama orangnya dulu.')
    expect(cekCatatHutang(true, null)).toBe('Jumlah harus lebih dari 0')
    expect(cekCatatHutang(true, 0)).toBe('Jumlah harus lebih dari 0')
    expect(cekCatatHutang(true, 1)).toBeNull()
  })
  it('cekBayarHutang (pesan sama dengan bayar_hutang_piutang)', () => {
    expect(cekBayarHutang(1000, 0)).toBe('Sudah lunas')
    expect(cekBayarHutang(0, 5000)).toBe('Jumlah pembayaran harus lebih dari 0')
    expect(cekBayarHutang(5001, 5000)).toBe('Jumlah pembayaran tidak boleh lebih dari sisa')
    expect(cekBayarHutang(5000, 5000)).toBeNull()
    expect(cekBayarHutang(1, 5000)).toBeNull()
  })
})
