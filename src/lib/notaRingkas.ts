import { persepuluh, type JenisNota } from './hitung'
import { geserHari, hariIniJakarta, tanggalPendekDari } from './tanggal'

/** Baris nota ringkas untuk daftar (Daftar nota, Nota terakhir di Beranda). */
export interface NotaRingkas {
  id: number
  nomor: string
  jenis: string
  tanggal: string
  total: number
  total_beli: number
  untung: number
  total_berat: number
  status: string
  /** DP (uang muka); sisanya belum lunas sampai dilunasi (lib/sisa.ts) */
  dp: number
  dp_beli: number
  /** Dipotong dari saldo customer (0013) */
  potong_saldo: number
  potong_saldo_beli: number
  /** 0015: dipilih "Belum lunas" saat nota (kosong di data cache lama) */
  belum_lunas?: boolean
  belum_lunas_beli?: boolean
  pelunasan: { pihak: string; jumlah: number }[]
  penjual: { nama: string } | null
  pembeli: { nama: string } | null
  /** Berat bersih & warna logam: kosong di data cache lama */
  nota_item: { bersih_kg?: number | null; barang: { nama: string; warna?: string | null } | null }[]
  /** 0016: berapa kali nota diubah (kosong di data cache lama) */
  jumlah_ubah?: number
  pembayaran?: string
  dibuat_oleh?: string
}

export const NAMA_JENIS: Record<JenisNota, string> = { beli: 'Beli', jual: 'Jual', langsung: 'Langsung' }

/** Kolom select PostgREST untuk NotaRingkas */
export const PILIH_NOTA_RINGKAS =
  'id, nomor, jenis, tanggal, total, total_beli, untung, total_berat, status, dp, dp_beli, potong_saldo, potong_saldo_beli, belum_lunas, belum_lunas_beli, jumlah_ubah, pembayaran, dibuat_oleh, pelunasan(pihak, jumlah), penjual:customer!nota_penjual_id_fkey(nama), pembeli:customer!nota_pembeli_id_fkey(nama), nota_item(bersih_kg, barang(nama, warna))'

/** Beli → penjual, jual → pembeli, langsung → "Penjual → Pembeli". */
export function namaCustomer(n: Pick<NotaRingkas, 'jenis' | 'penjual' | 'pembeli'>): string {
  if (n.jenis === 'langsung') return `${n.penjual?.nama ?? '—'} → ${n.pembeli?.nama ?? '—'}`
  return (n.jenis === 'beli' ? n.penjual?.nama : n.pembeli?.nama) ?? '—'
}

/** Nama logam unik dalam nota: "Tembaga, Aluminium" */
export function namaLogam(n: Pick<NotaRingkas, 'nota_item'>): string {
  return [...new Set(n.nota_item.map((i) => i.barang?.nama).filter(Boolean))].join(', ')
}

/** Label pihak di daftar: beli → "Penjual", jual → "Pembeli", langsung → "Penjual → Pembeli". */
export function labelPihak(jenis: string): string {
  return jenis === 'beli' ? 'Penjual' : jenis === 'jual' ? 'Pembeli' : 'Penjual → Pembeli'
}

export interface LogamDalamNota {
  nama: string
  warna: string | null
  /** Berat bersih dijumlah per logam (kg); null bila data lama tanpa berat */
  kg: number | null
}

/** Logam dalam nota dijumlah per logam, urut kemunculan: Tembaga 12,0 kg · Kuningan 3,0 kg */
export function logamNota(n: Pick<NotaRingkas, 'nota_item'>): LogamDalamNota[] {
  const peta = new Map<string, { warna: string | null; kg: bigint | null }>()
  for (const i of n.nota_item) {
    const nama = i.barang?.nama
    if (!nama) continue
    const ada = peta.get(nama) ?? { warna: i.barang?.warna ?? null, kg: 0n }
    ada.kg = ada.kg == null || i.bersih_kg == null ? null : ada.kg + persepuluh(i.bersih_kg)
    peta.set(nama, ada)
  }
  return [...peta].map(([nama, x]) => ({ nama, warna: x.warna, kg: x.kg == null ? null : Number(x.kg) / 10 }))
}

export interface HariNota<T> {
  /** "YYYY-MM-DD" (Jakarta) */
  tanggal: string
  /** "Hari ini", "Kemarin", atau "Senin, 14 Des 2026" */
  judul: string
  nota: T[]
  /** Jumlah nota beli & jual aktif hari itu (Rp) */
  beli: number
  jual: number
}

/** Teks cari dipakai di sintaks filter PostgREST: karakter khusus dibuang (sama untuk sorotan di layar). */
export function teksCariAman(cari: string): string {
  return cari.replace(/[,()*%\\:"]/g, ' ').replace(/\s+/g, ' ').trim()
}

/** Hari kalender Jakarta "YYYY-MM-DD" dari waktu nota */
export function hariNota(waktu: string): string {
  return hariIniJakarta(new Date(waktu))
}

/** Nota (sudah urut terbaru dulu) dikelompokkan per hari kalender Jakarta, urutan tetap. */
export function kelompokPerHari<T extends Pick<NotaRingkas, 'tanggal' | 'jenis' | 'status' | 'total'>>(
  daftar: T[],
  sekarang: Date = new Date(),
): HariNota<T>[] {
  const hariIni = hariIniJakarta(sekarang)
  const kemarin = geserHari(hariIni, -1)
  const hasil: HariNota<T>[] = []
  for (const n of daftar) {
    const tgl = hariNota(n.tanggal)
    let h = hasil[hasil.length - 1]
    if (!h || h.tanggal !== tgl) {
      const nama = tanggalPendekDari(tgl)
      h = { tanggal: tgl, judul: tgl === hariIni ? `Hari ini · ${nama}` : tgl === kemarin ? `Kemarin · ${nama}` : nama, nota: [], beli: 0, jual: 0 }
      hasil.push(h)
    }
    h.nota.push(n)
    if (n.status === 'aktif' && n.jenis === 'beli') h.beli += n.total
    if (n.status === 'aktif' && n.jenis === 'jual') h.jual += n.total
  }
  return hasil
}
