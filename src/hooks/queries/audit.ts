import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { TampilAntrean } from '../../lib/antrean'
import { persepuluh } from '../../lib/hitung'
import { BATAS_WAKTU_MS, KUNCI_SEGAR, batasWaktu, golongkanGalat, simpanLewatAntrean } from '../../lib/kirimAntrean'
import { statusSinyal } from '../../lib/sinyal'
import { supabase } from '../../lib/supabase'
import { rentangBulan } from '../../lib/tanggal'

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
  /** 0014: UUID dibuat sekali per penekanan Simpan; kiriman ulang dari antrean tidak dobel. */
  client_id: string
  /** Ringkasan untuk bagian "Belum terkirim" di Daftar nota selama audit tertahan */
  tampil?: TampilAntrean
}

/** Hasil simpan audit: id dari server, atau tersimpan di antrean perangkat saat sinyal putus. */
export type HasilSimpanAudit = { antre: false; id: number } | { antre: true; client_id: string }

/**
 * Simpan audit lewat RPC `simpan_audit` (AGENTS.md: stok hanya diubah fungsi database).
 * simpan_audit memakai stok saat disimpan; kalau stok sudah berubah sejak dilihat
 * (mis. nota baru dari HP lain), simpan dibatalkan supaya selisih yang dicatat sama
 * dengan yang dilihat.
 *
 * Sinyal putus (RENCANA-TABLET 3.3): stok tidak bisa dicek ulang, audit masuk antrean dan
 * selisihnya dihitung server dari stok saat audit itu terkirim.
 */
export function useSimpanAudit() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ items, sistem, client_id, tampil }: IsiAudit): Promise<HasilSimpanAudit> => {
      if (statusSinyal() === 'online') {
        const kini = await supabase
          .from('barang')
          .select('id, stok_kg')
          .in(
            'id',
            items.map((i) => i.barang_id),
          )
          .retry(false)
          .abortSignal(batasWaktu(BATAS_WAKTU_MS))
        if (kini.error) {
          // Sinyal putus saat mengecek stok → lanjut ke antrean; galat lain tetap ditampilkan.
          if (golongkanGalat(kini.error, kini.status) !== 'jaringan') throw kini.error
        } else {
          const berubah = kini.data.some((b) => {
            const dilihat = sistem.get(b.id)
            return dilihat == null || persepuluh(b.stok_kg) !== persepuluh(dilihat)
          })
          if (berubah || kini.data.length !== items.length) throw new GalatStokBerubah()
        }
      }
      const r = await simpanLewatAntrean({ client_id, jenis: 'audit', payload: { items }, tampil })
      return r.antre ? r : { antre: false, id: r.data as number }
    },
    // Masuk antrean = server belum berubah; disegarkan oleh pengirim saat terkirim.
    onSettled: (r) => (r?.antre ? undefined : Promise.all(KUNCI_SEGAR.audit.map((k) => qc.invalidateQueries({ queryKey: [k] })))),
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
