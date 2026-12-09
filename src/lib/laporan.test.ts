import { describe, expect, it } from 'vitest'
import type { RingkasanBulan } from './buku'
import { barisLaporan, daftarBulan, labelNilaiStok, namaFileLaporan } from './laporan'
import { namaCustomer, namaLogam } from './notaRingkas'
import { namaBulanPendek } from './tanggal'

// SPEC 12 skenario 7 (setelah S2–S6)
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

describe('laporan owner (SPEC 7.4, angka = ringkasan_bulan)', () => {
  it('kartu utama "Untung penjualan" (SPEC 4), bukan "selisih jual − beli"', () => {
    const b = barisLaporan(S7, true)
    expect(b[0]).toMatchObject({ label: 'Untung penjualan', rincian: 'penjualan − modal (HPP) barang terjual', nilai: 339641 })
    expect(b.map((x) => x.label)).not.toContain('Selisih jual − beli')
  })
  it('isi kartu S7', () => {
    const b = Object.fromEntries(barisLaporan(S7, true).map((x) => [x.label, x]))
    expect(b['Pembelian']).toMatchObject({ nilai: 2189000, rincian: '41,0 kg masuk' })
    expect(b['Penjualan']).toMatchObject({ nilai: 7245000, rincian: '57,5 kg keluar' })
    expect(b['Nilai stok sekarang']).toMatchObject({ nilai: 55643408, rincian: 'dihitung dari HPP rata-rata' })
    expect(b['Selisih audit']).toMatchObject({ nilai: -350233, rincian: '−4,5 kg', nada: 'merah' })
    expect(b['Untung transaksi langsung']).toMatchObject({ nilai: 240000, nada: 'hijau' })
    expect(b['Laba bulan ini']).toMatchObject({ nilai: 229408, nada: 'hijau', tebal: true })
  })
  it('S9: laba minus berwarna merah', () => {
    const b = barisLaporan({ ...S7, untung_penjualan: 0, laba: -110233 }, true)
    expect(b.at(-1)).toMatchObject({ nilai: -110233, nada: 'merah' })
  })
  it('label nilai stok: sekarang (bulan berjalan) / akhir bulan', () => {
    expect(labelNilaiStok(true)).toBe('Nilai stok sekarang')
    expect(labelNilaiStok(false)).toBe('Nilai stok akhir bulan')
    expect(barisLaporan(S7, false)[3].label).toBe('Nilai stok akhir bulan')
  })
  it('daftar bulan dari bulan mulai sampai sekarang, terbaru di atas', () => {
    expect(daftarBulan('2026-11', '2027-01')).toEqual(['2027-01', '2026-12', '2026-11'])
    expect(daftarBulan(null, '2026-12')).toEqual(['2026-12'])
    expect(daftarBulan('2027-05', '2026-12')).toEqual(['2026-12'])
  })
  it('nama file & nama bulan pendek', () => {
    expect(namaFileLaporan('November 2026')).toBe('Laporan-Owner_November-2026.pdf')
    expect(namaBulanPendek('2026-11')).toBe('Nov 2026')
  })
})

describe('ringkasan nota (Beranda & Daftar nota)', () => {
  const n = { penjual: { nama: 'Pak Darto' }, pembeli: { nama: 'Pabrik C' } }
  it('nama customer per jenis', () => {
    expect(namaCustomer({ ...n, jenis: 'beli' })).toBe('Pak Darto')
    expect(namaCustomer({ ...n, jenis: 'jual' })).toBe('Pabrik C')
    expect(namaCustomer({ ...n, jenis: 'langsung' })).toBe('Pak Darto → Pabrik C')
  })
  it('nama logam unik', () => {
    expect(namaLogam({ nota_item: [{ barang: { nama: 'Tembaga' } }, { barang: { nama: 'Aluminium' } }, { barang: { nama: 'Tembaga' } }] })).toBe(
      'Tembaga, Aluminium',
    )
  })
})
