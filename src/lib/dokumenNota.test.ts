import { describe, expect, it } from 'vitest'
import { dokumenNota, namaUntukFile, type NotaTersimpan } from './dokumenNota'

const item = (urut: number, nama: string, kotor: number, potongan: number, harga: number, jumlah: number, hb?: number, jb = 0) => ({
  urut,
  kotor_kg: kotor,
  potongan_kg: potongan,
  bersih_kg: Math.round((kotor - potongan) * 10) / 10,
  harga,
  harga_beli: hb ?? null,
  jumlah,
  jumlah_beli: jb,
  barang: { nama },
})

const NB: NotaTersimpan = {
  nomor: 'NB-0001',
  jenis: 'beli',
  tanggal: '2026-11-29T03:24:00Z',
  pembayaran: 'tunai',
  status: 'aktif',
  total_berat: 41,
  total: 2189000,
  total_beli: 0,
  dp: 0,
  dp_beli: 0,
  potong_saldo: 0,
  potong_saldo_beli: 0,
  penjual: { nama: 'Pak Slamet', no_hp: '0813-1111-2222', alamat: 'Desa Sukamaju' },
  pembeli: null,
  nota_item: [item(2, 'Aluminium', 30, 1, 25000, 725000), item(1, 'Tembaga', 12.5, 0.5, 122000, 1464000)],
}

const NL: NotaTersimpan = {
  nomor: 'NL-0001',
  jenis: 'langsung',
  tanggal: '2026-11-29T03:24:00Z',
  pembayaran: 'transfer',
  status: 'aktif',
  total_berat: 40,
  total: 5040000,
  total_beli: 4800000,
  dp: 0,
  dp_beli: 0,
  potong_saldo: 0,
  potong_saldo_beli: 0,
  penjual: { nama: 'Pak Darto', no_hp: null, alamat: null },
  pembeli: { nama: 'Pabrik C', no_hp: null, alamat: 'Kawasan Industri' },
  nota_item: [item(1, 'Tembaga', 40, 0, 126000, 5040000, 120000, 4800000)],
}

