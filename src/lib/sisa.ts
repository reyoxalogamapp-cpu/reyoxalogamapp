/**
 * Sisa belum lunas (migration 0012). Nota yang memakai DP menyisakan tagihan:
 * - pembeli (nota jual & langsung): total − DP − pelunasan dari pembeli → uang yang akan MASUK
 * - penjual (nota beli: total − DP; langsung: total beli − DP ke penjual) → uang yang akan KELUAR
 * DP kosong (0) = lunas saat nota. Nota yang dibatalkan tidak punya sisa.
 * Aturannya sama dengan view `sisa_nota` dan `simpan_pelunasan` di database.
 */

export type PihakSisa = 'pembeli' | 'penjual'

export interface SisiSisa {
  pihak: PihakSisa
  /** Yang harus dibayar untuk pihak ini (total nota / total nota beli) */
  tagihan: number
  dp: number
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
}

export interface PelunasanRingkas {
  pihak: string
  jumlah: number
}

/** "dari pembeli" / "ke penjual" */
export const ARAH_PIHAK: Record<PihakSisa, string> = { pembeli: 'dari pembeli', penjual: 'ke penjual' }

/** Sisi nota yang memakai DP (urut: pembeli dulu, lalu penjual). Nota tanpa DP → []. */
export function sisiSisa(n: NotaUntukSisa, pelunasan: PelunasanRingkas[] = []): SisiSisa[] {
  if (n.status !== 'aktif') return []
  const hasil: SisiSisa[] = []
  const tambah = (pihak: PihakSisa, tagihan: number, dp: number) => {
    if (dp <= 0) return
    const dilunasi = pelunasan.filter((p) => p.pihak === pihak).reduce((s, p) => s + p.jumlah, 0)
    hasil.push({ pihak, tagihan, dp, dilunasi, sisa: tagihan - dp - dilunasi })
  }
  if (n.jenis === 'jual' || n.jenis === 'langsung') tambah('pembeli', n.total, n.dp)
  if (n.jenis === 'beli') tambah('penjual', n.total, n.dp)
  if (n.jenis === 'langsung') tambah('penjual', n.total_beli, n.dp_beli)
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
  dp: number
  dilunasi: number
  sisa: number
}

export interface SisaCustomer {
  customerId: number | null
  nama: string
  total: number
  nota: BarisSisa[]
}

export interface RingkasanSisa {
  total: number
  jumlahNota: number
  customer: SisaCustomer[]
}

/**
 * Sisa satu pihak dikelompokkan per customer: sisa terbesar di atas,
 * nota di dalamnya dari yang terlama. Baris yang sudah lunas (sisa ≤ 0) dilewati.
 */
export function kelompokkanSisa(baris: BarisSisa[], pihak: PihakSisa): RingkasanSisa {
  const peta = new Map<string, SisaCustomer>()
  let total = 0
  let jumlahNota = 0
  for (const b of baris) {
    if (b.pihak !== pihak || b.sisa <= 0) continue
    const kunci = String(b.customer_id ?? b.customer_nama ?? '')
    let c = peta.get(kunci)
    if (!c) {
      c = { customerId: b.customer_id, nama: b.customer_nama ?? '—', total: 0, nota: [] }
      peta.set(kunci, c)
    }
    c.total += b.sisa
    c.nota.push(b)
    total += b.sisa
    jumlahNota += 1
  }
  const customer = [...peta.values()]
  for (const c of customer) c.nota.sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.nota_id - b.nota_id)
  customer.sort((a, b) => b.total - a.total || a.nama.localeCompare(b.nama, 'id'))
  return { total, jumlahNota, customer }
}
