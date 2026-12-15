import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { JenisNota } from '../../lib/hitung'
import { PILIH_NOTA_RINGKAS, teksCariAman, type NotaRingkas } from '../../lib/notaRingkas'
import type { TampilAntrean } from '../../lib/antrean'
import { KUNCI_SEGAR, segarkanSetelahKirim, simpanLewatAntrean } from '../../lib/kirimAntrean'
import { supabase } from '../../lib/supabase'
import { tujuhHari } from '../../lib/grafik'
import { geserHari, hariIniJakarta } from '../../lib/tanggal'
import type { Json } from '../../types/database'

export interface IsiSimpanNota {
  jenis: JenisNota
  penjual_id: number | null
  pembeli_id: number | null
  pembayaran: 'tunai' | 'transfer'
  catatan: string | null
  /**
   * Uang yang dibayar saat nota, Rupiah bulat. Tanpa tanda belum lunas: 0 = lunas, > 0 = DP (sisanya belum lunas).
   * Dengan belum_lunas (0015): uang yang dibayar sekarang, boleh 0.
   */
  dp: number
  /** Khusus langsung: DP ke penjual */
  dp_beli?: number
  /** 0015: dipilih "Belum lunas" (sisi utama; langsung: sisi pembeli) */
  belum_lunas?: boolean
  /** 0015: langsung, sisi penjual dipilih "Belum lunas" */
  belum_lunas_beli?: boolean
  /** Dipotong dari saldo customer (0013): jual/beli/langsung sisi pembeli; langsung sisi penjual */
  potong_saldo?: number
  potong_saldo_beli?: number
  /** 0014: UUID dibuat di perangkat sekali per penekanan Simpan; kiriman ulang mengembalikan nota yang sama. */
  client_id?: string
  /** 0014: waktu nota dibuat di perangkat (ISO). Dipakai server bila nota tertahan kurang dari 48 jam. */
  tanggal?: string
  /** 0014: customer baru yang diketik saat sinyal putus (tanpa id); server mencari atau membuatnya dari nama. */
  penjual_nama?: string
  pembeli_nama?: string
  items: { barang_id: number; kotor_kg: number; potongan_kg: number; harga: number; harga_beli?: number }[]
}

/** Hasil RPC simpan_nota. sudah_ada: nota dengan client_id itu sudah tersimpan sebelumnya (0014). */
export interface HasilSimpanNota {
  antre?: false
  id: number
  nomor: string
  sudah_ada?: boolean
}
/** Sinyal putus: nota tersimpan di antrean perangkat dan dikirim otomatis (lib/kirimAntrean.ts). */
export interface NotaDiAntre {
  antre: true
  client_id: string
}

/** Isi useSimpanNota: isi RPC + client_id, ringkasan untuk Daftar nota, dan mode kirim ulang. */
export interface SimpanNotaVar extends IsiSimpanNota {
  client_id: string
  /** Ringkasan untuk bagian "Belum terkirim" selama nota tertahan (tidak dikirim ke server) */
  tampil?: TampilAntrean
  /** Draft "Perlu dicek" yang dikirim ulang: bila ditolak lagi, tetap tersimpan sebagai draft */
  kirimUlang?: boolean
}

/**
 * Simpan nota lewat RPC `simpan_nota` (AGENTS.md: stok, HPP, nomor, dan total hanya
 * dihitung database), melalui antrean perangkat (RENCANA-TABLET 3.3):
 * - online → { id, nomor } seperti biasa;
 * - galat jaringan → { antre: true, client_id }, dikirim otomatis saat sinyal kembali;
 * - ditolak database → galat dilempar seperti biasa.
 * client_id dibuat sekali per penekanan Simpan (NotaBaru), jadi kiriman ulang tidak dobel.
 */
export function useSimpanNota() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ client_id, tampil, kirimUlang, ...isi }: SimpanNotaVar): Promise<HasilSimpanNota | NotaDiAntre> => {
      const r = await simpanLewatAntrean(
        { client_id, jenis: 'nota', payload: isi as unknown as Record<string, unknown>, tampil },
        undefined,
        undefined,
        { setelahTerkirim: segarkanSetelahKirim, pertahankanBilaDitolak: kirimUlang },
      )
      return r.antre ? r : (r.data as HasilSimpanNota)
    },
    // Masuk antrean = server belum berubah; disegarkan oleh pengirim saat terkirim.
    onSettled: (r) => (r?.antre ? undefined : Promise.all(KUNCI_SEGAR.nota.map((k) => qc.invalidateQueries({ queryKey: [k] })))),
  })
}

