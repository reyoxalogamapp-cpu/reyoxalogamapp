import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Peran } from '../../lib/menu'
import { supabase } from '../../lib/supabase'
import type { Database } from '../../types/database'
import { pastikanTersimpan } from './simpan'

export type Pengguna = Database['public']['Tables']['pengguna']['Row']

const KUNCI = ['pengguna'] as const

/** Daftar email yang boleh masuk (owner mengelola). */
export function usePengguna() {
  return useQuery({
    queryKey: KUNCI,
    queryFn: async (): Promise<Pengguna[]> => {
      const { data, error } = await supabase.from('pengguna').select('*').order('dibuat_pada')
      if (error) throw error
      return data
    },
  })
}

export function useTambahPengguna() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (isi: { email: string; nama: string; peran: Peran }) => {
      pastikanTersimpan(
        await supabase
          .from('pengguna')
          .insert({ ...isi, email: isi.email.trim().toLowerCase() })
          .select('email'),
      )
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KUNCI }),
  })
}

export function useUbahPengguna() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ email, ...isi }: { email: string; nama?: string; peran?: Peran; aktif?: boolean }) => {
      pastikanTersimpan(await supabase.from('pengguna').update(isi).eq('email', email).select('email'))
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KUNCI })
      qc.invalidateQueries({ queryKey: ['akun-saya'] })
    },
  })
}
