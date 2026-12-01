import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import type { Database } from '../../types/database'
import { pastikanTersimpan } from './simpan'

export type Barang = Database['public']['Tables']['barang']['Row']

const KUNCI = ['barang'] as const

/** Semua jenis logam (aktif & nonaktif), urut sesuai `urutan`. */
export function useBarang() {
  return useQuery({
    queryKey: KUNCI,
    queryFn: async (): Promise<Barang[]> => {
      const { data, error } = await supabase.from('barang').select('*').order('urutan').order('id')
      if (error) throw error
      return data
    },
  })
}

/** Harga hari ini (owner & admin). Hanya kolom harga — stok/nilai/HPP tidak bisa diubah langsung. */
export function useSimpanHarga() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (daftar: { id: number; harga_beli: number; harga_jual: number }[]) => {
      await Promise.all(
        daftar.map(async ({ id, harga_beli, harga_jual }) =>
          pastikanTersimpan(await supabase.from('barang').update({ harga_beli, harga_jual }).eq('id', id).select('id')),
        ),
      )
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KUNCI }),
  })
}

/** Tambah jenis logam (owner). */
export function useTambahBarang() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (isi: { nama: string; warna: string; urutan: number }) => {
      pastikanTersimpan(await supabase.from('barang').insert(isi).select('id'))
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KUNCI }),
  })
}

/** Ubah nama/warna/aktif (owner). */
export function useUbahBarang() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...isi }: { id: number; nama?: string; warna?: string; aktif?: boolean }) => {
      pastikanTersimpan(await supabase.from('barang').update(isi).eq('id', id).select('id'))
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KUNCI }),
  })
}

/** Simpan urutan baru: `urutan` = posisi (1, 2, 3, …); hanya baris yang berubah yang dikirim. */
export function useSusunUlangBarang() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (urut: Barang[]) => {
      await Promise.all(
        urut
          .map((b, i) => ({ b, baru: i + 1 }))
          .filter(({ b, baru }) => b.urutan !== baru)
          .map(async ({ b, baru }) =>
            pastikanTersimpan(await supabase.from('barang').update({ urutan: baru }).eq('id', b.id).select('id')),
          ),
      )
    },
    onSettled: () => qc.invalidateQueries({ queryKey: KUNCI }),
  })
}

/**
 * Sudah ada nota atau audit? Stok awal hanya boleh diisi sebelum itu
 * (set_saldo_awal di database juga menolak).
 */
export function useAdaTransaksi() {
  return useQuery({
    queryKey: ['ada-transaksi'],
    queryFn: async (): Promise<boolean> => {
      const [n, a] = await Promise.all([
        supabase.from('nota').select('id', { count: 'exact', head: true }),
        supabase.from('audit').select('id', { count: 'exact', head: true }),
      ])
      if (n.error) throw n.error
      if (a.error) throw a.error
      return (n.count ?? 0) + (a.count ?? 0) > 0
    },
  })
}

/** Stok awal (owner) lewat RPC set_saldo_awal — tidak pernah menulis tabel stok langsung. */
export function useSimpanSaldoAwal() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (daftar: { barang_id: number; kg: number; hpp: number }[]) => {
      for (const s of daftar) {
        const { error } = await supabase.rpc('set_saldo_awal', { p_barang_id: s.barang_id, p_kg: s.kg, p_hpp: s.hpp })
        if (error) throw error
      }
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: KUNCI })
      qc.invalidateQueries({ queryKey: ['ada-transaksi'] })
    },
  })
}
