import { describe, expect, it } from 'vitest'
import {
  bayarTunai,
  belumLunas,
  cekPelunasan,
  dpCetak,
  HARI_LAMA,
  kelompokkanSisa,
  sisiSisa,
  sudahLama,
  teksUmur,
  umurHari,
  type BarisSisa,
} from './sisa'

const nota = (isi: Partial<Parameters<typeof sisiSisa>[0]>) => ({
  jenis: 'jual',
  status: 'aktif',
  total: 7245000,
  total_beli: 0,
  dp: 0,
  dp_beli: 0,
  potong_saldo: 0,
  potong_saldo_beli: 0,
  ...isi,
})

describe('sisiSisa (sama dengan view sisa_nota)', () => {
  it('tanpa DP = lunas, tidak ada sisi', () => {
    expect(sisiSisa(nota({}))).toEqual([])
    expect(belumLunas(nota({}))).toBe(false)
  })
  it('nota jual ber-DP: sisa dari pembeli', () => {
    expect(sisiSisa(nota({ dp: 2000000 }))).toEqual([{ pihak: 'pembeli', tagihan: 7245000, potong: 0, tunai: 2000000, dilunasi: 0, sisa: 5245000 }])
  })
  it('nota beli ber-DP: sisa ke penjual', () => {
    expect(sisiSisa(nota({ jenis: 'beli', total: 1464000, dp: 500000 }))).toEqual([
      { pihak: 'penjual', tagihan: 1464000, potong: 0, tunai: 500000, dilunasi: 0, sisa: 964000 },
    ])
  })
  it('langsung: dua sisi terpisah; pelunasan dihitung per pihak', () => {
    const n = nota({ jenis: 'langsung', total: 5040000, total_beli: 4800000, dp: 1000000, dp_beli: 2000000 })
    const s = sisiSisa(n, [
      { pihak: 'pembeli', jumlah: 1000000 },
      { pihak: 'pembeli', jumlah: 40000 },
      { pihak: 'penjual', jumlah: 2800000 },
    ])
    expect(s).toEqual([
      { pihak: 'pembeli', tagihan: 5040000, potong: 0, tunai: 1000000, dilunasi: 1040000, sisa: 3000000 },
      { pihak: 'penjual', tagihan: 4800000, potong: 0, tunai: 2000000, dilunasi: 2800000, sisa: 0 },
    ])
    expect(belumLunas(n, [{ pihak: 'pembeli', jumlah: 4040000 }, { pihak: 'penjual', jumlah: 2800000 }])).toBe(false)
  })
  it('langsung hanya DP dari pembeli: sisi penjual lunas (tidak ada)', () => {
    const s = sisiSisa(nota({ jenis: 'langsung', total: 5040000, total_beli: 4800000, dp: 1000000 }))
    expect(s.map((x) => x.pihak)).toEqual(['pembeli'])
  })
  it('DP = total: lunas saat nota, tidak ada sisi', () => {
    expect(sisiSisa(nota({ dp: 7245000 }))).toEqual([])
    expect(belumLunas(nota({ dp: 7245000 }))).toBe(false)
  })
  it('nota dibatalkan tidak punya sisa', () => {
    expect(sisiSisa(nota({ dp: 2000000, status: 'batal' }))).toEqual([])
  })
})

describe('potongan saldo (0013, sama dengan view sisi_nota)', () => {
  it('uang saat nota: tanpa saldo & DP kosong = total; selain itu = kolom dp', () => {
    expect(bayarTunai(7245000, 0, 0)).toBe(7245000)
    expect(bayarTunai(7245000, 0, 2000000)).toBe(2000000)
    expect(bayarTunai(7245000, 5000000, 0)).toBe(0)
    expect(bayarTunai(7245000, 5000000, 2245000)).toBe(2245000)
  })
  it('saldo + sisanya dibayar = lunas (tidak ada sisi)', () => {
    expect(sisiSisa(nota({ potong_saldo: 5000000, dp: 2245000 }))).toEqual([])
    expect(sisiSisa(nota({ potong_saldo: 7245000 }))).toEqual([])
  })
  it('saldo tanpa uang: sisanya belum lunas', () => {
    expect(sisiSisa(nota({ potong_saldo: 5000000 }))).toEqual([
      { pihak: 'pembeli', tagihan: 7245000, potong: 5000000, tunai: 0, dilunasi: 0, sisa: 2245000 },
    ])
  })
  it('langsung: saldo di penjual memotong sisi penjual', () => {
    const n = nota({ jenis: 'langsung', total: 5040000, total_beli: 4800000, potong_saldo_beli: 2000000, dp_beli: 1000000 })
    expect(sisiSisa(n)).toEqual([{ pihak: 'penjual', tagihan: 4800000, potong: 2000000, tunai: 1000000, dilunasi: 0, sisa: 1800000 }])
  })
  it('DP di kertas: saldo tampil sebagai DP', () => {
    expect(dpCetak(7245000, 0, 2000000)).toBe(2000000)
    expect(dpCetak(7245000, 5000000, 2245000)).toBe(5000000)
    expect(dpCetak(7245000, 5000000, 1000000)).toBe(6000000)
    expect(dpCetak(7245000, 5000000, 0)).toBe(5000000)
    expect(dpCetak(7245000, 7245000, 0)).toBe(7245000)
  })
})