/** Satu nota beserta nama penjual/pembeli, barisnya, dan riwayat pelunasan sisa DP. */
export function useNota(id: number) {
  return useQuery({
    queryKey: ['nota', id],
    enabled: Number.isFinite(id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('nota')
        .select(
          '*, penjual:customer!nota_penjual_id_fkey(nama, no_hp, alamat), pembeli:customer!nota_pembeli_id_fkey(nama, no_hp, alamat), nota_item(*, barang(nama)), pelunasan(*)',
        )
        .eq('id', id)
        .order('urut', { referencedTable: 'nota_item' })
        .order('tanggal', { referencedTable: 'pelunasan' })
        .order('id', { referencedTable: 'pelunasan' })
        .maybeSingle()
      if (error) throw error
      return data
    },
  })
}

/** Data yang dihitung ulang setelah nota dibatalkan/diubah */
const KUNCI_SETELAH_UBAH = ['nota', 'barang', 'ringkasan', 'buku', 'sisa', 'saldo'] as const

/** Batalkan nota (owner) lewat RPC `batal_nota`: stok dikembalikan, nota tidak dihapus. */
export function useBatalNota() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, alasan }: { id: number; alasan: string }) => {
      const { error } = await supabase.rpc('batal_nota', { p_id: id, p_alasan: alasan })
      if (error) throw error
    },
    onSettled: () => Promise.all(KUNCI_SETELAH_UBAH.map((k) => qc.invalidateQueries({ queryKey: [k] }))),
  })
}

/**
 * Boleh diubah? (0016 `cek_ubah_nota`): null = boleh, selain itu alasannya
 * (sudah batal, bukan bulan ini, sudah ada pelunasan, stok logamnya sudah berubah lagi).
 */
export function useCekUbahNota(id: number, aktif: boolean) {
  return useQuery({
    queryKey: ['nota', id, 'cek-ubah'],
    enabled: aktif && Number.isFinite(id),
    queryFn: async (): Promise<string | null> => {
      const { data, error } = await supabase.rpc('cek_ubah_nota', { p_id: id })
      if (error) throw error
      return data ?? null
    },
  })
}

/** Isi ubah_nota: sama dengan simpan_nota (tanpa jenis/client_id/tanggal) + nota & versi yang dilihat. */
export interface IsiUbahNota extends Omit<IsiSimpanNota, 'jenis' | 'client_id' | 'tanggal'> {
  nota_id: number
  /** nota.jumlah_ubah saat form dibuka; ditolak bila nota sudah diubah di perangkat lain */
  jumlah_ubah: number
}

/**
 * Ubah nota (owner & admin) lewat RPC `ubah_nota`: nomor tetap, stok/HPP/total dihitung ulang di
 * database, isi lama disimpan. Butuh sinyal (tidak lewat antrean perangkat).
 */
export function useUbahNota() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (isi: IsiUbahNota) => {
      const { data, error } = await supabase.rpc('ubah_nota', { p: isi as unknown as Json })
      if (error) throw error
      return data as unknown as { id: number; nomor: string; jumlah_ubah: number }
    },
    onSettled: () => Promise.all(KUNCI_SETELAH_UBAH.map((k) => qc.invalidateQueries({ queryKey: [k] }))),
  })
}

/** Isi nota sebelum diubah (tabel nota_ubah, hanya owner yang bisa membaca), terbaru di atas. */
export interface IsiLamaNota {
  penjual: string | null
  pembeli: string | null
  pembayaran: string
  catatan: string | null
  total: number
  total_beli: number
  total_berat: number
  untung: number
  dp: number
  dp_beli: number
  potong_saldo: number
  potong_saldo_beli: number
  belum_lunas: boolean
  belum_lunas_beli: boolean
  items: { barang: string; kotor_kg: number; potongan_kg: number; bersih_kg: number; harga: number; harga_beli: number | null; jumlah: number; jumlah_beli: number }[]
}

export function useRiwayatUbah(id: number, aktif: boolean) {
  return useQuery({
    queryKey: ['nota', id, 'riwayat-ubah'],
    enabled: aktif && Number.isFinite(id),
    queryFn: async () => {
      const { data, error } = await supabase.from('nota_ubah').select('*').eq('nota_id', id).order('ke', { ascending: false })
      if (error) throw error
      return data.map((r) => ({ ...r, sebelum: r.sebelum as unknown as IsiLamaNota }))
    },
  })
}

export const PER_HALAMAN = 50

export interface FilterNota {
  jenis: JenisNota | null
  /** "YYYY-MM-DD" (tanggal Jakarta), termasuk */
  dari: string | null
  /** "YYYY-MM-DD" (tanggal Jakarta), termasuk */
  sampai: string | null
  cari: string
}

