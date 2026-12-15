import { describe, expect, it } from 'vitest'
import {
  arahKasSaldo,
  BAYAR_KOSONG,
  cekBayar,
  cekCatatSaldo,
  hasilBayar,
  isianDariNilai,
  judulRiwayat,
  PESAN_BELUM_LUNAS_PENUH,
  kelompokkanSaldo,
  namaJenisSaldo,
  nilaiBayar,
  saldoDari,
  type BarisSaldo,
} from './saldo'

describe('pembayaran satu sisi nota (sama dengan simpan_nota 0013 & 0015)', () => {
  const T = 7245000
  it('Lunas tanpa saldo = dibayar penuh (dp 0, isian DP diabaikan)', () => {
    expect(nilaiBayar(T, BAYAR_KOSONG)).toEqual({ potong: 0, dp: 0, belum: false })
    expect(hasilBayar(T, BAYAR_KOSONG)).toEqual({ potong: 0, tunai: T, sisa: 0 })
    expect(nilaiBayar(T, { ...BAYAR_KOSONG, dp: 2000000 })).toEqual({ potong: 0, dp: 0, belum: false })
  })
  it('Belum lunas tanpa saldo: dibayar sebagian, atau tidak dibayar sama sekali (hutang penuh)', () => {
    const sebagian = { potong: null, lunas: false, dp: 2000000 }
    expect(nilaiBayar(T, sebagian)).toEqual({ potong: 0, dp: 2000000, belum: true })
    expect(hasilBayar(T, sebagian)).toEqual({ potong: 0, tunai: 2000000, sisa: 5245000 })
    const nol = { potong: null, lunas: false, dp: null }
    expect(nilaiBayar(T, nol)).toEqual({ potong: 0, dp: 0, belum: true })
    expect(hasilBayar(T, nol)).toEqual({ potong: 0, tunai: 0, sisa: T })
  })
  it('saldo + sisanya dibayar sekarang: dp = total − saldo', () => {
    const b = { potong: 5000000, lunas: true, dp: 999 }
    expect(nilaiBayar(T, b)).toEqual({ potong: 5000000, dp: 2245000, belum: false })
    expect(hasilBayar(T, b)).toEqual({ potong: 5000000, tunai: 2245000, sisa: 0 })
  })
  it('saldo + belum lunas: dp = uang yang dibayar (boleh kosong)', () => {
    expect(hasilBayar(T, { potong: 5000000, lunas: false, dp: null })).toEqual({ potong: 5000000, tunai: 0, sisa: 2245000 })
    expect(hasilBayar(T, { potong: 5000000, lunas: false, dp: 1000000 })).toEqual({ potong: 5000000, tunai: 1000000, sisa: 1245000 })
  })
  it('saldo menutup semua', () => {
    expect(nilaiBayar(T, { potong: T, lunas: false, dp: 5 })).toEqual({ potong: T, dp: 0, belum: false })
    expect(hasilBayar(T, { potong: T, lunas: true, dp: null }).sisa).toBe(0)
  })
  it('cekBayar: pesan sama dengan database', () => {
    expect(cekBayar('pembeli', T, { potong: 5000000, lunas: true, dp: null }, 5000000)).toBeNull()
    expect(cekBayar('pembeli', T, { potong: 5000001, lunas: true, dp: null }, 5000000)).toBe('Saldo pembeli tidak cukup')
    expect(cekBayar('penjual', T, { potong: 1, lunas: true, dp: null }, 0)).toBe('Saldo di penjual tidak cukup')
    expect(cekBayar('pembeli', 100, { potong: 200, lunas: true, dp: null }, 500)).toBe('Potongan saldo tidak boleh lebih dari total nota')
    // Belum lunas tapi dibayar penuh / lebih: pilih Lunas (sama dengan simpan_nota 0015)
    expect(cekBayar('pembeli', T, { potong: 5000000, lunas: false, dp: 2245001 }, 9e9)).toBe(PESAN_BELUM_LUNAS_PENUH)
    expect(cekBayar('pembeli', T, { potong: 5000000, lunas: false, dp: 2245000 }, 9e9)).toBe(PESAN_BELUM_LUNAS_PENUH)
    expect(cekBayar('pembeli', T, { potong: null, lunas: false, dp: T }, 0)).toBe(PESAN_BELUM_LUNAS_PENUH)
    expect(cekBayar('pembeli', T, { potong: null, lunas: false, dp: T - 1 }, 0)).toBeNull()
    expect(cekBayar('pembeli', T, { potong: null, lunas: false, dp: null }, 0)).toBeNull()
    expect(cekBayar('pembeli', T, { potong: null, lunas: false, dp: -1 }, 0)).toBe('Uang tidak boleh minus')
    expect(cekBayar('pembeli', T, BAYAR_KOSONG, 0)).toBeNull()
  })
})

