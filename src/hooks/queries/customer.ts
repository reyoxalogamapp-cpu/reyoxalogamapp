import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import type { Database } from '../../types/database'
import { pastikanTersimpan } from './simpan'

export type Customer = Database['public']['Tables']['customer']['Row']
export interface IsiCustomer {
  nama: string
  no_hp: string | null
  alamat: string | null
  catatan: string | null
}

const KUNCI = ['customer'] as const

/** Semua customer (penjual & pembeli satu daftar), urut nama. */
export function useCustomer() {
  return useQuery({
    queryKey: KUNCI,
    queryFn: async (): Promise<Customer[]> => {
      const { data, error } = await supabase.from('customer').select('*').order('nama')
      if (error) throw error
      return data
    },
  })
}

/** Staff boleh menambah customer. */
export function useTambahCustomer() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (isi: IsiCustomer) => {
      pastikanTersimpan(await supabase.from('customer').insert(isi).select('id'))
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KUNCI }),
  })
}

/** Ubah data / nonaktifkan. Customer tidak pernah dihapus (dipakai di nota lama). */
export function useUbahCustomer() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...isi }: Partial<IsiCustomer> & { id: number; aktif?: boolean }) => {
      pastikanTersimpan(await supabase.from('customer').update(isi).eq('id', id).select('id'))
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KUNCI }),
  })
}
