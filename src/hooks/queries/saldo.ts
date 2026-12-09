import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { BarisRiwayatSaldo, BarisSaldo, JenisSaldo, PihakSaldo } from '../../lib/saldo'
import { supabase } from '../../lib/supabase'
import type { Json } from '../../types/database'

/** Saldo semua customer (view `saldo_customer`, owner & admin). */
export function useSaldoCustomer() {
  return useQuery({
    queryKey: ['saldo', 'customer'],
    queryFn: async (): Promise<BarisSaldo[]> => {
      const { data, error } = await supabase.from('saldo_customer').select('*')
      if (error) throw error
      return data as BarisSaldo[]
    },
  })
}

/** Riwayat saldo satu customer di satu pihak, terbaru dulu (view `riwayat_saldo`). */
export function useRiwayatSaldo(customerId: number | null, pihak: PihakSaldo) {
  return useQuery({
    queryKey: ['saldo', 'riwayat', customerId, pihak],
    enabled: customerId != null,
    queryFn: async (): Promise<BarisRiwayatSaldo[]> => {
      const { data, error } = await supabase
        .from('riwayat_saldo')
        .select('*')
        .eq('customer_id', customerId!)
        .eq('pihak', pihak)
        .order('tanggal', { ascending: false })
        .order('waktu', { ascending: false })
      if (error) throw error
      return data as BarisRiwayatSaldo[]
    },
  })
}

function segarkan(qc: ReturnType<typeof useQueryClient>) {
  return Promise.all([
    qc.invalidateQueries({ queryKey: ['saldo'] }),
    qc.invalidateQueries({ queryKey: ['ringkasan'] }),
  ])
}

export interface IsiSaldo {
  customer_id: number
  pihak: PihakSaldo
  jenis: JenisSaldo
  jumlah: number
  /** "YYYY-MM-DD" (tanggal Jakarta); saldo lama memakai tanggal mulai pembukuan */
  tanggal: string
  keterangan: string | null
}

/** Catat saldo lewat RPC `simpan_saldo` (owner & admin; saldo lama khusus owner). */
export function useSimpanSaldo() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (isi: IsiSaldo) => {
      const { error } = await supabase.rpc('simpan_saldo', { p: isi as unknown as Json })
      if (error) throw error
    },
    onSettled: () => segarkan(qc),
  })
}

/** Hapus catatan saldo yang salah lewat RPC `hapus_saldo` (owner; ditolak bila sudah terpakai). */
export function useHapusSaldo() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      const { error } = await supabase.rpc('hapus_saldo', { p_id: id })
      if (error) throw error
    },
    onSettled: () => segarkan(qc),
  })
}
