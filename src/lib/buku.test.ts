import { describe, expect, it } from 'vitest'
import {
  adaHutangLain,
  adaSaldo,
  adaSisaDp,
  barisKas,
  barisNeraca,
  judulModalNeraca,
  gabungMutasi,
  jumlahKg,
  keteranganMutasi,
  nadaAngka,
  namaFileBuku,
  rekapStok,
  rumusNilaiStok,
  susunBukuStok,
  tanggalNeraca,
  teksRumusLaba,
  type MutasiMentah,
  type RingkasanBulan,
} from './buku'

// SPEC 12 skenario 7 (setelah S2–S6): angka dari ringkasan_bulan
const S7: RingkasanBulan = {
  pembelian: 2189000,
  kg_masuk: 41,
  penjualan: 7245000,
  kg_keluar: 57.5,
  untung_penjualan: 339641,
  untung_langsung: 240000,
  jumlah_langsung: 1,
  selisih_audit_kg: -4.5,
  selisih_audit_rp: -350233,
  laba: 229408,
  kas_awal: 50000000,
  // tanpa DP: uang dibayar = total penuh
  uang_jual: 7245000,
  uang_beli: 2189000,
  uang_langsung: 240000,
  pelunasan_masuk: 0,
  pelunasan_keluar: 0,
  pelunasan_saldo_masuk: 0,
  pelunasan_saldo_keluar: 0,
  saldo_pembeli_masuk: 0,
  saldo_pembeli_kembali: 0,
  saldo_penjual_keluar: 0,
  saldo_penjual_kembali: 0,
  tambah_modal: 0,
  ambil_uang: 0,
  kas_akhir: 55296000,
  nilai_stok_awal: 60710000,
  nilai_stok_akhir: 55643408,
  piutang_awal: 0,
  piutang_akhir: 0,
  hutang_awal: 0,
  hutang_akhir: 0,
  saldo_pembeli_awal: 0,
  saldo_pembeli_akhir: 0,
  saldo_penjual_awal: 0,
  saldo_penjual_akhir: 0,
  modal_awal: 110710000,
  total_harta: 110939408,
  total_modal_laba: 110939408,
  seimbang: true,
}

// S7 bila NJ-0001 (7.245.000) memakai DP 2.000.000 dan NB-0001 (1.464.000) DP 500.000:
// kas turun sebesar sisa piutang, naik sebesar sisa hutang; total harta & total modal ikut hutang.
const S7_DP: RingkasanBulan = {
  ...S7,
  uang_jual: 2000000,
  uang_beli: 2189000 - 964000,
  kas_akhir: 55296000 - 5245000 + 964000,
  piutang_akhir: 5245000,
  hutang_akhir: 964000,
  saldo_pembeli_awal: 0,
  saldo_pembeli_akhir: 0,
  saldo_penjual_awal: 0,
  saldo_penjual_akhir: 0,
  total_harta: 110939408 + 964000,
  total_modal_laba: 110939408 + 964000,
}

const mut = (x: Partial<MutasiMentah> & Pick<MutasiMentah, 'id' | 'barang_id' | 'sumber'>): MutasiMentah => ({
  tanggal: '2026-11-03T03:00:00Z',
  masuk_kg: 0,
  keluar_kg: 0,
  sisa_kg: 0,
  sisa_nilai: 0,
  keterangan: null,
  nota: null,
  ...x,
})
const nota = (nomor: string, status = 'aktif') => ({ id: 1, nomor, status, penjual: { nama: 'Pak Slamet' }, pembeli: { nama: 'Pabrik C' } })

