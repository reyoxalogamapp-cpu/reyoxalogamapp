import type { JenisNota } from './hitung'

/** Baris nota ringkas untuk daftar (Daftar nota, Nota terakhir di Beranda). */
export interface NotaRingkas {
  id: number
  nomor: string
  jenis: string
  tanggal: string
  total: number
  total_beli: number
  untung: number
  total_berat: number
  status: string
  /** DP (uang muka); sisanya belum lunas sampai dilunasi (lib/sisa.ts) */
  dp: number
  dp_beli: number
  /** Dipotong dari saldo customer (0013) */
  potong_saldo: number
  potong_saldo_beli: number
  /** 0015: dipilih "Belum lunas" saat nota (kosong di data cache lama) */
  belum_lunas?: boolean
  belum_lunas_beli?: boolean
  pelunasan: { pihak: string; jumlah: number }[]
  penjual: { nama: string } | null
  pembeli: { nama: string } | null
  nota_item: { barang: { nama: string } | null }[]
}

export const NAMA_JENIS: Record<JenisNota, string> = { beli: 'Beli', jual: 'Jual', langsung: 'Langsung' }

/** Kolom select PostgREST untuk NotaRingkas */
export const PILIH_NOTA_RINGKAS =
  'id, nomor, jenis, tanggal, total, total_beli, untung, total_berat, status, dp, dp_beli, potong_saldo, potong_saldo_beli, belum_lunas, belum_lunas_beli, pelunasan(pihak, jumlah), penjual:customer!nota_penjual_id_fkey(nama), pembeli:customer!nota_pembeli_id_fkey(nama), nota_item(barang(nama))'

/** Beli → penjual, jual → pembeli, langsung → "Penjual → Pembeli". */
export function namaCustomer(n: Pick<NotaRingkas, 'jenis' | 'penjual' | 'pembeli'>): string {
  if (n.jenis === 'langsung') return `${n.penjual?.nama ?? '—'} → ${n.pembeli?.nama ?? '—'}`
  return (n.jenis === 'beli' ? n.penjual?.nama : n.pembeli?.nama) ?? '—'
}

/** Nama logam unik dalam nota: "Tembaga, Aluminium" */
export function namaLogam(n: Pick<NotaRingkas, 'nota_item'>): string {
  return [...new Set(n.nota_item.map((i) => i.barang?.nama).filter(Boolean))].join(', ')
}
