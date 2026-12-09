/**
 * Saldo customer (migration 0013), dicatat tanpa nota lalu dipakai memotong nota:
 * - saldo pembeli          = uang pembeli yang dititipkan di usaha (memotong nota jual)
 * - saldo saya di penjual  = uang usaha yang sudah diberikan ke penjual (memotong nota beli)
 * Saldo = setoran + saldo lama − dikembalikan − dipakai nota − dipakai melunasi sisa.
 * Aturan & pesan sama dengan simpan_saldo / simpan_nota / simpan_pelunasan di database.
 */
import type { PihakSisa } from './sisa'

export type PihakSaldo = PihakSisa
export type JenisSaldo = 'setor' | 'kembali' | 'awal'
/** Sumber baris riwayat (view `riwayat_saldo`) */
export type SumberSaldo = JenisSaldo | 'nota' | 'pelunasan'

export const NAMA_SALDO: Record<PihakSaldo, string> = {
  pembeli: 'Saldo pembeli',
  penjual: 'Saldo saya di penjual',
}

export const ARTI_SALDO: Record<PihakSaldo, string> = {
  pembeli: 'Uang pembeli yang dititipkan di Anda. Dipakai untuk memotong nota jual.',
  penjual: 'Uang Anda yang sudah diberikan ke penjual. Dipakai untuk memotong nota beli.',
}

/** Teks jenis catatan saldo untuk satu pihak */
export function namaJenisSaldo(pihak: PihakSaldo, jenis: JenisSaldo): string {
  if (jenis === 'awal') return 'Saldo lama'
  if (pihak === 'pembeli') return jenis === 'setor' ? 'Pembeli menitip saldo' : 'Dikembalikan ke pembeli'
  return jenis === 'setor' ? 'Diberikan ke penjual' : 'Dikembalikan penjual'
}

/** Pengaruh catatan saldo ke kas (saldo lama tidak mengubah kas) */
export function arahKasSaldo(pihak: PihakSaldo, jenis: JenisSaldo): 'masuk' | 'keluar' | null {
  if (jenis === 'awal') return null
  return (pihak === 'pembeli') === (jenis === 'setor') ? 'masuk' : 'keluar'
}

/** Satu baris view `saldo_customer` */
export interface BarisSaldo {
  customer_id: number
  customer_nama: string | null
  pihak: PihakSaldo
  masuk: number
  kembali: number
  dipakai: number
  saldo: number
  terakhir: string | null
}

/** Satu baris view `riwayat_saldo` */
export interface BarisRiwayatSaldo {
  customer_id: number
  pihak: PihakSaldo
  sumber: SumberSaldo
  saldo_id: number | null
  nota_id: number | null
  nomor: string | null
  tanggal: string
  waktu: string
  jumlah: number
  /** + menambah saldo, − mengurangi saldo */
  perubahan: number
  keterangan: string | null
  dibuat_oleh: string
}

/** Judul satu baris riwayat saldo */
export function judulRiwayat(b: Pick<BarisRiwayatSaldo, 'pihak' | 'sumber' | 'nomor'>): string {
  if (b.sumber === 'nota') return `Memotong nota ${b.nomor ?? ''}`.trim()
  if (b.sumber === 'pelunasan') return `Melunasi sisa nota ${b.nomor ?? ''}`.trim()
  return namaJenisSaldo(b.pihak, b.sumber)
}

export interface RingkasanSaldo {
  total: number
  customer: BarisSaldo[]
}

/** Saldo satu pihak yang masih ada (> 0), terbesar di atas. */
export function kelompokkanSaldo(baris: BarisSaldo[], pihak: PihakSaldo): RingkasanSaldo {
  const customer = baris
    .filter((b) => b.pihak === pihak && b.saldo > 0)
    .sort((a, b) => b.saldo - a.saldo || (a.customer_nama ?? '').localeCompare(b.customer_nama ?? '', 'id'))
  return { total: customer.reduce((s, b) => s + b.saldo, 0), customer }
}