/** Awal hari di Jakarta sebagai timestamptz: "2026-11-30" → "2026-11-30T00:00:00+07:00" */
function awalHari(tanggal: string): string {
  return `${tanggal}T00:00:00+07:00`
}
function besoknya(tanggal: string): string {
  const d = new Date(`${tanggal}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

/** Satu halaman Daftar nota, plus tanggal nota tepat sebelum & sesudahnya (hari yang terpotong halaman). */
export interface HalamanNota {
  baris: NotaRingkas[]
  /** Jumlah semua nota yang cocok dengan saringan */
  jumlah: number
  /** Waktu nota terakhir di halaman sebelumnya / nota pertama di halaman berikutnya, bila ada */
  sebelum: string | null
  sesudah: string | null
}

/**
 * Daftar nota (SPEC 7 `/nota`): terbaru di atas, PER_HALAMAN per halaman (halaman mulai 1).
 * Halaman lama tetap tampil selama halaman baru dimuat (tidak berkedip).
 */
export function useDaftarNota(f: FilterNota, halaman: number) {
  return useQuery({
    queryKey: ['nota', 'daftar', f, halaman],
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<HalamanNota> => {
      const cari = teksCariAman(f.cari)
      let idCustomer: number[] = []
      if (cari) {
        const c = await supabase.from('customer').select('id').ilike('nama', `%${cari}%`).limit(200)
        if (c.error) throw c.error
        idCustomer = c.data.map((x) => x.id)
      }

      const buat = () => {
        let q = supabase.from('nota').select(PILIH_NOTA_RINGKAS, { count: 'exact' })
        if (f.jenis) q = q.eq('jenis', f.jenis)
        if (f.dari) q = q.gte('tanggal', awalHari(f.dari))
        if (f.sampai) q = q.lt('tanggal', awalHari(besoknya(f.sampai)))
        if (cari) {
          const syarat = [`nomor.ilike.*${cari}*`]
          if (idCustomer.length) syarat.push(`penjual_id.in.(${idCustomer})`, `pembeli_id.in.(${idCustomer})`)
          q = q.or(syarat.join(','))
        }
        return q.order('tanggal', { ascending: false }).order('id', { ascending: false })
      }

      // Satu baris sebelum & sesudah halaman ikut diambil untuk tahu hari yang terpotong.
      const dari = (halaman - 1) * PER_HALAMAN
      const { data, error, count } = await buat().range(Math.max(dari - 1, 0), dari + PER_HALAMAN)
      if (error) {
        // Halaman melewati akhir daftar (mis. alamat lama): kembalikan jumlahnya saja.
        if (error.code === 'PGRST103') {
          const j = await buat().range(0, 0)
          if (j.error) throw j.error
          return { baris: [], jumlah: j.count ?? 0, sebelum: null, sesudah: null }
        }
        throw error
      }
      const geser = dari > 0 ? 1 : 0
      const isi = data.slice(geser, geser + PER_HALAMAN) as NotaRingkas[]
      return {
        baris: isi,
        jumlah: count ?? 0,
        sebelum: geser && data.length ? data[0].tanggal : null,
        sesudah: data[geser + PER_HALAMAN]?.tanggal ?? null,
      }
    },
  })
}

/**
 * Beli & jual 7 hari terakhir (Beranda): Rp dan kg per hari dari nota beli/jual aktif,
 * lama → baru; elemen terakhir = hari ini (jam Jakarta).
 */
export function useNota7Hari() {
  const hariIni = hariIniJakarta()
  return useQuery({
    queryKey: ['nota', '7-hari', hariIni],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('nota')
        .select('jenis, total, total_berat, tanggal')
        .eq('status', 'aktif')
        .in('jenis', ['beli', 'jual'])
        .gte('tanggal', awalHari(geserHari(hariIni, -6)))
        .lt('tanggal', awalHari(geserHari(hariIni, 1)))
      if (error) throw error
      return tujuhHari(data)
    },
  })
}

/** Nota terakhir (Beranda): 5 terbaru, termasuk yang dibatalkan. */
export function useNotaTerakhir(jumlah = 5) {
  return useQuery({
    queryKey: ['nota', 'terakhir', jumlah],
    queryFn: async (): Promise<NotaRingkas[]> => {
      const { data, error } = await supabase
        .from('nota')
        .select(PILIH_NOTA_RINGKAS)
        .order('tanggal', { ascending: false })
        .order('id', { ascending: false })
        .limit(jumlah)
      if (error) throw error
      return data as NotaRingkas[]
    },
  })
}