describe('kas & neraca (S7)', () => {
  it('kas: awal + jual − beli + untung langsung = kas akhir 55.296.000', () => {
    const k = barisKas(S7)
    expect(k.map((b) => b.label)).toEqual([
      'Kas awal bulan',
      '+ Uang masuk dari nota jual',
      '− Uang keluar untuk nota beli',
      '+ Untung transaksi langsung',
      'Kas akhir',
    ])
    const [awal, jual, beli, langsung, akhir] = k.map((b) => b.nilai)
    expect(awal + jual - beli + langsung).toBe(akhir)
    expect(akhir).toBe(55296000)
  })
  it('tambah modal & ambil uang hanya tampil bila ada', () => {
    const k = barisKas({ ...S7, tambah_modal: 1000000, ambil_uang: 500000 })
    expect(k.map((b) => b.label)).toContain('+ Tambah modal')
    expect(k.map((b) => b.label)).toContain('− Ambil uang')
    const n = barisNeraca({ ...S7, tambah_modal: 1000000, ambil_uang: 500000 })
    expect(n.modal.find((b) => b.label === 'Ambil uang')?.nilai).toBe(-500000)
  })
  it('neraca: harta = kas + nilai stok; modal & laba = modal awal + laba (110.939.408)', () => {
    const n = barisNeraca(S7)
    expect(n.harta[0].nilai + n.harta[1].nilai).toBe(n.harta[2].nilai)
    expect(n.modal[0].nilai + n.modal[1].nilai).toBe(n.modal[2].nilai)
    expect(n.harta[2].nilai).toBe(110939408)
    expect(n.modal[2].nilai).toBe(110939408)
  })
  it('tanpa DP: tidak ada baris pelunasan, piutang, atau hutang', () => {
    expect(barisKas(S7).some((b) => b.label.includes('Pelunasan'))).toBe(false)
    const n = barisNeraca(S7)
    expect(n.harta.map((b) => b.label)).toEqual(['Kas', 'Nilai stok (HPP rata-rata)', 'Total harta'])
    expect(n.modal.at(-1)?.label).toBe('Total modal & laba')
    expect(judulModalNeraca(S7)).toBe('MODAL & LABA')
    expect(adaSisaDp(S7)).toBe(false)
  })
  it('dengan DP (0012): kas memakai uang dibayar; sisa jadi piutang & hutang di neraca', () => {
    const k = barisKas(S7_DP)
    const [awal, jual, beli, langsung, akhir] = k.map((b) => b.nilai)
    expect(awal + jual - beli + langsung).toBe(akhir)
    expect(akhir).toBe(50051000 + 964000)
    const n = barisNeraca(S7_DP)
    expect(n.harta.find((b) => b.label === 'Sisa belum dibayar pembeli')?.nilai).toBe(5245000)
    expect(n.modal.find((b) => b.label === 'Sisa belum dibayar ke penjual')?.nilai).toBe(964000)
    const jumlah = (d: typeof n.harta) => d.filter((b) => !b.jumlah).reduce((s, b) => s + b.nilai, 0)
    expect(jumlah(n.harta)).toBe(S7_DP.total_harta)
    expect(jumlah(n.modal)).toBe(S7_DP.total_modal_laba)
    expect(n.modal.at(-1)?.label).toBe('Total modal, laba & hutang')
    expect(judulModalNeraca(S7_DP)).toBe('MODAL, LABA & HUTANG')
    expect(adaSisaDp(S7_DP)).toBe(true)
  })
  it('pelunasan tampil di kas bila ada; label langsung berubah bila tidak sama dengan untung', () => {
    const k = barisKas({ ...S7_DP, pelunasan_masuk: 1000000, pelunasan_keluar: 400000, uang_langsung: -3800000 })
    expect(k.map((b) => b.label)).toEqual([
      'Kas awal bulan',
      '+ Uang masuk dari nota jual',
      '− Uang keluar untuk nota beli',
      '+ Transaksi langsung (masuk − keluar)',
      '+ Pelunasan dari pembeli',
      '− Pelunasan ke penjual',
      'Kas akhir',
    ])
    expect(nadaAngka(k[3])).toBe('merah')
  })
  it('saldo customer (0013, angka dari saldo_0013.test.sql): baris kas & neraca, tetap seimbang', () => {
    const r: RingkasanBulan = {
      ...S7_DP,
      kas_awal: 50000000,
      uang_jual: 2245000,
      uang_beli: 200000,
      uang_langsung: -1800000,
      untung_langsung: 240000,
      pelunasan_masuk: 0,
      pelunasan_keluar: 0,
      saldo_pembeli_masuk: 10000000,
      saldo_penjual_keluar: 3000000,
      tambah_modal: 0,
      ambil_uang: 0,
      kas_akhir: 57245000,
      nilai_stok_akhir: 21624000,
      piutang_akhir: 1560000,
      hutang_akhir: 264000,
      saldo_pembeli_awal: 2000000,
      saldo_pembeli_akhir: 2000000,
      saldo_penjual_akhir: 0,
      modal_awal: 77460000,
      laba: 705000,
      total_harta: 80429000,
      total_modal_laba: 80429000,
    }
    const k = barisKas(r)
    expect(k.map((b) => b.label)).toEqual([
      'Kas awal bulan',
      '+ Uang masuk dari nota jual',
      '− Uang keluar untuk nota beli',
      '+ Transaksi langsung (masuk − keluar)',
      '+ Saldo dititip pembeli',
      '− Saldo diberikan ke penjual',
      'Kas akhir',
    ])
    expect(50000000 + 2245000 - 200000 - 1800000 + 10000000 - 3000000).toBe(r.kas_akhir)
    const n = barisNeraca(r)
    const jumlah = (d: typeof n.harta) => d.filter((b) => !b.jumlah).reduce((s, b) => s + b.nilai, 0)
    expect(n.modal.map((b) => b.label)).toContain('Saldo titipan pembeli')
    expect(n.harta.map((b) => b.label)).not.toContain('Saldo saya di penjual')
    expect(jumlah(n.harta)).toBe(r.total_harta)
    expect(jumlah(n.modal)).toBe(r.total_modal_laba)
    expect(adaSaldo(r)).toBe(true)
    expect(adaSaldo(S7)).toBe(false)
    expect(judulModalNeraca({ hutang_akhir: 0, saldo_pembeli_akhir: 5 })).toBe('MODAL, LABA & HUTANG')
    expect(judulModalNeraca({ hutang_akhir: 0, saldo_pembeli_akhir: 0 })).toBe('MODAL & LABA')
    // saldo di penjual = harta
    const h = barisNeraca({ ...r, saldo_penjual_akhir: 300000, total_harta: r.total_harta + 300000 }).harta
    expect(h.map((b) => b.label)).toContain('Saldo saya di penjual')
    const k2 = barisKas({ ...r, saldo_pembeli_kembali: 1, saldo_penjual_kembali: 2 }).map((b) => b.label)
    expect(k2).toContain('− Saldo dikembalikan ke pembeli')
    expect(k2).toContain('+ Saldo dikembalikan penjual')

    // Hutang/piutang tanpa nota (0015, angka dari hutang_piutang_0015.test.sql):
    // dipinjamkan 2.000.000, dibayar 500.000; dipinjam 4.000.000; hutang lama 3.000.000, dibayar 1.000.000
    const kasLain = r.kas_akhir - 2000000 + 4000000 + 500000 - 1000000
    const hp: RingkasanBulan = {
      ...r,
      piutang_lain_keluar: 2000000,
      hutang_lain_masuk: 4000000,
      bayar_piutang_lain: 500000,
      bayar_hutang_lain: 1000000,
      piutang_lain_awal: 0,
      piutang_lain_akhir: 1500000,
      hutang_lain_awal: 3000000,
      hutang_lain_akhir: 6000000,
      kas_akhir: kasLain,
      modal_awal: r.modal_awal - 3000000,
      total_harta: r.total_harta + 1500000 + 1500000,
      total_modal_laba: r.total_modal_laba - 3000000 + 6000000,
    }
    const kh = barisKas(hp)
    expect(kh.map((b) => b.label).slice(6, 10)).toEqual([
      '− Uang dipinjamkan (piutang)',
      '+ Piutang dibayar',
      '+ Uang dipinjam (hutang)',
      '− Hutang dibayar',
    ])
    const tanda = (b: (typeof kh)[number]) => (b.arah === 'minus' ? -b.nilai : b.nilai)
    expect(kh.slice(0, -1).reduce((s, b) => s + tanda(b), 0)).toBe(hp.kas_akhir)
    const nh = barisNeraca(hp)
    expect(nh.harta.map((b) => b.label)).toContain('Piutang tanpa nota')
    expect(nh.modal.map((b) => b.label)).toContain('Hutang tanpa nota')
    expect(jumlah(nh.harta)).toBe(hp.total_harta)
    expect(jumlah(nh.modal)).toBe(hp.total_modal_laba)
    expect(hp.total_harta).toBe(hp.total_modal_laba)
    expect(adaHutangLain(hp)).toBe(true)
    expect(adaHutangLain(r)).toBe(false)
    expect(judulModalNeraca({ hutang_akhir: 0, saldo_pembeli_akhir: 0, hutang_lain_akhir: 1 })).toBe('MODAL, LABA & HUTANG')
    // Ringkasan lama (sebelum 0015, tanpa kunci baru): tidak ada baris tambahan
    expect(barisKas(r).map((b) => b.label)).not.toContain('+ Piutang dibayar')
    expect(barisNeraca(r).harta.map((b) => b.label)).not.toContain('Piutang tanpa nota')
  })
  it('rumus laba (SPEC 7.3)', () => {
    expect(teksRumusLaba(S7)).toBe('Laba = untung penjualan 339.641 + untung langsung 240.000 − selisih audit 350.233 = 229.408.')
    // S9: setelah NJ-0001 dibatalkan
    expect(teksRumusLaba({ untung_penjualan: 0, untung_langsung: 240000, selisih_audit_rp: -350233, laba: -110233 })).toBe(
      'Laba = untung penjualan 0 + untung langsung 240.000 − selisih audit 350.233 = −110.233.',
    )
  })
  it('warna angka', () => {
    expect(nadaAngka({ label: '', nilai: 5, arah: 'plus' })).toBe('hijau')
    expect(nadaAngka({ label: '', nilai: -5, arah: 'plus' })).toBe('merah')
    expect(nadaAngka({ label: '', nilai: 5, arah: 'minus' })).toBe('merah')
    expect(nadaAngka({ label: '', nilai: 5 })).toBeNull()
  })
})

