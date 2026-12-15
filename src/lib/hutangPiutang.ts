/**
 * Hutang / piutang uang TANPA nota (migration 0015), owner & admin:
 * - piutang : orang berhutang uang ke usaha (uang akan masuk)
 * - hutang  : usaha berhutang uang ke orang (uang akan keluar)
 * - lewat kas   : uangnya berpindah saat dicatat (piutang: kas keluar; hutang: kas masuk)
 * - hutang lama : sudah ada sebelum dicatat di aplikasi, kas tidak berubah (khusus owner)
 * Pembayaran (boleh dicicil) selalu mengubah kas. Aturan & pesan sama dengan
 * simpan_hutang_piutang / bayar_hutang_piutang di database.
 */
import type { PihakSisa } from './sisa'

export type ArahHutang = 'piutang' | 'hutang'

/** Piutang dikelompokkan bersama sisa dari pembeli, hutang bersama sisa ke penjual */
export const PIHAK_ARAH: Record<ArahHutang, PihakSisa> = { piutang: 'pembeli', hutang: 'penjual' }

export const NAMA_ARAH: Record<ArahHutang, string> = { piutang: 'Piutang', hutang: 'Hutang' }

export const ARTI_ARAH: Record<ArahHutang, string> = {
  piutang: 'Orang berhutang uang ke Anda. Uangnya akan masuk ke kas saat dibayar.',
  hutang: 'Anda berhutang uang ke orang. Uangnya akan keluar dari kas saat dibayar.',
}

/** Satu baris view `sisa_hutang_piutang` */
export interface BarisHutangPiutang {
  id: number
  customer_id: number
  customer_nama: string | null
  arah: ArahHutang
  /** "YYYY-MM-DD" (tanggal Jakarta) */
  tanggal: string
  jumlah: number
  lewat_kas: boolean
  keterangan: string | null
  dibuat_oleh: string
  dibuat_pada: string
  dibayar: number
  sisa: number
}

/** Satu baris tabel `bayar_hutang_piutang` */
export interface BayarHutangPiutang {
  id: number
  hutang_piutang_id: number
  tanggal: string
  jumlah: number
  keterangan: string | null
  dibuat_oleh: string
  dibuat_pada: string
}

/** Judul satu catatan di daftar: "Piutang tanpa nota" / "Hutang lama" */
export function judulCatatan(h: Pick<BarisHutangPiutang, 'arah' | 'lewat_kas'>): string {
  return `${NAMA_ARAH[h.arah]} ${h.lewat_kas ? 'tanpa nota' : 'lama'}`
}

/** Pilihan cara mencatat (radio di form): uang berpindah sekarang, atau hutang lama */
export function teksCaraCatat(arah: ArahHutang, lewatKas: boolean): { judul: string; keterangan: string } {
  if (!lewatKas)
    return {
      judul: arah === 'piutang' ? 'Piutang lama' : 'Hutang lama',
      keterangan: 'Sudah ada sebelum dicatat di aplikasi. Kas tidak berubah.',
    }
  return arah === 'piutang'
    ? { judul: 'Uang dipinjamkan sekarang', keterangan: 'Uang keluar dari kas' }
    : { judul: 'Uang dipinjam sekarang', keterangan: 'Uang masuk ke kas' }
}

/** Pengaruh catatan ke kas saat dicatat */
export function arahKasCatat(arah: ArahHutang, lewatKas: boolean): 'masuk' | 'keluar' | null {
  if (!lewatKas) return null
  return arah === 'hutang' ? 'masuk' : 'keluar'
}

/** Pengaruh pembayaran ke kas: piutang dibayar → masuk, hutang dibayar → keluar */
export function arahKasBayar(arah: ArahHutang): 'masuk' | 'keluar' {
  return arah === 'piutang' ? 'masuk' : 'keluar'
}

/** "Terima pembayaran" (piutang) / "Bayar hutang" (hutang) */
export function judulBayar(arah: ArahHutang): string {
  return arah === 'piutang' ? 'Terima pembayaran' : 'Bayar hutang'
}

/** Pesan bila catatan belum sah (sama dengan simpan_hutang_piutang), atau null. */
export function cekCatatHutang(adaCustomer: boolean, jumlah: number | null): string | null {
  if (!adaCustomer) return 'Pilih nama orangnya dulu.'
  if (jumlah == null || jumlah <= 0) return 'Jumlah harus lebih dari 0'
  return null
}

/** Pesan bila pembayaran belum sah (sama dengan bayar_hutang_piutang), atau null. */
export function cekBayarHutang(jumlah: number | null, sisa: number): string | null {
  if (sisa <= 0) return 'Sudah lunas'
  if (jumlah == null || jumlah <= 0) return 'Jumlah pembayaran harus lebih dari 0'
  if (jumlah > sisa) return 'Jumlah pembayaran tidak boleh lebih dari sisa'
  return null
}
