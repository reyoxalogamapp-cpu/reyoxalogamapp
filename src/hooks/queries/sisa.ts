import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { BarisSisa, PihakSisa } from '../../lib/sisa'
import { supabase } from '../../lib/supabase'
import type { Database, Json } from '../../types/database'
import { pastikanTersimpan } from './simpan'

export type Pelunasan = Database['public']['Tables']['pelunasan']['Row']

/** Semua sisa yang belum lunas (view `sisa_nota`, owner & admin), terlama dulu. */
export function useSisaBelumLunas() {
  return useQuery({
    queryKey: ['sisa', 'belum-lunas'],
    queryFn: async (): Promise<BarisSisa[]> => {
      const { data, error } = await supabase.from('sisa_nota').select('*').gt('sisa', 0).order('tanggal').order('nota_id')
      if (error) throw error
      return data as BarisSisa[]
    },
  })
}

function segarkan(qc: ReturnType<typeof useQueryClient>) {
  return Promise.all([
    qc.invalidateQueries({ queryKey: ['sisa'] }),
    qc.invalidateQueries({ queryKey: ['nota'] }),
    qc.invalidateQueries({ queryKey: ['ringkasan'] }),
    qc.invalidateQueries({ queryKey: ['saldo'] }),
  ])
}

export interface IsiPelunasan {
  nota_id: number
  pihak: PihakSisa
  jumlah: number
  /** "YYYY-MM-DD" (tanggal Jakarta) */
  tanggal: string
  keterangan: string | null
  /** Dibayar dari saldo customer (0013): kas tidak berubah, saldo berkurang */
  dari_saldo: boolean
}

/** Catat pelunasan lewat RPC `simpan_pelunasan` (owner & admin): database memeriksa sisa. */
export function useSimpanPelunasan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (isi: IsiPelunasan) => {
      const { error } = await supabase.rpc('simpan_pelunasan', { p: isi as unknown as Json })
      if (error) throw error
    },
    onSettled: () => segarkan(qc),
  })
}

/** Hapus pelunasan yang salah (owner saja; dijaga RLS). */
export function useHapusPelunasan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      pastikanTersimpan(await supabase.from('pelunasan').delete().eq('id', id).select('id'))
    },
    onSettled: () => segarkan(qc),
  })
}
