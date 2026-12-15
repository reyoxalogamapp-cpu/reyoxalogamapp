import { describe, expect, it } from 'vitest'
import { adaPengurangan, awalDariNota, barisDariItem, kembaliBatal, perubahanStok, stokTanpaNota, type NotaUntukUbah } from './ubahNota'
import type { Stok } from './hitung'

const item = (barang_id: number, kotor_kg: number, harga: number, extra: Partial<NotaUntukUbah['nota_item'][number]> = {}) => ({
  barang_id,
  kotor_kg,
  potongan_kg: 0,
  bersih_kg: kotor_kg,
  harga,
  harga_beli: null,
  jumlah: Math.round(kotor_kg * harga),
  hpp_keluar: 0,
  ...extra,
})

const dasar: NotaUntukUbah = {
  id: 7,
  nomor: 'NB-0007',
  jenis: 'beli',
  status: 'aktif',
  jumlah_ubah: 0,
  penjual_id: 3,
  pembeli_id: null,
  penjual: { nama: 'Pak Slamet', no_hp: '0812', alamat: null },
  pembeli: null,
  pembayaran: 'transfer',
  catatan: 'timbang pagi',
  total: 1464000,
  total_beli: 0,
  dp: 0,
  dp_beli: 0,
  potong_saldo: 0,
  potong_saldo_beli: 0,
  belum_lunas: false,
  belum_lunas_beli: false,
  nota_item: [item(1, 12.5, 122000, { potongan_kg: 0.5, bersih_kg: 12, jumlah: 1464000 })],
}

const barang = [
  { id: 1, nama: 'Tembaga', warna: '#B4632F', stok_kg: 257.5 },
  { id: 2, nama: 'Kuningan', warna: '#C9A227', stok_kg: 110 },
]

describe('stokTanpaNota', () => {
  const stok = new Map<number, Stok>([
    [1, { kg: 257.5, nilai: 30924000 }],
    [2, { kg: 105, nilai: 8380909 }],
  ])
  it('beli: berat & jumlah dikembalikan (stok sebelum nota)', () => {
    expect(stokTanpaNota('beli', dasar.nota_item, stok).get(1)).toEqual({ kg: 245.5, nilai: 29460000 })
  })
  it('jual: berat & HPP keluar dikembalikan', () => {
    const r = stokTanpaNota('jual', [item(2, 5, 85000, { hpp_keluar: 399091 })], stok)
    expect(r.get(2)).toEqual({ kg: 110, nilai: 8780000 })
  })
  it('langsung tidak lewat stok; peta asal tidak berubah', () => {
    const r = stokTanpaNota('langsung', [item(1, 10, 6000)], stok)
    expect(r.get(1)).toEqual({ kg: 257.5, nilai: 30924000 })
    stokTanpaNota('beli', dasar.nota_item, stok)
    expect(stok.get(1)).toEqual({ kg: 257.5, nilai: 30924000 })
  })
  it('data lama tanpa bersih_kg → kotor − potongan', () => {
    const r = stokTanpaNota('beli', [{ ...dasar.nota_item[0], bersih_kg: null }], stok)
    expect(r.get(1)?.kg).toBe(245.5)
  })
})

describe('awalDariNota', () => {
  it('isi form dari nota: baris, pembayaran, catatan, customer dari daftar', () => {
    const c = { id: 3, nama: 'Pak Slamet', aktif: true, alamat: 'Jl. A', catatan: null, no_hp: '0812', dibuat_pada: '' }
    const a = awalDariNota(dasar, [c])
    expect(a.penjual).toBe(c)
    expect(a.pembeli).toBeNull()
    expect(a.baris).toEqual([{ barangId: 1, kotor: 12.5, potongan: 0.5, harga: 122000 }])
    expect(a.pembayaran).toBe('transfer')
    expect(a.catatan).toBe('timbang pagi')
    expect(a.bayar).toEqual({ potong: null, lunas: true, dp: null })
  })
  it('customer belum ada di cache → dari nama di nota, id tetap', () => {
    const a = awalDariNota(dasar, undefined)
    expect(a.penjual).toMatchObject({ id: 3, nama: 'Pak Slamet', no_hp: '0812' })
  })
  it('belum lunas tanpa uang & langsung dengan harga beli', () => {
    const a = awalDariNota(
      {
        ...dasar,
        jenis: 'langsung',
        pembeli_id: 4,
        pembeli: { nama: 'Pabrik C' },
        total: 130000,
        total_beli: 100000,
        belum_lunas: true,
        dp: 0,
        nota_item: [item(1, 20, 6500, { harga_beli: 5000 })],
      },
      [],
    )
    expect(a.baris[0]).toEqual({ barangId: 1, kotor: 20, potongan: 0, harga: 6500, hargaBeli: 5000 })
    expect(a.bayar).toEqual({ potong: null, lunas: false, dp: null })
    expect(a.bayarBeli).toEqual({ potong: null, lunas: true, dp: null })
  })
})

