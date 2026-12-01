import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { persepuluh } from '../../lib/hitung'
import { supabase } from '../../lib/supabase'
import { rentangBulan } from '../../lib/tanggal'
import type { Json } from '../../types/database'

/** Stok sistem berubah antara halaman dibuka dan tombol Simpan diketuk. */
export class GalatStokBerubah extends Error {
  constructor() {
    super('Stok sistem baru saja berubah (ada nota baru). Angka Sistem sudah diperbarui, periksa lagi selisihnya lalu simpan.')
  }
}

export interface IsiAudit {
  items: { barang_id: number; fisik_kg: number }[]
  /** Stok sistem yang terlihat di layar saat menimbang (barang_id → kg) */
  sistem: Map<number, number>
}

/**
 * Simpan audit lewat RPC `simpan_audit` (AGENTS.md: stok hanya diubah fungsi database).
 * simpan_audit memakai stok saat disimpan; kalau stok sudah berubah sejak dilihat
 * (mis. nota baru dari HP lain), simpan dibatalkan supaya selisih yang dicatat sama
 * dengan yang dilihat.
 */
export function useSimpanAudit() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ items, sistem }: IsiAudit): Promise<number> => {
      const kini = await supabase
        .from('barang')
        .select('id, stok_kg')
        .in(
          'id',
          items.map((i) => i.barang_id),
        )
      if (kini.error) throw kini.error
      const berubah = kini.data.some((b) => {
        const dilihat = sistem.get(b.id)
        return dilihat == null || persepuluh(b.stok_kg) !== persepuluh(dilihat)
      })
      if (berubah || kini.data.length !== items.length) throw new GalatStokBerubah()

      const { data, error } = await supabase.rpc('simpan_audit', { p: { items } as unknown as Json })
      if (error) throw error
      return data
    },
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ['barang'] }),
        qc.invalidateQueries({ queryKey: ['ada-transaksi'] }),
        qc.invalidateQueries({ queryKey: ['audit'] }),
        qc.invalidateQueries({ queryKey: ['ringkasan'] }),
        qc.invalidateQueries({ queryKey: ['buku'] }),
      ]),
  })
}

export interface BarisUntungLangsung {
  kunci: number
  notaId: number
  nomor: string
  tanggal: string
  logam: string
  kg: number
  hargaBeli: number
  hargaJual: number
  untung: number
}

/**
 * Untung transaksi langsung satu bulan (SPEC 7.2, owner): per baris nota, terbaru di atas.
 * Total = jumlah `nota.untung`, sama dengan `untung_langsung` di ringkasan_bulan.
 */
export function useUntungLangsung(bulan: string, enabled: boolean) {
  return useQuery({
    queryKey: ['nota', 'langsung', bulan],
    enabled,
    queryFn: async () => {
      const r = rentangBulan(bulan)
      const { data, error } = await supabase
        .from('nota')
        .select('id, nomor, tanggal, untung, nota_item(id, urut, bersih_kg, harga, harga_beli, jumlah, jumlah_beli, barang(nama))')
        .eq('jenis', 'langsung')
        .eq('status', 'aktif')
        .gte('tanggal', r.awal)
        .lt('tanggal', r.akhir)
        .order('tanggal', { ascending: false })
        .order('id', { ascending: false })
        .order('urut', { referencedTable: 'nota_item' })
      if (error) throw error
      const baris: BarisUntungLangsung[] = data.flatMap((n) =>
        n.nota_item.map((i) => ({
          kunci: i.id,
          notaId: n.id,
          nomor: n.nomor,
          tanggal: n.tanggal,
          logam: i.barang?.nama ?? 'Logam',
          kg: i.bersih_kg ?? 0,
          hargaBeli: i.harga_beli ?? 0,
          hargaJual: i.harga,
          untung: i.jumlah - i.jumlah_beli,
        })),
      )
      return { baris, total: data.reduce((s, n) => s + n.untung, 0), jumlahNota: data.length }
    },
  })
}
