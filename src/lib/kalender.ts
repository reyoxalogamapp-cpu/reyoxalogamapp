/**
 * Logika pemilih rentang tanggal (Daftar nota): kisi bulan, pilihan cepat, label, dan langkah memilih.
 * Semua tanggal berupa "YYYY-MM-DD" (hari kalender Jakarta); tidak ada jam di sini.
 */
import { geserBulan, geserHari } from './tanggal'

export interface Rentang {
  dari: string | null
  sampai: string | null
}

/** Nama hari kolom kisi, mulai Senin */
export const NAMA_HARI_PENDEK = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

/**
 * Kisi satu bulan "YYYY-MM": selalu 6 baris × 7 kolom (Senin dulu) supaya tinggi panel tidak
 * berubah saat pindah bulan; sel di luar bulan = null.
 */
export function kisiBulan(bulan: string): (string | null)[] {
  const pertama = new Date(`${bulan}-01T12:00:00Z`)
  const geser = (pertama.getUTCDay() + 6) % 7
  const jumlahHari = new Date(Date.UTC(pertama.getUTCFullYear(), pertama.getUTCMonth() + 1, 0)).getUTCDate()
  const sel: (string | null)[] = Array.from({ length: 42 }, () => null)
  for (let h = 1; h <= jumlahHari; h++) sel[geser + h - 1] = `${bulan}-${String(h).padStart(2, '0')}`
  return sel
}

/** Hari terakhir bulan "YYYY-MM" → "YYYY-MM-DD" */
export function akhirBulan(bulan: string): string {
  return geserHari(`${geserBulan(bulan, 1)}-01`, -1)
}

export interface PilihanCepat {
  id: string
  teks: string
  dari: string
  sampai: string
}

/** Pilihan cepat dihitung dari tanggal hari ini (Jakarta) */
export function pilihanCepat(hariIni: string): PilihanCepat[] {
  const bulan = hariIni.slice(0, 7)
  const lalu = geserBulan(bulan, -1)
  return [
    { id: 'hari-ini', teks: 'Hari ini', dari: hariIni, sampai: hariIni },
    { id: 'kemarin', teks: 'Kemarin', dari: geserHari(hariIni, -1), sampai: geserHari(hariIni, -1) },
    { id: '7-hari', teks: '7 hari terakhir', dari: geserHari(hariIni, -6), sampai: hariIni },
    { id: 'bulan-ini', teks: 'Bulan ini', dari: `${bulan}-01`, sampai: hariIni },
    { id: 'bulan-lalu', teks: 'Bulan lalu', dari: `${lalu}-01`, sampai: akhirBulan(lalu) },
  ]
}

/** Pilihan cepat yang sama persis dengan rentang, bila ada */
export function cocokPilihan(r: Rentang, hariIni: string): PilihanCepat | undefined {
  return pilihanCepat(hariIni).find((p) => p.dari === r.dari && p.sampai === r.sampai)
}

const fTgl = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const fTglBulan = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const fHariTgl = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const fLengkap = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

const tgl = (t: string) => new Date(`${t}T12:00:00Z`)

/** "2026-12-15" → "15 Des 2026" */
export function tanggalSingkat(t: string): string {
  return fTgl.format(tgl(t))
}

/** "2026-12-15" → "Selasa, 15 Desember 2026" (label tombol hari untuk pembaca layar) */
export function tanggalLengkap(t: string): string {
  return fLengkap.format(tgl(t))
}

/** Jumlah hari dalam rentang, termasuk kedua ujung */
export function jumlahHari(dari: string, sampai: string): number {
  return Math.round((tgl(sampai).getTime() - tgl(dari).getTime()) / 86_400_000) + 1
}

/**
 * Teks rentang yang ringkas:
 * "Selasa, 15 Des 2026" · "1–15 Des 2026" · "28 Nov – 15 Des 2026" · "28 Des 2025 – 3 Jan 2026"
 * · "Sejak 1 Des 2026" · "Sampai 15 Des 2026" · "Semua tanggal".
 */
export function teksRentang(r: Rentang): string {
  const { dari, sampai } = r
  if (!dari && !sampai) return 'Semua tanggal'
  if (dari && !sampai) return `Sejak ${tanggalSingkat(dari)}`
  if (!dari && sampai) return `Sampai ${tanggalSingkat(sampai)}`
  const a = dari as string
  const b = sampai as string
  if (a === b) return fHariTgl.format(tgl(a))
  if (a.slice(0, 7) === b.slice(0, 7)) return `${Number(a.slice(8))}–${tanggalSingkat(b)}`
  if (a.slice(0, 4) === b.slice(0, 4)) return `${fTglBulan.format(tgl(a))} – ${tanggalSingkat(b)}`
  return `${tanggalSingkat(a)} – ${tanggalSingkat(b)}`
}

/**
 * Satu ketukan di kalender:
 * - belum ada awal, atau rentang sudah lengkap → mulai rentang baru dari tanggal itu;
 * - sudah ada awal → tanggal itu jadi ujung lain (ditukar bila lebih awal), rentang selesai.
 */
export function ketukTanggal(draf: Rentang, t: string): Rentang & { selesai: boolean } {
  if (!draf.dari || draf.sampai) return { dari: t, sampai: null, selesai: false }
  if (t < draf.dari) return { dari: t, sampai: draf.dari, selesai: true }
  return { dari: draf.dari, sampai: t, selesai: true }
}

/** Posisi sel terhadap rentang (untuk pita warna): ujung awal/akhir, di dalam, atau di luar */
export function posisiDalamRentang(t: string, dari: string | null, sampai: string | null): 'awal' | 'akhir' | 'tunggal' | 'dalam' | null {
  if (!dari) return null
  const ujung = sampai ?? dari
  const [a, b] = dari <= ujung ? [dari, ujung] : [ujung, dari]
  if (t === a && t === b) return 'tunggal'
  if (t === a) return 'awal'
  if (t === b) return 'akhir'
  if (t > a && t < b) return 'dalam'
  return null
}
