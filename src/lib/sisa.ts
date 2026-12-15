/**
 * Sisa belum lunas (migration 0012, potongan saldo 0013, tanda belum lunas 0015). Tiap sisi nota
 * punya tagihan T, potongan saldo S, kolom dp D, dan tanda belum lunas B:
 *   uang saat nota = T bila B salah, S = 0 dan D = 0 (lunas), selain itu D
 *   sisa           = T − S − uang saat nota − pelunasan
 * - pembeli (nota jual & langsung) → uang yang akan MASUK (piutang)
 * - penjual (nota beli; langsung: total beli) → uang yang akan KELUAR (hutang)
 * Nota yang dibatalkan tidak punya sisa.
 * Aturannya sama dengan view `sisi_nota`/`sisa_nota` dan `simpan_pelunasan` di database.
 * Hutang/piutang tanpa nota (0015, lib/hutangPiutang.ts) ikut digabung di kelompokkanSisa.
 */
import { PIHAK_ARAH, type BarisHutangPiutang } from './hutangPiutang'
import { hariIniJakarta } from './tanggal'

export type PihakSisa = 'pembeli' | 'penjual'

/** Judul hutang & piutang per pihak (Beranda & halaman /sisa) */
export const JUDUL_PIHAK: Record<PihakSisa, string> = {
  pembeli: 'Piutang',
  penjual: 'Hutang',
}

/** Arti tiap pihak dalam kalimat pendek */
export const ARTI_PIHAK: Record<PihakSisa, string> = {
  pembeli: 'Belum dibayar ke Anda · uang akan masuk ke kas',
  penjual: 'Belum Anda bayar · uang akan keluar dari kas',
}

// ------------------------------------------------------------- pengingat umur

/** Nota yang belum lunas LEBIH dari sekian hari sejak tanggal nota ditandai merah. */
export const HARI_LAMA = 7

/** Hari kalender Jakarta sejak waktu nota: hari ini = 0, kemarin = 1. Tidak pernah minus. */
export function umurHari(waktu: string | Date, sekarang: Date = new Date()): number {
  const hari = (d: Date) => Date.parse(`${hariIniJakarta(d)}T00:00:00Z`) / 86_400_000
  return Math.max(0, Math.round(hari(sekarang) - hari(new Date(waktu))))
}

/** Sudah lebih dari HARI_LAMA hari sejak nota */
export function sudahLama(hari: number): boolean {
  return hari > HARI_LAMA
}

/** "hari ini" / "12 hari" */
export function teksUmur(hari: number): string {
  return hari <= 0 ? 'hari ini' : `${hari} hari`
}

export interface SisiSisa {
  pihak: PihakSisa
  /** Yang harus dibayar untuk pihak ini (total nota / total nota beli) */
  tagihan: number
  /** Dipotong dari saldo customer saat nota */
  potong: number
  /** Uang yang dibayar saat nota (DP) */
  tunai: number
  dilunasi: number
  sisa: number
}

export interface NotaUntukSisa {
  jenis: string
  status: string
  total: number
  total_beli: number
  dp: number
  dp_beli: number
  potong_saldo: number
  potong_saldo_beli: number
  /** 0015: dipilih "Belum lunas" saat nota (boleh tanpa uang). Kosong = data lama = false. */
  belum_lunas?: boolean
  belum_lunas_beli?: boolean
}

export interface PelunasanRingkas {
  pihak: string
  jumlah: number
}

/** "dari pembeli" / "ke penjual" */
export const ARAH_PIHAK: Record<PihakSisa, string> = { pembeli: 'dari pembeli', penjual: 'ke penjual' }

/** Uang yang dibayar saat nota untuk satu sisi (sama dengan `bayar_tunai` di database). */
export function bayarTunai(tagihan: number, potong: number, dp: number, belum = false): number {
  return !belum && potong === 0 && dp === 0 ? tagihan : dp
}

/**
 * Angka "DP" di nota cetak (keputusan owner: potongan saldo tampil sebagai DP).
 * Tanpa saldo = DP biasa. Dengan saldo = saldo + DP bila masih ada sisa; bila sisanya
 * dibayar lunas saat nota, DP = saldo saja (SISA di kertas = yang dibayar saat itu).
 */
export function dpCetak(tagihan: number, potong: number, dp: number): number {
  if (potong <= 0) return dp
  return potong + (tagihan - potong - dp > 0 ? dp : 0)
}

export interface DataSisi {
  pihak: PihakSisa
  tagihan: number
  potong: number
  dp: number
  belum: boolean
}

/** Data bayar per sisi nota: pembeli (jual & langsung) lalu penjual (beli & langsung). */
export function sisiNota(n: NotaUntukSisa): DataSisi[] {
  const hasil: DataSisi[] = []
  const belum = n.belum_lunas ?? false
  if (n.jenis === 'jual' || n.jenis === 'langsung') hasil.push({ pihak: 'pembeli', tagihan: n.total, potong: n.potong_saldo, dp: n.dp, belum })
  if (n.jenis === 'beli') hasil.push({ pihak: 'penjual', tagihan: n.total, potong: n.potong_saldo, dp: n.dp, belum })
  if (n.jenis === 'langsung')
    hasil.push({ pihak: 'penjual', tagihan: n.total_beli, potong: n.potong_saldo_beli, dp: n.dp_beli, belum: n.belum_lunas_beli ?? false })
  return hasil
}