describe('dokumenNota (SPEC 9)', () => {
  it('nota beli: untuk penjual, baris urut, nama file', () => {
    const d = dokumenNota(NB, 'Bu Owner')
    expect(d.judul).toBe('NOTA BELI')
    expect(d.pihak).toEqual({ label: 'Penjual', nama: 'Pak Slamet', detail: 'Desa Sukamaju · 0813-1111-2222' })
    expect(d.baris.map((b) => b.nama)).toEqual(['Tembaga', 'Aluminium'])
    expect(d.total).toBe(2189000)
    expect(d.namaFile).toBe('NB-0001_Pak-Slamet.pdf')
    expect(d.teksBagikan).toBe('Nota NB-0001 dari Reyoxa Logam')
    expect(d.dicatatOleh).toBe('Bu Owner')
  })

  it('transaksi langsung → dua dokumen nomor sama: jual (harga jual) & beli (harga beli)', () => {
    const jual = dokumenNota(NL, 'Bu Owner', 'jual')
    const beli = dokumenNota(NL, 'Bu Owner', 'beli')
    expect([jual.judul, jual.pihak.nama, jual.baris[0].harga, jual.total]).toEqual(['NOTA JUAL', 'Pabrik C', 126000, 5040000])
    expect([beli.judul, beli.pihak.nama, beli.baris[0].harga, beli.total]).toEqual(['NOTA BELI', 'Pak Darto', 120000, 4800000])
    expect(beli.baris[0].jumlah).toBe(4800000)
    expect(jual.nomor).toBe(beli.nomor)
    expect([jual.namaFile, beli.namaFile]).toEqual(['NL-0001_Pabrik-C.pdf', 'NL-0001_Pak-Darto.pdf'])
    expect(jual.pembayaran).toBe('transfer')
  })

  it('untung tidak pernah ada di dokumen', () => {
    for (const d of [dokumenNota(NL, 'x', 'jual'), dokumenNota(NL, 'x', 'beli')]) {
      expect(JSON.stringify(d)).not.toMatch(/untung/i)
      expect(JSON.stringify(d)).not.toContain('240000')
    }
  })

  it('DP: tanpa DP = 0; langsung → DP dari pembeli di nota jual, DP ke penjual di nota beli', () => {
    expect(dokumenNota(NB, 'Bu Owner').dp).toBe(0)
    expect(dokumenNota({ ...NB, dp: 500000 }, 'Bu Owner').dp).toBe(500000)
    const nl = { ...NL, dp: 1000000, dp_beli: 2000000 }
    expect(dokumenNota(nl, 'Bu Owner', 'jual').dp).toBe(1000000)
    expect(dokumenNota(nl, 'Bu Owner', 'beli').dp).toBe(2000000)
  })

  it('potongan saldo tampil sebagai DP (0013)', () => {
    const total = NB.total
    // saldo menutup sebagian, sisanya dibayar saat nota (dp = total − saldo) → DP = saldo saja
    expect(dokumenNota({ ...NB, potong_saldo: 300000, dp: total - 300000 }, 'x').dp).toBe(300000)
    // saldo + uang sebagian, masih ada sisa → DP = saldo + uang
    expect(dokumenNota({ ...NB, potong_saldo: 300000, dp: 100000 }, 'x').dp).toBe(400000)
    // saldo menutup semua → DP = total
    expect(dokumenNota({ ...NB, potong_saldo: total, dp: 0 }, 'x').dp).toBe(total)
    // langsung: sisi penjual memakai saldo di penjual
    const nl = { ...NL, potong_saldo_beli: 1000000, dp_beli: NL.total_beli - 1000000 }
    expect(dokumenNota(nl, 'x', 'beli').dp).toBe(1000000)
    expect(dokumenNota(nl, 'x', 'jual').dp).toBe(0)
  })

  it('nota batal ditandai (tanpa cap LUNAS)', () => {
    const d = dokumenNota({ ...NB, status: 'batal' }, 'x')
    expect(d.batal).toBe(true)
    expect(d.lunas).toBeNull()
  })

  it('cap LUNAS: dibayar penuh saat nota → tanggal nota (Jakarta)', () => {
    // 2026-11-29T18:30Z = 30 Nov 01.30 WIB
    expect(dokumenNota({ ...NB, tanggal: '2026-11-29T18:30:00Z' }, 'x').lunas).toBe('2026-11-30')
    // saldo menutup semua juga lunas
    expect(dokumenNota({ ...NB, potong_saldo: NB.total }, 'x').lunas).toBe('2026-11-29')
  })

  it('cap LUNAS: ada sisa → kosong sampai dilunasi; tanggal = pelunasan terakhir pihak itu', () => {
    const dp = { ...NB, dp: 1000000 }
    expect(dokumenNota(dp, 'x').lunas).toBeNull()
    const sebagian = { ...dp, pelunasan: [{ pihak: 'penjual', jumlah: 500000, tanggal: '2026-12-01' }] }
    expect(dokumenNota(sebagian, 'x').lunas).toBeNull()
    const penuh = {
      ...dp,
      pelunasan: [
        { pihak: 'penjual', jumlah: 689000, tanggal: '2026-12-05' },
        { pihak: 'penjual', jumlah: 500000, tanggal: '2026-12-01' },
      ],
    }
    expect(dokumenNota(penuh, 'x').lunas).toBe('2026-12-05')
    // belum lunas tanpa DP (hutang penuh)
    expect(dokumenNota({ ...NB, belum_lunas: true }, 'x').lunas).toBeNull()
  })

  it('cap LUNAS transaksi langsung: tiap dokumen memakai pihaknya sendiri', () => {
    const nl = { ...NL, dp: 40000, pelunasan: [{ pihak: 'pembeli', jumlah: 5000000, tanggal: '2026-12-02' }] }
    expect(dokumenNota(nl, 'x', 'jual').lunas).toBe('2026-12-02')
    expect(dokumenNota(nl, 'x', 'beli').lunas).toBe('2026-11-29')
    const hutangPenjual = { ...NL, belum_lunas_beli: true }
    expect(dokumenNota(hutangPenjual, 'x', 'jual').lunas).toBe('2026-11-29')
    expect(dokumenNota(hutangPenjual, 'x', 'beli').lunas).toBeNull()
  })

  it('nama file aman', () => {
    expect(namaUntukFile('CV. Logam (Jaya) / Abadi')).toBe('CV-Logam-Jaya-Abadi')
    expect(namaUntukFile('Bu Sri')).toBe('Bu-Sri')
    expect(namaUntukFile('***')).toBe('customer')
  })
})
