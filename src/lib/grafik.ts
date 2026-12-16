/**
 * Data untuk grafik Laporan & Beranda (fungsi murni, diuji tanpa layar).
 * Angka tetap dari database; di sini hanya dijumlahkan per hari / per logam
 * dan dicocokkan dengan ringkasan_bulan.
 */
import { geserHari, hariIniJakarta, rentangBulan } from './tanggal'

const f1 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 })

/** Rupiah ringkas untuk sumbu & label kecil: 7245000 → "7,2 jt"; 850000 → "850 rb"; 1,2 M */
export function rpRingkas(n: number): string {
  const a = Math.abs(n)
  const t = n < 0 ? '−' : ''
  if (a >= 1e9) return `${t}${f1.format(a / 1e9)} M`
  if (a >= 1e6) return `${t}${f1.format(a / 1e6)} jt`
  if (a >= 1e3) return `${t}${f1.format(a / 1e3)} rb`
  return `${t}${f1.format(a)}`
}

/**
 * Perubahan hari ini dibanding kemarin, dalam persen bulat (Beranda): (100, 80) → 25; (60, 80) → −25.
 * null bila kemarin 0 (tidak bisa dibandingkan).
 */
export function persenBanding(kini: number, lalu: number): number | null {
  if (!(lalu > 0)) return null
  return Math.round(((kini - lalu) / lalu) * 100)
}

/** Garis sumbu rapi: 0 sampai ≥ maks dengan langkah 1/2/2,5/5 × 10^k. */
export function sumbuRapi(maks: number, jumlah = 4): number[] {
  if (!(maks > 0)) return [0]
  const kasar = maks / jumlah
  const pangkat = 10 ** Math.floor(Math.log10(kasar))
  const langkah = [1, 2, 2.5, 5, 10].map((x) => x * pangkat).find((x) => x >= kasar) ?? 10 * pangkat
  const atas = Math.ceil(maks / langkah) * langkah
  const hasil: number[] = []
  for (let v = 0; v <= atas + langkah / 2; v += langkah) hasil.push(Math.round(v))
  return hasil
}

// ---------------------------------------------------------------- per hari

export interface NotaHarian {
  jenis: string
  total: number
  total_berat: number
  tanggal: string
}

export interface Hari {
  /** "YYYY-MM-DD" (Jakarta) */
  tanggal: string
  beli: number
  jual: number
  kgBeli: number
  kgJual: number
}

function jumlahkan(nota: NotaHarian[], hari: string[]): Hari[] {
  const peta = new Map(hari.map((t) => [t, { tanggal: t, beli: 0, jual: 0, kgBeli: 0, kgJual: 0 }]))
  for (const n of nota) {
    const h = peta.get(hariIniJakarta(new Date(n.tanggal)))
    if (!h) continue
    const kg10 = Math.round(n.total_berat * 10)
    if (n.jenis === 'beli') {
      h.beli += n.total
      h.kgBeli = (Math.round(h.kgBeli * 10) + kg10) / 10
    } else if (n.jenis === 'jual') {
      h.jual += n.total
      h.kgJual = (Math.round(h.kgJual * 10) + kg10) / 10
    }
  }
  return [...peta.values()]
}

/** Pembelian & penjualan per hari dalam satu bulan; bulan berjalan sampai hari ini saja. */
export function perHari(nota: NotaHarian[], bulan: string, kini: Date = new Date()): Hari[] {
  const r = rentangBulan(bulan)
  const hariIni = hariIniJakarta(kini)
  const hari: string[] = []
  for (let t = r.tglAwal; t < r.tglAkhir && t <= hariIni; t = geserHari(t, 1)) hari.push(t)
  return jumlahkan(nota, hari)
}

/** 7 hari terakhir sampai hari ini (lama → baru), untuk grafik mini Beranda. */
export function tujuhHari(nota: NotaHarian[], kini: Date = new Date()): Hari[] {
  const hariIni = hariIniJakarta(kini)
  return jumlahkan(
    nota,
    Array.from({ length: 7 }, (_, i) => geserHari(hariIni, i - 6)),
  )
}

// ---------------------------------------------------------------- per logam

export interface ItemUntung {
  barang_id: number
  jumlah: number
  jumlah_beli: number
  hpp_keluar: number
  /** jenis nota: 'jual' atau 'langsung' */
  jenis: string
}

export interface UntungLogam {
  /** null = gabungan "Lainnya" */
  barangId: number | null
  nama: string
  warna: string | null
  untung: number
}

/**
 * Untung per logam satu bulan: jual = jumlah − HPP keluar; langsung = jumlah − jumlah beli.
 * Urut terbesar; lebih dari `maks` logam → sisanya digabung jadi "Lainnya".
 * Jumlah semua = untung_penjualan + untung_langsung di ringkasan_bulan.
 */
export function untungPerLogam(
  item: ItemUntung[],
  barang: { id: number; nama: string; warna: string }[],
  maks = 6,
): UntungLogam[] {
  const jumlah = new Map<number, number>()
  for (const i of item) {
    const u = i.jenis === 'langsung' ? i.jumlah - i.jumlah_beli : i.jenis === 'jual' ? i.jumlah - i.hpp_keluar : 0
    jumlah.set(i.barang_id, (jumlah.get(i.barang_id) ?? 0) + u)
  }
  const peta = new Map(barang.map((b) => [b.id, b]))
  const urut = [...jumlah.entries()]
    .map(([id, untung]) => ({ barangId: id, nama: peta.get(id)?.nama ?? 'Logam', warna: peta.get(id)?.warna ?? null, untung }))
    .sort((a, b) => b.untung - a.untung || a.nama.localeCompare(b.nama))
  if (urut.length <= maks) return urut
  const atas = urut.slice(0, maks - 1)
  const sisa = urut.slice(maks - 1)
  return [...atas, { barangId: null, nama: `Lainnya (${sisa.length} logam)`, warna: null, untung: sisa.reduce((s, x) => s + x.untung, 0) }]
}
