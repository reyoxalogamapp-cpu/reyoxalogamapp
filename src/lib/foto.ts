import { pesanGalatData, PESAN_TANPA_IZIN, type GalatData } from './galatData'
import { PESAN_KONEKSI } from './pesanAuth'

/**
 * Foto stok harian (SPEC 5.4): dikompres di HP sebelum diunggah.
 * - Foto besar: sisi terpanjang 1600 px, JPEG 0,7 (±200–300 KB), wajib < 400 KB (skenario 13).
 *   Bila masih terlalu besar, kualitas lalu ukuran diturunkan bertahap.
 * - Foto kecil (gambar mini untuk grid): sisi terpanjang 360 px, disimpan di samping foto besar
 *   sebagai `<uuid>_kecil.jpg`, supaya grid dan riwayat foto hemat kuota internet.
 */

/** Batas ukuran foto besar (byte). Bucket `foto-stok` juga menolak di atas 400 KiB. */
export const BATAS_FOTO = 400_000
export const SISI_KECIL = 360

export const LANGKAH_KOMPRES: readonly { sisi: number; kualitas: number }[] = [
  { sisi: 1600, kualitas: 0.7 },
  { sisi: 1600, kualitas: 0.6 },
  { sisi: 1400, kualitas: 0.55 },
  { sisi: 1200, kualitas: 0.5 },
  { sisi: 1000, kualitas: 0.5 },
  { sisi: 800, kualitas: 0.5 },
]

export class GalatFoto extends Error {}

/** Ukuran baru dengan sisi terpanjang ≤ `maks` (tidak pernah diperbesar). */
export function ukuranTarget(lebar: number, tinggi: number, maks: number): { lebar: number; tinggi: number } {
  const skala = Math.min(1, maks / Math.max(lebar, tinggi))
  return { lebar: Math.max(1, Math.round(lebar * skala)), tinggi: Math.max(1, Math.round(tinggi * skala)) }
}

/** Path di bucket: `2026-11-29/<uuid>.jpg` (SPEC 5.4). */
export function pathFoto(tanggal: string, id: string): string {
  return `${tanggal}/${id}.jpg`
}

/** `2026-11-29/<uuid>.jpg` → `2026-11-29/<uuid>_kecil.jpg` */
export function pathKecil(path: string): string {
  return path.replace(/\.jpg$/i, '_kecil.jpg')
}

interface Gambar {
  sumber: CanvasImageSource
  lebar: number
  tinggi: number
  tutup: () => void
}

async function bacaGambar(file: Blob): Promise<Gambar> {
  if (typeof createImageBitmap === 'function') {
    try {
      // Arah foto dari kamera (EXIF) ikut diterapkan
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
      return { sumber: bmp, lebar: bmp.width, tinggi: bmp.height, tutup: () => bmp.close() }
    } catch {
      // coba cara kedua di bawah
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return { sumber: img, lebar: img.naturalWidth, tinggi: img.naturalHeight, tutup: () => URL.revokeObjectURL(url) }
  } catch {
    URL.revokeObjectURL(url)
    throw new GalatFoto('Foto tidak bisa dibaca. Coba ambil ulang.')
  }
}

function keJpeg(g: Gambar, sisi: number, kualitas: number): Promise<Blob> {
  const u = ukuranTarget(g.lebar, g.tinggi, sisi)
  const kanvas = document.createElement('canvas')
  kanvas.width = u.lebar
  kanvas.height = u.tinggi
  const ctx = kanvas.getContext('2d')
  if (!ctx) throw new GalatFoto('Foto gagal diproses di HP ini.')
  // Gambar transparan (PNG) diberi latar putih, bukan hitam
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, u.lebar, u.tinggi)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(g.sumber, 0, 0, u.lebar, u.tinggi)
  return new Promise((selesai, gagal) =>
    kanvas.toBlob(
      (b) => {
        kanvas.width = 0 // lepaskan memori kanvas (penting di HP)
        kanvas.height = 0
        if (b) selesai(b)
        else gagal(new GalatFoto('Foto gagal diproses. Coba lagi.'))
      },
      'image/jpeg',
      kualitas,
    ),
  )
}

/** Kompres foto kamera menjadi foto besar (< 400 KB) dan foto kecil untuk grid. */
export async function kompresFoto(file: Blob): Promise<{ besar: Blob; kecil: Blob }> {
  if (file.type && !file.type.startsWith('image/')) throw new GalatFoto('File ini bukan foto.')
  const g = await bacaGambar(file)
  try {
    let besar: Blob | null = null
    for (const l of LANGKAH_KOMPRES) {
      const b = await keJpeg(g, l.sisi, l.kualitas)
      if (b.size < BATAS_FOTO) {
        besar = b
        break
      }
    }
    if (!besar) throw new GalatFoto('Foto terlalu besar. Coba ambil ulang.')
    const kecil = await keJpeg(g, SISI_KECIL, 0.7)
    return { besar, kecil }
  } finally {
    g.tutup()
  }
}

/** Pesan galat unggah/hapus foto dalam Bahasa Indonesia. */
export function pesanGalatFoto(galat: unknown): string {
  if (galat instanceof GalatFoto) return galat.message
  const g = (galat && typeof galat === 'object' ? galat : {}) as GalatData
  const m = g.message ?? ''
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(m)) return PESAN_KONEKSI
  if (/maximum allowed size|too large/i.test(m) || String(g.statusCode) === '413') return 'Ukuran foto terlalu besar.'
  if (/mime type/i.test(m) || String(g.statusCode) === '415') return 'Jenis file tidak didukung. Pakai foto JPEG.'
  if (/row-level security|unauthorized/i.test(m) || String(g.statusCode) === '403') return PESAN_TANPA_IZIN
  return pesanGalatData(galat, 'Foto ini sudah tersimpan.')
}
