/**
 * Ubah nota (0016) & konfirmasi pengurangan stok:
 * - stok sebelum nota (isi nota dikembalikan, seperti ubah_nota di database) untuk pratinjau form;
 * - isian form dari nota tersimpan;
 * - perubahan stok per logam untuk dialog "Yakin mengurangi stok?" (nota jual, ubah, batal, audit);
 * - uang & saldo yang dikembalikan saat nota dibatalkan.
 */
import { customerSementara, type AwalNota } from './draftNota'
import { batalBeli, batalJual, beratBersih, persepuluh, type JenisNota, type Stok } from './hitung'
import { isianDariNilai } from './saldo'
import { bayarTunai, sisiNota, type NotaUntukSisa, type PihakSisa } from './sisa'
import type { Database } from '../types/database'

type Customer = Database['public']['Tables']['customer']['Row']

/** Baris nota tersimpan (kolom nota_item) yang dibutuhkan untuk mengubah/membatalkan */
export interface ItemTersimpan {
  barang_id: number
  kotor_kg: number
  potongan_kg: number
  /** Kolom terhitung; kosong di data lama → kotor − potongan */
  bersih_kg?: number | null
  harga: number
  harga_beli: number | null
  jumlah: number
  hpp_keluar: number
}

export interface NotaUntukUbah extends NotaUntukSisa {
  id: number
  nomor: string
  jenis: string
  jumlah_ubah?: number
  penjual_id: number | null
  pembeli_id: number | null
  penjual: { nama: string; no_hp?: string | null; alamat?: string | null } | null
  pembeli: { nama: string; no_hp?: string | null; alamat?: string | null } | null
  pembayaran: string
  catatan: string | null
  nota_item: ItemTersimpan[]
}

const bersihDari = (i: Pick<ItemTersimpan, 'bersih_kg' | 'kotor_kg' | 'potongan_kg'>): number =>
  i.bersih_kg ?? beratBersih(i.kotor_kg, i.potongan_kg)

/**
 * Stok sebelum nota ini: isi nota dikembalikan (sama dengan langkah pertama ubah_nota).
 * Transaksi langsung tidak lewat stok.
 */
export function stokTanpaNota(jenis: string, items: ItemTersimpan[], stok: Map<number, Stok>): Map<number, Stok> {
  const hasil = new Map(stok)
  if (jenis !== 'beli' && jenis !== 'jual') return hasil
  for (const i of items) {
    const s = hasil.get(i.barang_id) ?? { kg: 0, nilai: 0 }
    hasil.set(i.barang_id, jenis === 'beli' ? batalBeli(s, bersihDari(i), i.jumlah) : batalJual(s, bersihDari(i), i.hpp_keluar))
  }
  return hasil
}

/** Isian form nota dari nota tersimpan. Customer dicari di daftar customer, selain itu dari nama di nota. */
export function awalDariNota(n: NotaUntukUbah, daftarCustomer: Customer[] | undefined): AwalNota {
  const langsung = n.jenis === 'langsung'
  const customer = (id: number | null, data: NotaUntukUbah['penjual']): Customer | null => {
    if (id == null) return null
    const ada = daftarCustomer?.find((c) => c.id === id)
    if (ada) return ada
    return { ...customerSementara(data?.nama ?? `Customer ${id}`), id, no_hp: data?.no_hp ?? null, alamat: data?.alamat ?? null }
  }
  return {
    clientId: '',
    jenis: n.jenis as JenisNota,
    penjual: n.jenis === 'jual' ? null : customer(n.penjual_id, n.penjual),
    pembeli: n.jenis === 'beli' ? null : customer(n.pembeli_id, n.pembeli),
    baris: n.nota_item.map((i) => ({
      barangId: i.barang_id,
      kotor: i.kotor_kg,
      potongan: i.potongan_kg,
      harga: i.harga,
      ...(langsung ? { hargaBeli: i.harga_beli ?? 0 } : {}),
    })),
    pembayaran: n.pembayaran === 'transfer' ? 'transfer' : 'tunai',
    catatan: n.catatan ?? '',
    bayar: isianDariNilai(n.total, n.potong_saldo, n.dp, n.belum_lunas ?? false),
    bayarBeli: langsung ? isianDariNilai(n.total_beli, n.potong_saldo_beli, n.dp_beli, n.belum_lunas_beli ?? false) : isianDariNilai(0, 0, 0),
  }
}