describe('buku stok (SPEC 5.2)', () => {
  const barang = [
    { id: 1, nama: 'Tembaga', warna: '#B4632F', aktif: true },
    { id: 2, nama: 'Aluminium', warna: '#9AA3AD', aktif: true },
    { id: 3, nama: 'Timah', warna: '#7C8B99', aktif: false },
  ]
  it('keterangan: "NB-0004 · Pak Slamet", "NJ-0005 · Pabrik C", batal, audit, stok awal', () => {
    expect(keteranganMutasi(mut({ id: 1, barang_id: 1, sumber: 'nota_beli', nota: nota('NB-0004') }))).toBe('NB-0004 · Pak Slamet')
    expect(keteranganMutasi(mut({ id: 1, barang_id: 1, sumber: 'nota_jual', nota: nota('NJ-0005') }))).toBe('NJ-0005 · Pabrik C')
    expect(keteranganMutasi(mut({ id: 1, barang_id: 1, sumber: 'nota_jual', nota: nota('NJ-0005', 'batal') }))).toBe('NJ-0005 · Pabrik C (dibatalkan)')
    expect(keteranganMutasi(mut({ id: 1, barang_id: 1, sumber: 'batal_nota', keterangan: 'Batal NJ-0005', nota: nota('NJ-0005', 'batal') }))).toBe('Batal NJ-0005')
    expect(keteranganMutasi(mut({ id: 1, barang_id: 1, sumber: 'audit', keterangan: 'Audit stok' }))).toBe('Audit stok')
    expect(keteranganMutasi(mut({ id: 1, barang_id: 1, sumber: 'saldo_awal', keterangan: 'Saldo awal' }))).toBe('Stok awal')
  })
  it('0016: nota yang diubah — isi lama ditarik, isi baru diberi keterangan', () => {
    expect(
      keteranganMutasi(mut({ id: 1, barang_id: 1, sumber: 'ubah_nota', keterangan: 'Ubah NB-0004 (isi lama)', nota: nota('NB-0004') })),
    ).toBe('Ubah NB-0004 (isi lama)')
    expect(keteranganMutasi(mut({ id: 1, barang_id: 1, sumber: 'ubah_nota', nota: nota('NB-0004') }))).toBe('Ubah NB-0004 (isi lama)')
    expect(keteranganMutasi(mut({ id: 1, barang_id: 1, sumber: 'nota_beli', keterangan: 'isi baru', nota: nota('NB-0004') }))).toBe(
      'NB-0004 · Pak Slamet (isi baru)',
    )
    expect(
      keteranganMutasi(mut({ id: 1, barang_id: 1, sumber: 'nota_beli', keterangan: 'isi baru', nota: nota('NB-0004', 'batal') })),
    ).toBe('NB-0004 · Pak Slamet (isi baru) (dibatalkan)')
  })
  it('saldo awal bulan + baris bulan ini urut id; akhir = baris terakhir (mockup Tembaga)', () => {
    const awal = new Map([[1, { kg: 180, nilai: 21600000 }]])
    const m = [
      mut({ id: 12, barang_id: 1, sumber: 'nota_jual', keluar_kg: 60, sisa_kg: 165, sisa_nilai: 19800000, nota: nota('NJ-0005') }),
      mut({ id: 10, barang_id: 1, sumber: 'nota_beli', masuk_kg: 45, sisa_kg: 225, sisa_nilai: 27000000, nota: nota('NB-0004') }),
    ]
    const [t, a] = susunBukuStok(barang, awal, m, '2026-11')
    expect(t.baris.map((b) => [b.keterangan, b.masuk, b.keluar, b.sisa])).toEqual([
      ['Saldo awal', 0, 0, 180],
      ['NB-0004 · Pak Slamet', 45, 0, 225],
      ['NJ-0005 · Pabrik C', 0, 60, 165],
    ])
    expect(t.baris[0].tanggal).toBe('2026-11-01T00:00:00+07:00')
    expect(t.akhir).toEqual({ kg: 165, nilai: 19800000 })
    // Logam tanpa keluar-masuk: hanya saldo awal 0, akhir = awal
    expect(a.baris).toHaveLength(1)
    expect(a.akhir).toEqual({ kg: 0, nilai: 0 })
  })
  it('bulan pertama: baris "Saldo awal" 0 dilewati bila langsung ada "Stok awal"', () => {
    const m = [mut({ id: 1, barang_id: 1, sumber: 'saldo_awal', masuk_kg: 245.5, sisa_kg: 245.5, sisa_nilai: 29460000 })]
    const [t] = susunBukuStok(barang, new Map(), m, '2026-12')
    expect(t.baris.map((b) => b.keterangan)).toEqual(['Stok awal'])
  })
  it('logam nonaktif hanya tampil bila masih ada stok atau keluar-masuk', () => {
    expect(susunBukuStok(barang, new Map(), [], '2026-11').map((b) => b.nama)).toEqual(['Tembaga', 'Aluminium'])
    expect(susunBukuStok(barang, new Map([[3, { kg: 2, nilai: 100 }]]), [], '2026-11').map((b) => b.nama)).toContain('Timah')
  })
  it('semua logam: rekap awal/masuk/keluar/sisa per logam + daftar gabungan urut id', () => {
    const awal = new Map([[1, { kg: 180, nilai: 21600000 }]])
    const m = [
      mut({ id: 12, barang_id: 1, sumber: 'nota_jual', keluar_kg: 60, sisa_kg: 165, sisa_nilai: 19800000, nota: nota('NJ-0005') }),
      mut({ id: 11, barang_id: 2, sumber: 'nota_beli', masuk_kg: 0.1, sisa_kg: 0.1, sisa_nilai: 1500, nota: nota('NB-0005') }),
      mut({ id: 13, barang_id: 2, sumber: 'nota_beli', masuk_kg: 0.2, sisa_kg: 0.3, sisa_nilai: 4500, nota: nota('NB-0006') }),
      mut({ id: 10, barang_id: 1, sumber: 'nota_beli', masuk_kg: 45, sisa_kg: 225, sisa_nilai: 27000000, nota: nota('NB-0004') }),
    ]
    const buku = susunBukuStok(barang, awal, m, '2026-11')
    expect(rekapStok(buku).map((r) => [r.nama, r.awal, r.masuk, r.keluar, r.sisa, r.nilai])).toEqual([
      ['Tembaga', 180, 45, 60, 165, 19800000],
      ['Aluminium', 0, 0.3, 0, 0.3, 4500],
    ])
    expect(gabungMutasi(buku).map((x) => [x.kunci, x.nama, x.keterangan])).toEqual([
      ['10', 'Tembaga', 'NB-0004 · Pak Slamet'],
      ['11', 'Aluminium', 'NB-0005 · Pak Slamet'],
      ['12', 'Tembaga', 'NJ-0005 · Pabrik C'],
      ['13', 'Aluminium', 'NB-0006 · Pak Slamet'],
    ])
    expect(jumlahKg([0.1, 0.2])).toBe(0.3)
  })
  it('nilai stok: "245,5 kg × HPP Rp 120.000"; HPP pecahan 2 desimal; kosong', () => {
    expect(rumusNilaiStok({ kg: 245.5, nilai: 29460000 })).toBe('245,5 kg × HPP Rp 120.000')
    expect(rumusNilaiStok({ kg: 257.5, nilai: 30924000 })).toBe('257,5 kg × HPP Rp 120.093,20')
    expect(rumusNilaiStok({ kg: 0, nilai: 0 })).toBe('Stok kosong')
  })
})

describe('lain-lain', () => {
  it('tanggal neraca: hari ini untuk bulan berjalan, akhir bulan untuk bulan lalu', () => {
    const kini = new Date('2026-12-01T07:00:00Z')
    expect(tanggalNeraca('2026-12', kini)).toBe('2026-12-01')
    expect(tanggalNeraca('2026-11', kini)).toBe('2026-11-30')
    expect(tanggalNeraca('2026-02', kini)).toBe('2026-02-28')
  })
  it('nama file PDF', () => {
    expect(namaFileBuku('November 2026')).toBe('Buku-Besar-Neraca_November-2026.pdf')
  })
})