describe('catatan saldo', () => {
  it('nama & arah kas', () => {
    expect(namaJenisSaldo('pembeli', 'setor')).toBe('Pembeli menitip saldo')
    expect(namaJenisSaldo('penjual', 'kembali')).toBe('Dikembalikan penjual')
    expect(namaJenisSaldo('penjual', 'awal')).toBe('Saldo lama')
    expect(arahKasSaldo('pembeli', 'setor')).toBe('masuk')
    expect(arahKasSaldo('pembeli', 'kembali')).toBe('keluar')
    expect(arahKasSaldo('penjual', 'setor')).toBe('keluar')
    expect(arahKasSaldo('penjual', 'kembali')).toBe('masuk')
    expect(arahKasSaldo('pembeli', 'awal')).toBeNull()
  })
  it('cekCatatSaldo (sama dengan simpan_saldo)', () => {
    expect(cekCatatSaldo('setor', 1, 0)).toBeNull()
    expect(cekCatatSaldo('setor', 0, 0)).toBe('Jumlah saldo harus lebih dari 0')
    expect(cekCatatSaldo('kembali', null, 10)).toBe('Jumlah saldo harus lebih dari 0')
    expect(cekCatatSaldo('kembali', 11, 10)).toBe('Jumlah dikembalikan tidak boleh lebih dari saldo')
    expect(cekCatatSaldo('kembali', 10, 10)).toBeNull()
  })
  it('judul riwayat', () => {
    expect(judulRiwayat({ pihak: 'pembeli', sumber: 'nota', nomor: 'NJ-0001' })).toBe('Memotong nota NJ-0001')
    expect(judulRiwayat({ pihak: 'penjual', sumber: 'pelunasan', nomor: 'NB-0002' })).toBe('Melunasi sisa nota NB-0002')
    expect(judulRiwayat({ pihak: 'penjual', sumber: 'setor', nomor: null })).toBe('Diberikan ke penjual')
  })
})

describe('kelompokkanSaldo & saldoDari', () => {
  const b = (customer_id: number, nama: string, pihak: 'pembeli' | 'penjual', saldo: number): BarisSaldo => ({
    customer_id,
    customer_nama: nama,
    pihak,
    masuk: saldo,
    kembali: 0,
    dipakai: 0,
    saldo,
    terakhir: null,
  })
  const baris = [b(1, 'Pabrik C', 'pembeli', 2000000), b(2, 'Koh Andi', 'pembeli', 5000000), b(3, 'Pak Slamet', 'penjual', 0), b(1, 'Pabrik C', 'penjual', 300000)]
  it('saldo > 0 saja, terbesar di atas, per pihak', () => {
    const r = kelompokkanSaldo(baris, 'pembeli')
    expect(r.total).toBe(7000000)
    expect(r.customer.map((c) => c.customer_nama)).toEqual(['Koh Andi', 'Pabrik C'])
    expect(kelompokkanSaldo(baris, 'penjual')).toMatchObject({ total: 300000 })
    expect(kelompokkanSaldo(baris, 'penjual').customer).toHaveLength(1)
  })
  it('saldoDari per customer & pihak', () => {
    expect(saldoDari(baris, 1, 'pembeli')).toBe(2000000)
    expect(saldoDari(baris, 1, 'penjual')).toBe(300000)
    expect(saldoDari(baris, 9, 'pembeli')).toBe(0)
    expect(saldoDari(undefined, 1, 'pembeli')).toBe(0)
    expect(saldoDari(baris, null, 'pembeli')).toBe(0)
  })
})

describe('isian form dari nilai tersimpan (draft dibuka lagi)', () => {
  it('kebalikan nilaiBayar untuk semua bentuk pembayaran', () => {
    const tagihan = 1_000_000
    const kasus: [number, number, boolean][] = [
      [0, 0, false], // lunas tanpa saldo
      [0, 0, true], // belum lunas, belum dibayar sama sekali (0015)
      [0, 250_000, true], // belum lunas, sebagian dibayar
      [300_000, 700_000, false], // potong saldo, sisa dibayar sekarang (lunas)
      [300_000, 0, true], // potong saldo, sisa belum dibayar
      [300_000, 200_000, true], // potong saldo, sebagian dibayar sekarang
      [1_000_000, 0, false], // saldo menutup semua
    ]
    for (const [potong, dp, belum] of kasus) {
      expect(nilaiBayar(tagihan, isianDariNilai(tagihan, potong, dp, belum))).toEqual({ potong, dp, belum })
    }
    // Draft lama (sebelum 0015, tanpa tanda): DP > 0 atau saldo tanpa pelunasan penuh = belum lunas
    expect(nilaiBayar(tagihan, isianDariNilai(tagihan, 0, 250_000))).toEqual({ potong: 0, dp: 250_000, belum: true })
    expect(nilaiBayar(tagihan, isianDariNilai(tagihan, 300_000, 0))).toEqual({ potong: 300_000, dp: 0, belum: true })
    expect(isianDariNilai(tagihan, 0, 0, true)).toEqual({ potong: null, lunas: false, dp: null })
    expect(isianDariNilai(tagihan, 0, 0)).toEqual(BAYAR_KOSONG)
    expect(isianDariNilai(tagihan, 300_000, 700_000)).toEqual({ potong: 300_000, lunas: true, dp: null })
    expect(isianDariNilai(tagihan, 300_000, 0)).toEqual({ potong: 300_000, lunas: false, dp: null })
  })
})
