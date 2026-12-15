/**
 * Nota yang belum sampai ke server (docs/RENCANA-TABLET.md 3.3–3.4):
 * - customer baru yang diketik saat sinyal putus (belum punya id, dikirim sebagai nama);
 * - ringkasan untuk Daftar nota;
 * - isi ulang form NotaBaru dari draft "Perlu dicek" (Ubah & kirim ulang).
 */
import type { ItemAntrean, TampilAntrean } from './antrean'
import { hitungNota, type JenisNota } from './hitung'
import { isianDariNilai, type IsianBayar } from './saldo'
import type { Database } from '../types/database'

type Customer = Database['public']['Tables']['customer']['Row']

/** Batas panjang nama customer (sama dengan cari_atau_buat_customer di 0014) */
export const MAKS_NAMA_CUSTOMER = 80

let urutSementara = 0

/**
 * Customer baru yang diketik saat sinyal putus. Belum punya id di server, jadi diberi id
 * negatif dan dikirim sebagai nama; server mencari nama yang sama (tanpa beda huruf besar/kecil)
 * atau membuatnya saat nota terkirim.
 */
export function customerSementara(nama: string): Customer {
  return {
    id: -++urutSementara,
    nama: nama.trim(),
    aktif: true,
    alamat: null,
    catatan: null,
    no_hp: null,
    dibuat_pada: new Date().toISOString(),
  }
}

export function sementara(c: Pick<Customer, 'id'> | null | undefined): boolean {
  return !!c && c.id < 0
}

/** Orang yang sama? Nama customer unik tanpa beda huruf besar/kecil (index customer_nama_unik). */
export function samaOrang(a: Pick<Customer, 'id' | 'nama'>, b: Pick<Customer, 'id' | 'nama'>): boolean {
  return a.id === b.id || a.nama.trim().toLowerCase() === b.nama.trim().toLowerCase()
}

/** Kolom simpan_nota untuk satu sisi: id customer, atau nama bila customer baru dari offline. */
export function kolomCustomer(c: Customer | null): { id: number | null; nama?: string } {
  if (!c) return { id: null }
  return sementara(c) ? { id: null, nama: c.nama } : { id: c.id }
}

// ------------------------------------------------------------- isi ulang form dari draft

export interface BarisDraft {
  barangId: number
  kotor: number
  potongan: number
  harga: number
  hargaBeli?: number
}

export interface AwalNota {
  /** client_id draft: dipakai lagi supaya kiriman ulang tidak membuat dua nota */
  clientId: string
  jenis: JenisNota
  penjual: Customer | null
  pembeli: Customer | null
  baris: BarisDraft[]
  pembayaran: 'tunai' | 'transfer'
  catatan: string
  bayar: IsianBayar
  bayarBeli: IsianBayar
}

const angka = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) ? x : Number(x) || 0)

/**
 * Isian NotaBaru dari draft nota di antrean. Customer dicari di daftar customer (bila sudah
 * dimuat); bila belum ada, dipakai nama yang tersimpan saat nota dibuat.
 */
export function awalDariDraft(item: ItemAntrean, daftarCustomer: Customer[] | undefined): AwalNota | null {
  const p = item.payload
  const jenis = p.jenis
  if (item.jenis !== 'nota' || (jenis !== 'beli' && jenis !== 'jual' && jenis !== 'langsung')) return null
  const langsung = jenis === 'langsung'

  const customer = (sisi: 'penjual' | 'pembeli'): Customer | null => {
    if ((sisi === 'penjual' && jenis === 'jual') || (sisi === 'pembeli' && jenis === 'beli')) return null
    const nama = p[`${sisi}_nama`]
    const id = p[`${sisi}_id`]
    if (typeof id === 'number') {
      const ada = daftarCustomer?.find((c) => c.id === id)
      if (ada) return ada
      return { ...customerSementara(item.tampil?.[sisi] ?? `Customer ${id}`), id }
    }
    return typeof nama === 'string' && nama.trim() ? customerSementara(nama) : null
  }

  const items = Array.isArray(p.items) ? (p.items as Record<string, unknown>[]) : []
  const baris: BarisDraft[] = items.map((r) => ({
    barangId: angka(r.barang_id),
    kotor: angka(r.kotor_kg),
    potongan: angka(r.potongan_kg),
    harga: angka(r.harga),
    ...(langsung ? { hargaBeli: angka(r.harga_beli) } : {}),
  }))
  const nota = hitungNota(
    jenis,
    baris.map((b) => ({ ...b, nama: '' })),
  )

  return {
    clientId: item.client_id,
    jenis,
    penjual: customer('penjual'),
    pembeli: customer('pembeli'),
    baris,
    pembayaran: p.pembayaran === 'transfer' ? 'transfer' : 'tunai',
    catatan: typeof p.catatan === 'string' ? p.catatan : '',
    bayar: isianDariNilai(nota.total, angka(p.potong_saldo), angka(p.dp), p.belum_lunas === true),
    bayarBeli: langsung
      ? isianDariNilai(nota.totalBeli, angka(p.potong_saldo_beli), angka(p.dp_beli), p.belum_lunas_beli === true)
      : isianDariNilai(0, 0, 0),
  }
}

/** Ringkasan nota untuk Daftar nota selama belum terkirim. */
export function tampilNota(
  penjual: Pick<Customer, 'nama'> | null,
  pembeli: Pick<Customer, 'nama'> | null,
  logam: string[],
  berat: number,
  total: number,
): TampilAntrean {
  return {
    penjual: penjual?.nama ?? null,
    pembeli: pembeli?.nama ?? null,
    logam: [...new Set(logam)].join(', '),
    berat,
    total,
  }
}

/** Nama customer yang ditampilkan: "Penjual → Pembeli" untuk transaksi langsung. */
export function namaCustomerDraft(t: TampilAntrean | undefined): string {
  if (!t) return ''
  return [t.penjual, t.pembeli].filter(Boolean).join(' → ')
}
