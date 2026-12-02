import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { susunBukuStok, type BukuLogam, type MutasiMentah, type RingkasanBulan } from '../../lib/buku'
import { perHari, untungPerLogam } from '../../lib/grafik'
import type { Stok } from '../../lib/hitung'
import { supabase } from '../../lib/supabase'
import { rentangBulan } from '../../lib/tanggal'
import type { Database } from '../../types/database'
import { pastikanTersimpan } from './simpan'

export type KasLain = Database['public']['Tables']['kas_lain']['Row']


/** Ringkasan satu bulan dari RPC `ringkasan_bulan` (owner): kas, laba, neraca. */
export function useRingkasanBulan(bulan: string) {
  return useQuery({
    queryKey: ['ringkasan', bulan],
    queryFn: async (): Promise<RingkasanBulan> => {
      const { data, error } = await supabase.rpc('ringkasan_bulan', { p_bulan: `${bulan}-01` })
      if (error) throw error
      return data as unknown as RingkasanBulan
    },
  })
}

const PER_AMBIL = 1000 // batas baris per permintaan Data API

/** Buku stok semua logam untuk satu bulan (SPEC 5.2 "Buku stok"). */
export function useBukuStok(bulan: string) {
  return useQuery({
    queryKey: ['buku', bulan],
    queryFn: async (): Promise<BukuLogam[]> => {
      const r = rentangBulan(bulan)
      const barang = await supabase.from('barang').select('id, nama, warna, aktif').order('urutan').order('id')
      if (barang.error) throw barang.error

      // Semua keluar-masuk bulan ini; diambil bertahap bila lebih dari 1.000 baris.
      const mutasi: MutasiMentah[] = []
      for (let dari = 0; ; dari += PER_AMBIL) {
        const { data, error } = await supabase
          .from('mutasi_stok')
          .select(
            'id, barang_id, tanggal, sumber, masuk_kg, keluar_kg, sisa_kg, sisa_nilai, keterangan, nota(id, nomor, status, penjual:customer!nota_penjual_id_fkey(nama), pembeli:customer!nota_pembeli_id_fkey(nama))',
          )
          .gte('tanggal', r.awal)
          .lt('tanggal', r.akhir)
          .order('id')
          .range(dari, dari + PER_AMBIL - 1)
        if (error) throw error
        mutasi.push(...data)
        if (data.length < PER_AMBIL) break
      }

      // Saldo awal bulan per logam = sisa baris terakhir sebelum tanggal 1.
      const awal = new Map<number, Stok>()
      await Promise.all(
        barang.data.map(async (b) => {
          const { data, error } = await supabase
            .from('mutasi_stok')
            .select('sisa_kg, sisa_nilai')
            .eq('barang_id', b.id)
            .lt('tanggal', r.awal)
            .order('id', { ascending: false })
            .limit(1)
            .maybeSingle()
          if (error) throw error
          if (data) awal.set(b.id, { kg: data.sisa_kg, nilai: data.sisa_nilai })
        }),
      )
      return susunBukuStok(barang.data, awal, mutasi, bulan)
    },
  })
}

/** Catatan tambah modal / ambil uang satu bulan (owner). */
export function useKasLain(bulan: string) {
  return useQuery({
    queryKey: ['kas-lain', bulan],
    queryFn: async (): Promise<KasLain[]> => {
      const r = rentangBulan(bulan)
      const { data, error } = await supabase
        .from('kas_lain')
        .select('*')
        .gte('tanggal', r.tglAwal)
        .lt('tanggal', r.tglAkhir)
        .order('tanggal')
        .order('id')
      if (error) throw error
      return data
    },
  })
}

function segarkanKas(qc: ReturnType<typeof useQueryClient>) {
  return Promise.all([qc.invalidateQueries({ queryKey: ['kas-lain'] }), qc.invalidateQueries({ queryKey: ['ringkasan'] })])
}

/** Catat tambah modal / ambil uang (owner). Tidak memengaruhi laba. */
export function useTambahKasLain() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (isi: { jenis: 'tambah_modal' | 'ambil_uang'; jumlah: number; tanggal: string; keterangan: string | null }) => {
      pastikanTersimpan(await supabase.from('kas_lain').insert(isi).select('id'))
    },
    onSettled: () => segarkanKas(qc),
  })
}

