/**
 * Teks status antrean untuk banner, Beranda, Daftar nota, dan tombol Keluar
 * (docs/RENCANA-TABLET.md 3.4). Fungsi murni supaya mudah diuji.
 */
import type { ItemAntrean, JenisAntrean } from './antrean'
import { PESAN_KONEKSI } from './pesanAuth'
import type { StatusSinyal } from './sinyal'

export interface BagianAntrean {
  /** Masih dikirim otomatis (menunggu / sedang dikirim) */
  menunggu: ItemAntrean[]
  /** Ditolak server: tidak dicoba ulang otomatis */
  perluDicek: ItemAntrean[]
}

export function bagiAntrean(isi: ItemAntrean[]): BagianAntrean {
  return {
    menunggu: isi.filter((i) => i.status !== 'perlu_dicek'),
    perluDicek: isi.filter((i) => i.status === 'perlu_dicek'),
  }
}

const URUT_JENIS: JenisAntrean[] = ['nota', 'audit', 'foto']

/** "2 nota", "1 nota dan 1 audit", "2 nota, 1 audit dan 3 foto" */
export function teksJumlah(isi: Pick<ItemAntrean, 'jenis'>[]): string {
  const n: Record<JenisAntrean, number> = { nota: 0, audit: 0, foto: 0 }
  for (const i of isi) n[i.jenis]++
  const bagian = URUT_JENIS.filter((j) => n[j] > 0).map((j) => `${n[j]} ${j}`)
  if (bagian.length === 0) return '0 nota'
  if (bagian.length === 1) return bagian[0]
  return `${bagian.slice(0, -1).join(', ')} dan ${bagian.at(-1)}`
}

export interface IsiBanner {
  varian: 'info' | 'galat'
  teks: string
  /** Pesan tambahan dari percobaan terakhir (mis. server sibuk, sesi habis) */
  keterangan?: string
  /** Tampilkan tombol Kirim sekarang */
  kirim?: boolean
  /** Tautan ke Daftar nota */
  tautan?: boolean
}

/**
 * Banner di atas konten (hanya bila perlu):
 * - kuning "Sinyal putus · 2 nota menunggu dikirim";
 * - kuning "Mengirim 2 nota…" + Kirim sekarang;
 * - merah "1 nota perlu dicek" → Daftar nota.
 */
export function isiBanner(b: BagianAntrean, sinyal: StatusSinyal): IsiBanner[] {
  const hasil: IsiBanner[] = []
  if (b.menunggu.length > 0) {
    const jumlah = teksJumlah(b.menunggu)
    if (sinyal === 'offline') hasil.push({ varian: 'info', teks: `Sinyal putus · ${jumlah} menunggu dikirim`, kirim: true })
    else {
      const pesan = b.menunggu.find((i) => i.percobaan > 0 && i.pesan_error)?.pesan_error
      hasil.push({
        varian: 'info',
        teks: `Mengirim ${jumlah}…`,
        kirim: true,
        ...(pesan && pesan !== PESAN_KONEKSI ? { keterangan: pesan } : {}),
      })
    }
  }
  if (b.perluDicek.length > 0) hasil.push({ varian: 'galat', teks: `${teksJumlah(b.perluDicek)} perlu dicek`, tautan: true })
  return hasil
}

/** Pesan saat Keluar ditolak, atau null bila antrean kosong. */
export function pesanTolakKeluar(isi: Pick<ItemAntrean, 'jenis'>[]): string | null {
  return isi.length === 0 ? null : `Masih ada ${teksJumlah(isi)} belum terkirim.`
}
