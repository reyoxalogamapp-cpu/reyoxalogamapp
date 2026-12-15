import { describe, expect, it } from 'vitest'
import type { ItemAntrean } from './antrean'
import {
  awalDariDraft,
  customerSementara,
  kolomCustomer,
  namaCustomerDraft,
  samaOrang,
  sementara,
  tampilNota,
} from './draftNota'
import { nilaiBayar } from './saldo'

const cust = (id: number, nama: string) => ({ id, nama, aktif: true, alamat: null, catatan: null, no_hp: null, dibuat_pada: '2026-12-01T00:00:00Z' })

const draft = (payload: Record<string, unknown>, ubahan: Partial<ItemAntrean> = {}): ItemAntrean => ({
  client_id: 'c-1',
  jenis: 'nota',
  payload,
  dibuat: '2026-12-10T03:00:00.000Z',
  urut: 1,
  status: 'perlu_dicek',
  percobaan: 1,
  pesan_error: 'Saldo pembeli tidak cukup',
  ...ubahan,
})

describe('customer baru saat sinyal putus', () => {
  it('id negatif, unik, dan dikirim sebagai nama', () => {
    const a = customerSementara('  Bu Ning ')
    const b = customerSementara('Pak Slamet')
    expect(a.nama).toBe('Bu Ning')
    expect(a.id).toBeLessThan(0)
    expect(a.id).not.toBe(b.id)
    expect(sementara(a)).toBe(true)
    expect(sementara(cust(5, 'Pak Imam'))).toBe(false)
    expect(sementara(null)).toBe(false)
    expect(kolomCustomer(a)).toEqual({ id: null, nama: 'Bu Ning' })
    expect(kolomCustomer(cust(5, 'Pak Imam'))).toEqual({ id: 5 })
    expect(kolomCustomer(null)).toEqual({ id: null })
  })

  it('orang yang sama: id sama, atau nama sama tanpa beda huruf besar/kecil', () => {
    expect(samaOrang(cust(1, 'A'), cust(1, 'A'))).toBe(true)
    expect(samaOrang(customerSementara('Bu Ning'), customerSementara('bu ning '))).toBe(true)
    expect(samaOrang(customerSementara('Bu Ning'), cust(3, 'BU NING'))).toBe(true)
    expect(samaOrang(cust(1, 'Bu Ning'), cust(2, 'Pak Slamet'))).toBe(false)
  })
})

describe('ringkasan draft untuk Daftar nota', () => {
  it('logam unik, nama customer per sisi', () => {
    const t = tampilNota(cust(1, 'Pak Imam'), null, ['Tembaga', 'Kuningan', 'Tembaga'], 12.5, 1_464_000)
    expect(t).toEqual({ penjual: 'Pak Imam', pembeli: null, logam: 'Tembaga, Kuningan', berat: 12.5, total: 1_464_000 })
    expect(namaCustomerDraft(t)).toBe('Pak Imam')
    expect(namaCustomerDraft(tampilNota(cust(1, 'A'), cust(2, 'B'), [], 0, 0))).toBe('A → B')
    expect(namaCustomerDraft(undefined)).toBe('')
  })
})

describe('Ubah & kirim ulang: isi form dari draft', () => {
  it('nota jual: customer dari daftar, baris, catatan, potong saldo + belum lunas', () => {
    // total = 10 kg × 100.000 = 1.000.000; potong 300.000; bayar sekarang 200.000 (belum lunas)
    const d = draft({
      jenis: 'jual',
      penjual_id: null,
      pembeli_id: 7,
      pembayaran: 'transfer',
      catatan: 'ambil besok',
      dp: 200_000,
      potong_saldo: 300_000,
      items: [{ barang_id: 2, kotor_kg: 10.5, potongan_kg: 0.5, harga: 100_000 }],
    })
    const a = awalDariDraft(d, [cust(7, 'Pak Imam'), cust(8, 'Lain')])!
    expect(a.clientId).toBe('c-1')
    expect(a.pembeli).toMatchObject({ id: 7, nama: 'Pak Imam' })
    expect(a.penjual).toBeNull()
    expect(a.baris).toEqual([{ barangId: 2, kotor: 10.5, potongan: 0.5, harga: 100_000 }])
    expect(a.pembayaran).toBe('transfer')
    expect(a.catatan).toBe('ambil besok')
    expect(a.bayar).toEqual({ potong: 300_000, lunas: false, dp: 200_000 })
    expect(nilaiBayar(1_000_000, a.bayar)).toEqual({ potong: 300_000, dp: 200_000, belum: true })
  })

  it('belum lunas tanpa uang sama sekali (0015) tetap belum lunas saat dibuka lagi', () => {
    const d = draft({
      jenis: 'beli',
      penjual_id: 7,
      pembeli_id: null,
      pembayaran: 'tunai',
      catatan: null,
      dp: 0,
      potong_saldo: 0,
      belum_lunas: true,
      items: [{ barang_id: 2, kotor_kg: 10, potongan_kg: 0, harga: 100_000 }],
    })
    const a = awalDariDraft(d, [cust(7, 'Pak Imam')])!
    expect(a.bayar).toEqual({ potong: null, lunas: false, dp: null })
    expect(nilaiBayar(1_000_000, a.bayar)).toEqual({ potong: 0, dp: 0, belum: true })
    // draft yang sama tanpa tanda = lunas
    const lunas = awalDariDraft(draft({ ...(d.payload as Record<string, unknown>), belum_lunas: undefined }), [cust(7, 'Pak Imam')])!
    expect(lunas.bayar).toEqual({ potong: null, lunas: true, dp: null })
  })

  it('transaksi langsung: dua sisi, harga beli, customer belum dimuat → nama dari draft, nama baru → sementara', () => {
    // jual 20 kg × 50.000 = 1.000.000; beli 20 kg × 40.000 = 800.000
    const d = draft(
      {
        jenis: 'langsung',
        penjual_id: 4,
        pembeli_id: null,
        pembeli_nama: 'Bu Ning',
        pembayaran: 'tunai',
        catatan: null,
        dp: 0,
        potong_saldo: 0,
        dp_beli: 700_000,
        potong_saldo_beli: 100_000,
        items: [{ barang_id: 1, kotor_kg: 20, potongan_kg: 0, harga: 50_000, harga_beli: 40_000 }],
      },
      { tampil: { penjual: 'Pak Slamet', pembeli: 'Bu Ning', logam: 'Tembaga', berat: 20, total: 1_000_000 } },
    )
    const a = awalDariDraft(d, undefined)!
    expect(a.penjual).toMatchObject({ id: 4, nama: 'Pak Slamet' })
    expect(sementara(a.penjual)).toBe(false)
    expect(sementara(a.pembeli)).toBe(true)
    expect(a.pembeli?.nama).toBe('Bu Ning')
    expect(a.baris[0]).toEqual({ barangId: 1, kotor: 20, potongan: 0, harga: 50_000, hargaBeli: 40_000 })
    expect(a.catatan).toBe('')
    expect(a.bayar).toEqual({ potong: null, lunas: true, dp: null })
    // potong 100.000 + sisa 700.000 dibayar sekarang = lunas
    expect(a.bayarBeli).toEqual({ potong: 100_000, lunas: true, dp: null })
    expect(nilaiBayar(800_000, a.bayarBeli)).toEqual({ potong: 100_000, dp: 700_000, belum: false })
  })

  it('bukan nota → null', () => {
    expect(awalDariDraft(draft({ items: [] }, { jenis: 'audit' }), [])).toBeNull()
    expect(awalDariDraft(draft({ jenis: 'lain', items: [] }), [])).toBeNull()
  })
})
