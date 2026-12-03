/**
 * Pemakaian ruang penyimpanan file (foto stok + logo) dibanding kuota paket gratis
 * Supabase (1 GB). Angka byte dari RPC `pemakaian_penyimpanan` (0009).
 * Satuan desimal seperti Supabase: 1 KB = 1.000 byte, 1 GB = 1.000.000.000 byte.
 */
import { angka } from './format'

/** Kuota file storage paket gratis Supabase. Ubah bila paket di-upgrade. */
export const KUOTA_BYTE = 1_000_000_000
/** Mulai diberi peringatan "hampir penuh" (persen terpakai). */
export const BATAS_PERINGATAN = 80

export interface PemakaianMentah {
  foto_byte: number
  foto_jumlah: number
  lain_byte: number
}

const satuDesimal = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const sampaiDuaDesimal = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })

/** 0 → "0 KB"; 86.093 → "86 KB"; 12.345.678 → "12,3 MB"; 1.000.000.000 → "1 GB"; 1.020.000.000 → "1,02 GB" */
export function ukuranFile(byte: number): string {
  const b = Math.max(0, byte)
  if (b < 999_500) return `${angka(Math.round(b / 1000))} KB`
  if (b < 999_950_000) return `${satuDesimal.format(b / 1_000_000)} MB`
  return `${sampaiDuaDesimal.format(b / 1_000_000_000)} GB`
}

/** 0 → "0%"; 0,0086 → "kurang dari 0,1%"; 12,34 → "12,3%"; 100+ → "100%" */
export function teksPersen(persen: number): string {
  if (persen <= 0) return '0%'
  if (persen < 0.1) return 'kurang dari 0,1%'
  if (persen >= 100) return '100%'
  return `${satuDesimal.format(Math.floor(persen * 10) / 10)}%`
}

export interface Pemakaian {
  terpakai: number
  kuota: number
  sisa: number
  persen: number
  fotoByte: number
  fotoJumlah: number
  lainByte: number
  /** Rata-rata byte per foto (foto besar + gambar mini); null bila belum ada foto */
  perFoto: number | null
  /** Perkiraan jumlah foto lagi yang masih muat; null bila belum ada foto */
  muatLagi: number | null
  status: 'aman' | 'hampir' | 'penuh'
}

/** Bulatkan ke bawah supaya perkiraan tidak berlebihan: 11.614 → 11.600; 642 → 640; 7 → 7 */
export function bulatkanPerkiraan(n: number): number {
  const x = Math.max(0, Math.floor(n))
  if (x >= 1000) return Math.floor(x / 100) * 100
  if (x >= 100) return Math.floor(x / 10) * 10
  return x
}

export function hitungPemakaian(p: PemakaianMentah, kuota = KUOTA_BYTE): Pemakaian {
  const fotoByte = Number(p.foto_byte) || 0
  const lainByte = Number(p.lain_byte) || 0
  const fotoJumlah = Number(p.foto_jumlah) || 0
  const terpakai = fotoByte + lainByte
  const sisa = Math.max(0, kuota - terpakai)
  const persen = kuota > 0 ? (terpakai / kuota) * 100 : 100
  const perFoto = fotoJumlah > 0 ? fotoByte / fotoJumlah : null
  return {
    terpakai,
    kuota,
    sisa,
    persen,
    fotoByte,
    fotoJumlah,
    lainByte,
    perFoto,
    muatLagi: perFoto ? bulatkanPerkiraan(sisa / perFoto) : null,
    status: persen >= 100 ? 'penuh' : persen >= BATAS_PERINGATAN ? 'hampir' : 'aman',
  }
}

// ---------------------------------------------------------------- Hapus foto lama

/** Satu tanggal (folder `foto-stok/<tanggal>/`) dari RPC `foto_per_hari` (0010). */
export interface FotoHari {
  tanggal: string
  /** Jumlah foto (gambar mini tidak dihitung) */
  foto: number
  /** Ukuran semua berkas di folder itu (foto + gambar mini) */
  byte: number
}

/** Pilihan cepat "lebih lama dari …" di Pengaturan → Penyimpanan foto. */
export const PILIHAN_UMUR: readonly { bulan: number; teks: string }[] = [
  { bulan: 1, teks: '1 bulan' },
  { bulan: 3, teks: '3 bulan' },
  { bulan: 6, teks: '6 bulan' },
  { bulan: 12, teks: '1 tahun' },
]

const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/

/** Foto yang tanggalnya SEBELUM `sebelum` (tanggal itu sendiri tidak ikut). */
export function fotoSebelum(perHari: FotoHari[], sebelum: string): { hari: string[]; foto: number; byte: number } {
  const lama = perHari.filter((h) => POLA_TANGGAL.test(h.tanggal) && h.tanggal < sebelum)
  return {
    hari: lama.map((h) => h.tanggal).sort(),
    foto: lama.reduce((s, h) => s + (Number(h.foto) || 0), 0),
    byte: lama.reduce((s, h) => s + (Number(h.byte) || 0), 0),
  }
}
