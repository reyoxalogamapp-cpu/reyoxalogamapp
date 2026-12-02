import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { JenisNota } from '../../lib/hitung'
import { PILIH_NOTA_RINGKAS, type NotaRingkas } from '../../lib/notaRingkas'
import { supabase } from '../../lib/supabase'
import { hariIniJakarta } from '../../lib/tanggal'
import type { Json } from '../../types/database'

export interface IsiSimpanNota {
  jenis: JenisNota
  penjual_id: number | null
  pembeli_id: number | null
  pembayaran: 'tunai' | 'transfer'
  catatan: string | null
  /** DP (uang muka), Rupiah bulat; 0 = tanpa DP. Hanya keterangan di nota. */
  dp: number
  /** Khusus langsung: DP ke penjual */
  dp_beli?: number
  items: { barang_id: number; kotor_kg: number; potongan_kg: number; harga: number; harga_beli?: number }[]
}

/**
 * Simpan nota lewat RPC `simpan_nota` (AGENTS.md: stok, HPP, nomor, dan total hanya
 * dihitung database). Mengembalikan { id, nomor }.
 */
export function useSimpanNota() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (isi: IsiSimpanNota): Promise<{ id: number; nomor: string }> => {
      const { data, error } = await supabase.rpc('simpan_nota', { p: isi as unknown as Json })
      if (error) throw error
      return data as unknown as { id: number; nomor: string }
    },
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ['barang'] }),
        qc.invalidateQueries({ queryKey: ['ada-transaksi'] }),
        qc.invalidateQueries({ queryKey: ['customer-terakhir'] }),
        qc.invalidateQueries({ queryKey: ['nota'] }),
        qc.invalidateQueries({ queryKey: ['ringkasan'] }),
        qc.invalidateQueries({ queryKey: ['buku'] }),
      ]),
  })
}

/** Satu nota beserta nama penjual/pembeli dan barisnya. */
export function useNota(id: number) {
  return useQuery({
    queryKey: ['nota', id],
    enabled: Number.isFinite(id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('nota')
        .select(
          '*, penjual:customer!nota_penjual_id_fkey(nama, no_hp, alamat), pembeli:customer!nota_pembeli_id_fkey(nama, no_hp, alamat), nota_item(*, barang(nama))',
        )
        .eq('id', id)
        .order('urut', { referencedTable: 'nota_item' })
        .maybeSingle()
      if (error) throw error
      return data
    },
  })
}

/** Batalkan nota (owner) lewat RPC `batal_nota`: stok dikembalikan, nota tidak dihapus. */
export function useBatalNota() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, alasan }: { id: number; alasan: string }) => {
      const { error } = await supabase.rpc('batal_nota', { p_id: id, p_alasan: alasan })
      if (error) throw error
    },
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ['nota'] }),
        qc.invalidateQueries({ queryKey: ['barang'] }),
        qc.invalidateQueries({ queryKey: ['ringkasan'] }),
        qc.invalidateQueries({ queryKey: ['buku'] }),
      ]),
  })
}

export const PER_HALAMAN = 30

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

/** Daftar nota (SPEC 7 `/nota`): terbaru di atas, 30 per halaman. */
export function useDaftarNota(f: FilterNota) {
  return useInfiniteQuery({
    queryKey: ['nota', 'daftar', f],
    initialPageParam: 0,
    getNextPageParam: (akhir: { baris: unknown[]; jumlah: number; halaman: number }) =>
      (akhir.halaman + 1) * PER_HALAMAN < akhir.jumlah ? akhir.halaman + 1 : undefined,
    queryFn: async ({ pageParam }) => {
      // Teks cari dipakai di sintaks filter PostgREST: buang karakter khusus.
      const cari = f.cari.replace(/[,()*%\\:"]/g, ' ').trim()
      let idCustomer: number[] = []
      if (cari) {
        const c = await supabase.from('customer').select('id').ilike('nama', `%${cari}%`).limit(200)
        if (c.error) throw c.error
        idCustomer = c.data.map((x) => x.id)
      }

      let q = supabase
        .from('nota')
        .select(PILIH_NOTA_RINGKAS, { count: 'exact' })
      if (f.jenis) q = q.eq('jenis', f.jenis)
      if (f.dari) q = q.gte('tanggal', awalHari(f.dari))
      if (f.sampai) q = q.lt('tanggal', awalHari(besoknya(f.sampai)))
      if (cari) {
        const syarat = [`nomor.ilike.*${cari}*`]
        if (idCustomer.length) syarat.push(`penjual_id.in.(${idCustomer})`, `pembeli_id.in.(${idCustomer})`)
        q = q.or(syarat.join(','))
      }
      const dari = pageParam * PER_HALAMAN
      const { data, error, count } = await q
        .order('tanggal', { ascending: false })
        .order('id', { ascending: false })
        .range(dari, dari + PER_HALAMAN - 1)
      if (error) throw error
      return { baris: data, jumlah: count ?? 0, halaman: pageParam }
    },
  })
}

/** Beli & jual hari ini (Beranda): jumlah Rp dan kg dari nota aktif sejak 00.00 WIB. */
export function useNotaHariIni() {
  const hariIni = hariIniJakarta()
  return useQuery({
    queryKey: ['nota', 'hari-ini', hariIni],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('nota')
        .select('jenis, total, total_berat')
        .eq('status', 'aktif')
        .in('jenis', ['beli', 'jual'])
        .gte('tanggal', awalHari(hariIni))
        .lt('tanggal', awalHari(besoknya(hariIni)))
      if (error) throw error
      const jumlah = (j: string) =>
        data
          .filter((n) => n.jenis === j)
          .reduce((s, n) => ({ rp: s.rp + n.total, kg10: s.kg10 + Math.round(n.total_berat * 10) }), { rp: 0, kg10: 0 })
      const beli = jumlah('beli')
      const jual = jumlah('jual')
      return { beli: { rp: beli.rp, kg: beli.kg10 / 10 }, jual: { rp: jual.rp, kg: jual.kg10 / 10 } }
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
