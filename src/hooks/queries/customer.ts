import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BATAS_WAKTU_MS, batasWaktu } from '../../lib/kirimAntrean'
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

/**
 * Staff boleh menambah customer. Mengembalikan customer baru (untuk langsung dipilih di nota).
 * Dibatasi waktu supaya sinyal yang macet tidak membuat pemilih customer menunggu lama
 * (pemilih customer lalu memakai nama sementara, lihat CustomerPicker).
 */
export function useTambahCustomer() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (isi: IsiCustomer): Promise<Customer> => {
      const hasil = await supabase.from('customer').insert(isi).select('*').abortSignal(batasWaktu(BATAS_WAKTU_MS))
      pastikanTersimpan(hasil)
      return hasil.data![0]
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KUNCI }),
  })
}

/**
 * Urutan "terakhir dipakai" untuk pemilih customer (SPEC 7.1): id customer dari nota
 * terbaru ke lama. Customer yang belum pernah dipakai tidak ada di daftar ini.
 */
export function useCustomerTerakhir() {
  return useQuery({
    queryKey: ['customer-terakhir'],
    queryFn: async (): Promise<number[]> => {
      const { data, error } = await supabase
        .from('nota')
        .select('penjual_id, pembeli_id')
        .order('tanggal', { ascending: false })
        .limit(200)
      if (error) throw error
      const urut: number[] = []
      for (const n of data) {
        for (const id of [n.penjual_id, n.pembeli_id]) if (id != null && !urut.includes(id)) urut.push(id)
      }
      return urut
    },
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