describe('perubahanStok', () => {
  it('nota jual baru: stok berkurang', () => {
    const u = perubahanStok('jual', [], [{ barangId: 1, bersih: 12.5 }], barang)
    expect(u).toEqual([{ barangId: 1, nama: 'Tembaga', warna: '#B4632F', sebelum: 257.5, sesudah: 245, selisih: -12.5 }])
    expect(adaPengurangan(u)).toBe(true)
  })
  it('nota beli baru: bertambah saja', () => {
    expect(adaPengurangan(perubahanStok('beli', [], [{ barangId: 1, bersih: 3 }], barang))).toBe(false)
  })
  it('ubah nota beli: isi lama ditarik, isi baru masuk; logam yang tidak berubah tidak tampil', () => {
    const u = perubahanStok(
      'beli',
      barisDariItem([item(1, 12, 1000), item(2, 10, 1000)]),
      [
        { barangId: 1, bersih: 13 },
        { barangId: 2, bersih: 10 },
      ],
      barang,
    )
    expect(u.map((x) => [x.nama, x.sebelum, x.sesudah, x.selisih])).toEqual([['Tembaga', 257.5, 258.5, 1]])
  })
  it('ubah nota beli: berat dikurangi = stok berkurang', () => {
    const u = perubahanStok('beli', barisDariItem([item(1, 12, 1000)]), [{ barangId: 1, bersih: 11.9 }], barang)
    expect(u[0].selisih).toBe(-0.1)
    expect(u[0].sesudah).toBe(257.4)
  })
  it('batal nota beli: semua isi keluar lagi; tanpa galat pembulatan', () => {
    const u = perubahanStok('beli', [{ barangId: 2, bersih: 0.1 }, { barangId: 2, bersih: 0.2 }], [], barang)
    expect(u).toEqual([{ barangId: 2, nama: 'Kuningan', warna: '#C9A227', sebelum: 110, sesudah: 109.7, selisih: -0.3 }])
  })
  it('langsung tidak mengubah stok', () => {
    expect(perubahanStok('langsung', [], [{ barangId: 1, bersih: 5 }], barang)).toEqual([])
  })
})

describe('kembaliBatal', () => {
  const nota = { jenis: 'jual', status: 'aktif', total: 126000, total_beli: 0, dp: 0, dp_beli: 0, potong_saldo: 0, potong_saldo_beli: 0 }
  it('lunas: seluruh total dikembalikan', () => {
    expect(kembaliBatal(nota)).toEqual([{ pihak: 'pembeli', uang: 126000, saldo: 0 }])
  })
  it('belum lunas tanpa uang + pelunasan: hanya yang sudah dibayar', () => {
    expect(kembaliBatal({ ...nota, belum_lunas: true }, [{ pihak: 'pembeli', jumlah: 50000 }])).toEqual([
      { pihak: 'pembeli', uang: 50000, saldo: 0 },
    ])
    expect(kembaliBatal({ ...nota, belum_lunas: true })).toEqual([])
  })
  it('potong saldo & pelunasan dari saldo kembali ke saldo', () => {
    expect(
      kembaliBatal({ ...nota, potong_saldo: 26000, dp: 0, belum_lunas: true }, [
        { pihak: 'pembeli', jumlah: 30000, dari_saldo: true },
        { pihak: 'pembeli', jumlah: 20000 },
      ]),
    ).toEqual([{ pihak: 'pembeli', uang: 20000, saldo: 56000 }])
  })
  it('langsung: dua pihak', () => {
    expect(kembaliBatal({ ...nota, jenis: 'langsung', total: 130000, total_beli: 100000 })).toEqual([
      { pihak: 'pembeli', uang: 130000, saldo: 0 },
      { pihak: 'penjual', uang: 100000, saldo: 0 },
    ])
  })
})
