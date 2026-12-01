/**
 * Laporan owner (SPEC 7.4): semua angka dari `ringkasan_bulan` (database).
 * SPEC 4: kartu utama "Untung penjualan" (penjualan − HPP barang terjual),
 * bukan "selisih jual − beli".
 */
import type { RingkasanBulan } from './buku'
import { angkaKg, angkaKgBertanda } from './format'

export interface BarisLaporan {
  label: string
  rincian: string
  nilai: number
  nada?: 'hijau' | 'merah'
  /** Baris utama / jumlah (tebal) */
  tebal?: boolean
}

/** Isi kartu laporan sebagai baris (tabel PDF memakai urutan yang sama dengan layar). */
export function barisLaporan(r: RingkasanBulan, bulanBerjalan: boolean): BarisLaporan[] {
  return [
    { label: 'Untung penjualan', rincian: 'penjualan − modal (HPP) barang terjual', nilai: r.untung_penjualan, tebal: true, nada: r.untung_penjualan < 0 ? 'merah' : undefined },
    { label: 'Pembelian', rincian: `${angkaKg(r.kg_masuk)} kg masuk`, nilai: r.pembelian },
    { label: 'Penjualan', rincian: `${angkaKg(r.kg_keluar)} kg keluar`, nilai: r.penjualan },
    { label: labelNilaiStok(bulanBerjalan), rincian: 'dihitung dari HPP rata-rata', nilai: r.nilai_stok_akhir },
    { label: 'Selisih audit', rincian: `${angkaKgBertanda(r.selisih_audit_kg)} kg`, nilai: r.selisih_audit_rp, nada: r.selisih_audit_rp < 0 ? 'merah' : undefined },
    {
      label: 'Untung transaksi langsung',
      rincian: `${r.jumlah_langsung} transaksi · tanpa lewat stok gudang`,
      nilai: r.untung_langsung,
      nada: r.untung_langsung < 0 ? 'merah' : 'hijau',
    },
    { label: 'Laba bulan ini', rincian: 'untung penjualan + untung langsung + selisih audit', nilai: r.laba, tebal: true, nada: r.laba < 0 ? 'merah' : 'hijau' },
  ]
}

/** "Nilai stok sekarang" untuk bulan berjalan, "Nilai stok akhir bulan" untuk bulan lalu. */
export function labelNilaiStok(bulanBerjalan: boolean): string {
  return bulanBerjalan ? 'Nilai stok sekarang' : 'Nilai stok akhir bulan'
}

/** "Laporan-Owner_November-2026.pdf" */
export function namaFileLaporan(namaBulanTeks: string): string {
  return `Laporan-Owner_${namaBulanTeks.replace(/\s+/g, '-')}.pdf`
}

/** Daftar bulan untuk pemilih: dari bulan mulai sampai bulan ini, terbaru di atas. "YYYY-MM" */
export function daftarBulan(mulai: string | null | undefined, kini: string): string[] {
  const hasil: string[] = []
  let [y, m] = kini.split('-').map(Number)
  const batas = mulai && mulai <= kini ? mulai : kini
  for (let i = 0; i < 240; i++) {
    const b = `${y}-${String(m).padStart(2, '0')}`
    hasil.push(b)
    if (b <= batas) break
    m -= 1
    if (m === 0) {
      m = 12
      y -= 1
    }
  }
  return hasil
}