/** Hapus catatan kas lain yang salah (owner). */
export function useHapusKasLain() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      pastikanTersimpan(await supabase.from('kas_lain').delete().eq('id', id).select('id'))
    },
    onSettled: () => segarkanKas(qc),
  })
}

export interface StokLogam {
  barangId: number
  nama: string
  warna: string
  kg: number
  nilai: number
}

/**
 * Stok & nilai per logam di akhir bulan (Laporan owner). Bulan berjalan = stok sekarang;
 * bulan lalu = sisa baris buku stok terakhir sebelum bulan berikutnya.
 * Logam nonaktif yang stoknya kosong tidak ditampilkan.
 */
export function useStokAkhir(bulan: string, bulanBerjalan: boolean) {
  return useQuery({
    queryKey: ['buku', 'stok-akhir', bulan, bulanBerjalan],
    queryFn: async (): Promise<StokLogam[]> => {
      const barang = await supabase.from('barang').select('id, nama, warna, aktif, stok_kg, nilai_stok').order('urutan').order('id')
      if (barang.error) throw barang.error
      let daftar = barang.data.map((b) => ({ barangId: b.id, nama: b.nama, warna: b.warna, aktif: b.aktif, kg: b.stok_kg, nilai: b.nilai_stok }))
      if (!bulanBerjalan) {
        const akhir = rentangBulan(bulan).akhir
        daftar = await Promise.all(
          daftar.map(async (b) => {
            const { data, error } = await supabase
              .from('mutasi_stok')
              .select('sisa_kg, sisa_nilai')
              .eq('barang_id', b.barangId)
              .lt('tanggal', akhir)
              .order('id', { ascending: false })
              .limit(1)
              .maybeSingle()
            if (error) throw error
            return { ...b, kg: data?.sisa_kg ?? 0, nilai: data?.sisa_nilai ?? 0 }
          }),
        )
      }
      return daftar.filter((b) => b.aktif || b.kg !== 0).map(({ aktif: _, ...b }) => b)
    },
  })
}

/** Ambil semua baris bertahap (Data API membatasi 1.000 baris per permintaan). */
async function ambilSemua<T>(ambil: (dari: number, sampai: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const hasil: T[] = []
  for (let dari = 0; ; dari += PER_AMBIL) {
    const { data, error } = await ambil(dari, dari + PER_AMBIL - 1)
    if (error) throw error
    hasil.push(...(data ?? []))
    if ((data?.length ?? 0) < PER_AMBIL) return hasil
  }
}

/**
 * Data grafik Laporan owner satu bulan: pembelian & penjualan per hari, dan untung per logam
 * (jual: jumlah − HPP keluar; langsung: jumlah − jumlah beli). Nota batal tidak dihitung.
 */
export function useGrafikLaporan(bulan: string) {
  return useQuery({
    queryKey: ['buku', 'grafik', bulan],
    queryFn: async () => {
      const r = rentangBulan(bulan)
      const [nota, item, barang] = await Promise.all([
        ambilSemua((dari, sampai) =>
          supabase
            .from('nota')
            .select('jenis, total, total_berat, tanggal')
            .eq('status', 'aktif')
            .in('jenis', ['beli', 'jual'])
            .gte('tanggal', r.awal)
            .lt('tanggal', r.akhir)
            .order('id')
            .range(dari, sampai),
        ),
        ambilSemua((dari, sampai) =>
          supabase
            .from('nota_item')
            .select('barang_id, jumlah, jumlah_beli, hpp_keluar, nota!inner(jenis, status, tanggal)')
            .eq('nota.status', 'aktif')
            .in('nota.jenis', ['jual', 'langsung'])
            .gte('nota.tanggal', r.awal)
            .lt('nota.tanggal', r.akhir)
            .order('id')
            .range(dari, sampai),
        ),
        supabase.from('barang').select('id, nama, warna'),
      ])
      if (barang.error) throw barang.error
      return {
        harian: perHari(nota, bulan),
        perLogam: untungPerLogam(
          item.map((i) => ({ barang_id: i.barang_id, jumlah: i.jumlah, jumlah_beli: i.jumlah_beli, hpp_keluar: i.hpp_keluar, jenis: i.nota.jenis })),
          barang.data,
        ),
      }
    },
  })
}