// ---------------------------------------------------------------- perubahan stok

export interface BarisStok {
  barangId: number
  /** Berat bersih (kg) */
  bersih: number
}

/** Perubahan stok satu logam: sebelum & sesudah (kg), selisih bertanda (− = berkurang). */
export interface UbahStok {
  barangId: number
  nama: string
  warna: string | null
  sebelum: number
  sesudah: number
  selisih: number
}

/** Pengaruh nota ke stok per logam dalam persepuluh kg: beli +, jual −, langsung tidak ada. */
function efek(jenis: string, baris: BarisStok[]): Map<number, bigint> {
  const m = new Map<number, bigint>()
  if (jenis !== 'beli' && jenis !== 'jual') return m
  for (const b of baris) {
    const kg = persepuluh(b.bersih)
    m.set(b.barangId, (m.get(b.barangId) ?? 0n) + (jenis === 'beli' ? kg : -kg))
  }
  return m
}

/**
 * Perubahan stok gudang bila isi `lama` diganti `baru`, dibanding stok sekarang.
 * Nota baru: lama = []. Batal: baru = []. Hanya logam yang berubah, urut sesuai kemunculan.
 */
export function perubahanStok(
  jenis: string,
  lama: BarisStok[],
  baru: BarisStok[],
  barang: { id: number; nama: string; warna?: string | null; stok_kg: number }[],
): UbahStok[] {
  const a = efek(jenis, lama)
  const b = efek(jenis, baru)
  const urut = [...new Set([...baru, ...lama].map((x) => x.barangId))]
  const hasil: UbahStok[] = []
  for (const id of urut) {
    const selisih = (b.get(id) ?? 0n) - (a.get(id) ?? 0n)
    if (selisih === 0n) continue
    const brg = barang.find((x) => x.id === id)
    const sebelum = persepuluh(brg?.stok_kg ?? 0)
    hasil.push({
      barangId: id,
      nama: brg?.nama ?? 'Logam',
      warna: brg?.warna ?? null,
      sebelum: Number(sebelum) / 10,
      sesudah: Number(sebelum + selisih) / 10,
      selisih: Number(selisih) / 10,
    })
  }
  return hasil
}

export const adaPengurangan = (u: UbahStok[]): boolean => u.some((x) => x.selisih < 0)

/** Baris tersimpan → berat bersih per logam (untuk perubahanStok) */
export const barisDariItem = (items: ItemTersimpan[]): BarisStok[] =>
  items.map((i) => ({ barangId: i.barang_id, bersih: bersihDari(i) }))

// ---------------------------------------------------------------- batal: uang & saldo kembali

export interface KembaliBatal {
  pihak: PihakSisa
  /** Uang tunai/transfer yang sudah dibayar (saat nota + pelunasan) */
  uang: number
  /** Potongan saldo + pelunasan dari saldo: kembali ke saldo customer */
  saldo: number
}

/**
 * Yang dikembalikan saat nota dibatalkan, per pihak: uang yang sudah dibayar (pembeli: uang keluar
 * dari kas ke pembeli; penjual: uang masuk lagi ke kas) dan saldo customer yang dipakai.
 */
export function kembaliBatal(
  n: NotaUntukSisa,
  pelunasan: { pihak: string; jumlah: number; dari_saldo?: boolean }[] = [],
): KembaliBatal[] {
  return sisiNota(n)
    .map(({ pihak, tagihan, potong, dp, belum }) => {
      const pl = pelunasan.filter((p) => p.pihak === pihak)
      return {
        pihak,
        uang: bayarTunai(tagihan, potong, dp, belum) + pl.filter((p) => !p.dari_saldo).reduce((s, p) => s + p.jumlah, 0),
        saldo: potong + pl.filter((p) => p.dari_saldo).reduce((s, p) => s + p.jumlah, 0),
      }
    })
    .filter((k) => k.uang > 0 || k.saldo > 0)
}