/** Saldo satu customer di satu pihak (0 bila belum ada) */
export function saldoDari(baris: BarisSaldo[] | undefined, customerId: number | null | undefined, pihak: PihakSaldo): number {
  if (customerId == null || !baris) return 0
  return baris.find((b) => b.customer_id === customerId && b.pihak === pihak)?.saldo ?? 0
}

/** Pesan bila catatan saldo belum sah (aturan sama dengan simpan_saldo), atau null. */
export function cekCatatSaldo(jenis: JenisSaldo, jumlah: number | null, saldo: number): string | null {
  if (jumlah == null || jumlah <= 0) return 'Jumlah saldo harus lebih dari 0'
  if (jenis === 'kembali' && jumlah > saldo) return 'Jumlah dikembalikan tidak boleh lebih dari saldo'
  return null
}

/** Pesan saldo tidak cukup (sama dengan database) */
export function pesanSaldoKurang(pihak: PihakSaldo): string {
  return pihak === 'penjual' ? 'Saldo di penjual tidak cukup' : 'Saldo pembeli tidak cukup'
}

// ------------------------------------------------------------- pembayaran satu sisi nota

/** Isian pembayaran satu sisi di form nota */
export interface IsianBayar {
  /** Potong dari saldo (kosong = tidak memakai saldo) */
  potong: number | null
  /** Dengan saldo: sisa setelah saldo dibayar sekarang (true) atau belum lunas (false) */
  lunas: boolean
  /** Tanpa saldo: DP (kosong = lunas). Dengan saldo & belum lunas: uang yang dibayar sekarang. */
  dp: number | null
}

export const BAYAR_KOSONG: IsianBayar = { potong: null, lunas: true, dp: null }

/** Nilai yang dikirim ke simpan_nota untuk satu sisi: potong_saldo & dp */
export function nilaiBayar(tagihan: number, b: IsianBayar): { potong: number; dp: number } {
  const potong = Math.max(b.potong ?? 0, 0)
  if (potong === 0) return { potong: 0, dp: b.dp ?? 0 }
  if (potong >= tagihan) return { potong, dp: 0 }
  return { potong, dp: b.lunas ? tagihan - potong : (b.dp ?? 0) }
}

/**
 * Kebalikan nilaiBayar: isian form dari potong_saldo & dp yang tersimpan (draft nota yang
 * dibuka lagi lewat "Ubah & kirim ulang"). nilaiBayar(tagihan, hasilnya) = { potong, dp }.
 */
export function isianDariNilai(tagihan: number, potong: number, dp: number): IsianBayar {
  if (potong <= 0) return { potong: null, lunas: true, dp: dp > 0 ? dp : null }
  if (potong >= tagihan || dp === tagihan - potong) return { potong, lunas: true, dp: null }
  return { potong, lunas: false, dp: dp > 0 ? dp : null }
}

/** Uang saat nota & sisa belum lunas untuk satu sisi (tanpa pelunasan) */
export function hasilBayar(tagihan: number, b: IsianBayar): { potong: number; tunai: number; sisa: number } {
  const { potong, dp } = nilaiBayar(tagihan, b)
  const tunai = potong === 0 && dp === 0 ? tagihan : dp
  return { potong, tunai, sisa: tagihan - potong - tunai }
}

/**
 * Pesan bila pembayaran satu sisi belum sah, atau null. DP tanpa saldo diperiksa cekDp (hitung.ts).
 * Aturan sama dengan simpan_nota: potongan ≤ saldo, potongan + DP ≤ total.
 */
export function cekBayar(pihak: PihakSaldo, tagihan: number, b: IsianBayar, saldo: number): string | null {
  const potong = b.potong ?? 0
  if (potong < 0 || (b.dp ?? 0) < 0) return 'Potongan saldo tidak boleh minus'
  if (potong === 0) return null
  if (potong > saldo) return pesanSaldoKurang(pihak)
  if (potong > tagihan) return 'Potongan saldo tidak boleh lebih dari total nota'
  if (!b.lunas && potong + (b.dp ?? 0) > tagihan) return 'Potongan saldo ditambah DP tidak boleh lebih dari total nota'
  return null
}
