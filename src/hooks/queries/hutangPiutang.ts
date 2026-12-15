import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ArahHutang, BarisHutangPiutang, BayarHutangPiutang } from '../../lib/hutangPiutang'
import { supabase } from '../../lib/supabase'
import type { Json } from '../../types/database'
import { pastikanTersimpan } from './simpan'

/** Hutang/piutang tanpa nota yang belum lunas (view `sisa_hutang_piutang`, owner & admin), terlama dulu. */
export function useSisaHutangPiutang() {
  return useQuery({
    queryKey: ['sisa', 'hutang-piutang', 'belum-lunas'],
    queryFn: async (): Promise<BarisHutangPiutang[]> => {
      const { data, error } = await supabase.from('sisa_hutang_piutang').select('*').gt('sisa', 0).order('tanggal').order('id')
      if (error) throw error
      return data as BarisHutangPiutang[]
    },
  })
}

/** Catatan yang sudah lunas, terbaru dulu (untuk dibuka lagi bila ada yang salah catat). */
export function useHutangPiutangLunas(aktif: boolean) {
  return useQuery({
    queryKey: ['sisa', 'hutang-piutang', 'lunas'],
    enabled: aktif,
    queryFn: async (): Promise<BarisHutangPiutang[]> => {
      const { data, error } = await supabase
        .from('sisa_hutang_piutang')
        .select('*')
        .lte('sisa', 0)
        .order('tanggal', { ascending: false })
        .order('id', { ascending: false })
        .limit(30)
      if (error) throw error
      return data as BarisHutangPiutang[]
    },
  })
}

/** Satu catatan beserta riwayat pembayarannya (terlama dulu). null = tidak ada. */
export function useHutangPiutang(id: number) {
  return useQuery({
    queryKey: ['sisa', 'hutang-piutang', 'satu', id],
    enabled: Number.isFinite(id),
    queryFn: async (): Promise<{ catatan: BarisHutangPiutang; bayar: BayarHutangPiutang[] } | null> => {
      const [c, b] = await Promise.all([
        supabase.from('sisa_hutang_piutang').select('*').eq('id', id).maybeSingle(),
        supabase.from('bayar_hutang_piutang').select('*').eq('hutang_piutang_id', id).order('tanggal').order('id'),
      ])
      if (c.error) throw c.error
      if (b.error) throw b.error
      return c.data ? { catatan: c.data as BarisHutangPiutang, bayar: b.data } : null
    },
  })
}

function segarkan(qc: ReturnType<typeof useQueryClient>) {
  return Promise.all([qc.invalidateQueries({ queryKey: ['sisa'] }), qc.invalidateQueries({ queryKey: ['ringkasan'] })])
}

export interface IsiHutangPiutang {
  customer_id: number
  arah: ArahHutang
  jumlah: number
  /** "YYYY-MM-DD" (tanggal Jakarta) */
  tanggal: string
  /** true = uang berpindah sekarang (kas berubah); false = hutang lama (khusus owner, kas tetap) */
  lewat_kas: boolean
  keterangan: string | null
}

/** Catat hutang/piutang lewat RPC `simpan_hutang_piutang` (owner & admin). Hasil: id catatan. */
export function useSimpanHutangPiutang() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (isi: IsiHutangPiutang): Promise<number> => {
      const { data, error } = await supabase.rpc('simpan_hutang_piutang', { p: isi as unknown as Json })
      if (error) throw error
      return data
    },
    onSettled: () => segarkan(qc),
  })
}

export interface IsiBayarHutangPiutang {
  hutang_piutang_id: number
  jumlah: number
  /** "YYYY-MM-DD" (tanggal Jakarta) */
  tanggal: string
  keterangan: string | null
}

/** Catat pembayaran (boleh dicicil) lewat RPC `bayar_hutang_piutang`: database memeriksa sisa. */
export function useBayarHutangPiutang() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (isi: IsiBayarHutangPiutang) => {
      const { error } = await supabase.rpc('bayar_hutang_piutang', { p: isi as unknown as Json })
      if (error) throw error
    },
    onSettled: () => segarkan(qc),
  })
}

/** Hapus catatan yang salah lewat RPC `hapus_hutang_piutang` (owner; ditolak bila sudah ada pembayaran). */
export function useHapusHutangPiutang() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      const { error } = await supabase.rpc('hapus_hutang_piutang', { p_id: id })
      if (error) throw error
    },
    onSettled: () => segarkan(qc),
  })
}

/** Hapus pembayaran yang salah (owner saja; dijaga RLS). */
export function useHapusBayarHutangPiutang() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      pastikanTersimpan(await supabase.from('bayar_hutang_piutang').delete().eq('id', id).select('id'))
    },
    onSettled: () => segarkan(qc),
  })
}
