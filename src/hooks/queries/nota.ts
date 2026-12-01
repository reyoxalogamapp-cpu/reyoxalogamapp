import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { JenisNota } from '../../lib/hitung'
import { supabase } from '../../lib/supabase'
import type { Json } from '../../types/database'

export interface IsiSimpanNota {
  jenis: JenisNota
  penjual_id: number | null
  pembeli_id: number | null
  pembayaran: 'tunai' | 'transfer'
  catatan: string | null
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