describe('cekPelunasan (pesan sama dengan simpan_pelunasan)', () => {
  it('aturan jumlah', () => {
    expect(cekPelunasan(1000000, 5245000)).toBeNull()
    expect(cekPelunasan(5245000, 5245000)).toBeNull()
    expect(cekPelunasan(5245001, 5245000)).toBe('Jumlah pelunasan tidak boleh lebih dari sisa')
    expect(cekPelunasan(0, 5245000)).toBe('Jumlah pelunasan harus lebih dari 0')
    expect(cekPelunasan(null, 5245000)).toBe('Jumlah pelunasan harus lebih dari 0')
    expect(cekPelunasan(1, 0)).toBe('Nota ini sudah lunas')
  })
})

describe('kelompokkanSisa', () => {
  const b = (isi: Partial<BarisSisa> & Pick<BarisSisa, 'nota_id' | 'sisa'>): BarisSisa => ({
    nomor: `NJ-${String(isi.nota_id).padStart(4, '0')}`,
    jenis: 'jual',
    tanggal: '2026-12-01T03:00:00Z',
    pihak: 'pembeli',
    customer_id: 1,
    customer_nama: 'Pabrik C',
    tagihan: 10000000,
    potong_saldo: 0,
    dp: 1000000,
    dilunasi: 0,
    ...isi,
  })
  const baris = [
    b({ nota_id: 3, sisa: 500000, tanggal: '2026-12-05T03:00:00Z' }),
    b({ nota_id: 1, sisa: 2000000, tanggal: '2026-12-02T03:00:00Z' }),
    b({ nota_id: 2, sisa: 4000000, customer_id: 2, customer_nama: 'CV Maju Jaya' }),
    b({ nota_id: 4, sisa: 964000, pihak: 'penjual', jenis: 'beli', customer_id: 3, customer_nama: 'Pak Slamet' }),
    b({ nota_id: 5, sisa: 0 }),
  ]
  it('per customer, sisa terbesar di atas, nota terlama dulu; lunas dilewati', () => {
    const r = kelompokkanSisa(baris, 'pembeli')
    expect(r.total).toBe(6500000)
    expect(r.jumlahNota).toBe(3)
    expect(r.customer.map((c) => [c.nama, c.total])).toEqual([
      ['CV Maju Jaya', 4000000],
      ['Pabrik C', 2500000],
    ])
    expect(r.customer[1].nota.map((n) => n.nota_id)).toEqual([1, 3])
  })
  it('pihak penjual terpisah', () => {
    const r = kelompokkanSisa(baris, 'penjual')
    expect(r).toMatchObject({ total: 964000, jumlahNota: 1 })
    expect(r.customer[0].nama).toBe('Pak Slamet')
  })
})

describe('pengingat umur belum lunas', () => {
  // 15 Des 2026 jam 10.00 WIB
  const sekarang = new Date('2026-12-15T03:00:00Z')
  it('umur dihitung per hari kalender Jakarta, bukan per 24 jam', () => {
    expect(umurHari('2026-12-15T01:00:00Z', sekarang)).toBe(0) // hari ini 08.00 WIB
    expect(umurHari('2026-12-14T17:30:00Z', sekarang)).toBe(0) // 15 Des 00.30 WIB
    expect(umurHari('2026-12-14T16:59:00Z', sekarang)).toBe(1) // 14 Des 23.59 WIB
    expect(umurHari('2026-12-07T03:00:00Z', sekarang)).toBe(8)
    expect(umurHari('2026-11-15T03:00:00Z', sekarang)).toBe(30)
  })
  it('tidak pernah minus (jam perangkat terlambat)', () => {
    expect(umurHari('2026-12-16T03:00:00Z', sekarang)).toBe(0)
  })
  it(`merah bila lebih dari ${HARI_LAMA} hari`, () => {
    expect(sudahLama(HARI_LAMA)).toBe(false)
    expect(sudahLama(HARI_LAMA + 1)).toBe(true)
  })
  it('teks umur', () => {
    expect(teksUmur(0)).toBe('hari ini')
    expect(teksUmur(1)).toBe('1 hari')
    expect(teksUmur(12)).toBe('12 hari')
  })
  it('kelompokkanSisa menghitung nota yang sudah lama per pihak', () => {
    const b = (nota_id: number, tanggal: string, pihak: BarisSisa['pihak'] = 'pembeli', sisa = 100000): BarisSisa => ({
      nota_id,
      nomor: `N-${nota_id}`,
      jenis: pihak === 'pembeli' ? 'jual' : 'beli',
      tanggal,
      pihak,
      customer_id: 1,
      customer_nama: 'Pabrik C',
      tagihan: 500000,
      potong_saldo: 0,
      dp: 100000,
      dilunasi: 0,
      sisa,
    })
    const baris = [
      b(1, '2026-12-14T03:00:00Z'), // 1 hari
      b(2, '2026-12-08T03:00:00Z'), // 7 hari: belum merah
      b(3, '2026-12-07T03:00:00Z'), // 8 hari: merah
      b(4, '2026-11-01T03:00:00Z', 'pembeli', 0), // sudah lunas: dilewati
      b(5, '2026-11-01T03:00:00Z', 'penjual'), // merah, pihak lain
    ]
    expect(kelompokkanSisa(baris, 'pembeli', sekarang)).toMatchObject({ jumlahNota: 3, lama: 1 })
    expect(kelompokkanSisa(baris, 'penjual', sekarang)).toMatchObject({ jumlahNota: 1, lama: 1 })
  })
})
