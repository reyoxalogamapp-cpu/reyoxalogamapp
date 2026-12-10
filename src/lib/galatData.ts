import { PESAN_KONEKSI } from './pesanAuth'

/** Galat dari Supabase (PostgREST / Storage / fungsi database). */
export interface GalatData {
  code?: string
  message?: string
  name?: string
  statusCode?: string | number
}

export const PESAN_GAGAL_SIMPAN = 'Gagal menyimpan. Coba lagi.'
export const PESAN_TANPA_IZIN = 'Anda tidak punya izin untuk perubahan ini.'
/** Data belum pernah dimuat di perangkat ini dan browser offline: TanStack menunda pemuatan. */
export const PESAN_TERTAHAN = 'Sinyal putus. Data ini tampil lagi saat sinyal kembali.'

/**
 * Pesan galat simpan data dalam Bahasa Indonesia.
 * @param pesanUnik pesan bila data kembar (mis. "Nama customer sudah ada.")
 */
export function pesanGalatData(galat: unknown, pesanUnik = 'Data ini sudah ada.'): string {
  if (!galat || typeof galat !== 'object') return PESAN_GAGAL_SIMPAN
  const g = galat as GalatData
  if (g.code === '23505') return pesanUnik
  if (g.code === '42501') return PESAN_TANPA_IZIN
  if (g.code === '23514' || g.code === '22P02') return 'Isian tidak sesuai aturan. Periksa lagi.'
  // Fungsi database (simpan_nota, set_saldo_awal, …) sudah memberi pesan berbahasa Indonesia
  if (g.code === 'P0001' && g.message) return g.message
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(g.message ?? '')) return PESAN_KONEKSI
  if (String(g.statusCode) === '413') return 'Ukuran file terlalu besar.'
  return PESAN_GAGAL_SIMPAN
}

/** Pesan galat saat memuat data. */
export function pesanGalatMuat(galat: unknown): string {
  const m = galat && typeof galat === 'object' ? ((galat as GalatData).message ?? '') : ''
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(m)) return PESAN_KONEKSI
  return 'Data gagal dimuat. Coba lagi.'
}