/** Sisi nota yang tidak lunas saat nota dibuat (urut: pembeli dulu, lalu penjual). Nota lunas → []. */
export function sisiSisa(n: NotaUntukSisa, pelunasan: PelunasanRingkas[] = []): SisiSisa[] {
  if (n.status !== 'aktif') return []
  const hasil: SisiSisa[] = []
  for (const { pihak, tagihan, potong, dp, belum } of sisiNota(n)) {
    const tunai = bayarTunai(tagihan, potong, dp, belum)
    if (tagihan - potong - tunai <= 0) continue
    const dilunasi = pelunasan.filter((p) => p.pihak === pihak).reduce((s, p) => s + p.jumlah, 0)
    hasil.push({ pihak, tagihan, potong, tunai, dilunasi, sisa: tagihan - potong - tunai - dilunasi })
  }
  return hasil
}

/** Masih ada sisa yang belum dibayar di salah satu pihak */
export function belumLunas(n: NotaUntukSisa, pelunasan: PelunasanRingkas[] = []): boolean {
  return sisiSisa(n, pelunasan).some((s) => s.sisa > 0)
}

/** Pesan bila jumlah pelunasan belum sah (aturan sama dengan simpan_pelunasan), atau null. */
export function cekPelunasan(jumlah: number | null, sisa: number): string | null {
  if (sisa <= 0) return 'Nota ini sudah lunas'
  if (jumlah == null || jumlah <= 0) return 'Jumlah pelunasan harus lebih dari 0'
  if (jumlah > sisa) return 'Jumlah pelunasan tidak boleh lebih dari sisa'
  return null
}

/** Satu baris view `sisa_nota` */
export interface BarisSisa {
  nota_id: number
  nomor: string
  jenis: string
  tanggal: string
  pihak: PihakSisa
  customer_id: number | null
  customer_nama: string | null
  tagihan: number
  /** Dipotong dari saldo customer saat nota */
  potong_saldo: number
  /** Uang yang dibayar saat nota */
  dp: number
  dilunasi: number
  sisa: number
}

/** Satu hal yang belum lunas: sisi nota (view `sisa_nota`) atau catatan tanpa nota (0015). */
export type ItemSisa =
  | { jenis: 'nota'; kunci: string; tanggal: string; sisa: number; nota: BarisSisa }
  /** tanggal = awal hari Jakarta dari tanggal catatan ("YYYY-MM-DDT00:00:00+07:00") */
  | { jenis: 'catatan'; kunci: string; tanggal: string; sisa: number; catatan: BarisHutangPiutang }

export interface SisaCustomer {
  customerId: number | null
  nama: string
  total: number
  /** Nota & catatan, terlama dulu */
  item: ItemSisa[]
}

export interface RingkasanSisa {
  total: number
  jumlahNota: number
  /** Jumlah catatan hutang/piutang tanpa nota */
  jumlahCatatan: number
  /** Jumlah nota/catatan yang belum lunas lebih dari HARI_LAMA hari */
  lama: number
  customer: SisaCustomer[]
}

/**
 * Sisa satu pihak (pembeli = piutang, penjual = hutang) dikelompokkan per customer: sisa terbesar
 * di atas, nota & catatan di dalamnya dari yang terlama. Yang sudah lunas (sisa ≤ 0) dilewati.
 * Catatan tanpa nota: arah piutang → pembeli, hutang → penjual.
 */
export function kelompokkanSisa(
  baris: BarisSisa[],
  pihak: PihakSisa,
  sekarang: Date = new Date(),
  catatan: BarisHutangPiutang[] = [],
): RingkasanSisa {
  const peta = new Map<string, SisaCustomer>()
  let total = 0
  let jumlahNota = 0
  let jumlahCatatan = 0
  let lama = 0
  const tambah = (customerId: number | null, nama: string | null, item: ItemSisa) => {
    const kunci = customerId != null ? `id-${customerId}` : `nama-${nama ?? ''}`
    let c = peta.get(kunci)
    if (!c) {
      c = { customerId, nama: nama ?? '—', total: 0, item: [] }
      peta.set(kunci, c)
    }
    c.total += item.sisa
    c.item.push(item)
    total += item.sisa
    if (sudahLama(umurHari(item.tanggal, sekarang))) lama += 1
  }
  for (const b of baris) {
    if (b.pihak !== pihak || b.sisa <= 0) continue
    tambah(b.customer_id, b.customer_nama, { jenis: 'nota', kunci: `n-${b.nota_id}-${b.pihak}`, tanggal: b.tanggal, sisa: b.sisa, nota: b })
    jumlahNota += 1
  }
  for (const h of catatan) {
    if (PIHAK_ARAH[h.arah] !== pihak || h.sisa <= 0) continue
    // Tanggal catatan (tanpa jam) = awal hari Jakarta, supaya bisa diurutkan bersama waktu nota
    const tanggal = `${h.tanggal}T00:00:00+07:00`
    tambah(h.customer_id, h.customer_nama, { jenis: 'catatan', kunci: `h-${h.id}`, tanggal, sisa: h.sisa, catatan: h })
    jumlahCatatan += 1
  }
  const customer = [...peta.values()]
  for (const c of customer) c.item.sort((a, b) => Date.parse(a.tanggal) - Date.parse(b.tanggal) || a.kunci.localeCompare(b.kunci))
  customer.sort((a, b) => b.total - a.total || a.nama.localeCompare(b.nama, 'id'))
  return { total, jumlahNota, jumlahCatatan, lama, customer }
}

/** "2 nota", "1 catatan", "2 nota · 1 catatan" (catatan = hutang/piutang tanpa nota) */
export function teksJumlahSisa(r: Pick<RingkasanSisa, 'jumlahNota' | 'jumlahCatatan'>): string {
  const bagian = [r.jumlahNota ? `${r.jumlahNota} nota` : '', r.jumlahCatatan ? `${r.jumlahCatatan} catatan` : ''].filter(Boolean)
  return bagian.join(' · ') || '0 nota'
}
