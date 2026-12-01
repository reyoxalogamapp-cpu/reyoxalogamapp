/**
 * Siapkan logo untuk diunggah (SPEC 5.4: `aset/logo-<timestamp>.png`, maks. 1 MB).
 * Gambar diperkecil ke sisi terpanjang 512 px dan disimpan sebagai PNG, supaya
 * ringan di HP dan bisa dipakai jsPDF (yang tidak mendukung WebP) di Fase 6.
 */
export const LOGO_MAKS_BYTE = 1024 * 1024
const MASUKAN_MAKS_BYTE = 10 * 1024 * 1024
const SISI_MAKS = 512
const JENIS_DITERIMA = ['image/png', 'image/jpeg', 'image/webp']

export class GalatLogo extends Error {}

export async function siapkanLogo(file: File): Promise<Blob> {
  if (!JENIS_DITERIMA.includes(file.type)) throw new GalatLogo('Pilih gambar PNG, JPG, atau WebP.')
  if (file.size > MASUKAN_MAKS_BYTE) throw new GalatLogo('Gambar terlalu besar (maks. 10 MB).')

  const gambar = await createImageBitmap(file).catch(() => {
    throw new GalatLogo('Gambar tidak bisa dibaca. Coba file lain.')
  })
  const skala = Math.min(1, SISI_MAKS / Math.max(gambar.width, gambar.height))
  const lebar = Math.max(1, Math.round(gambar.width * skala))
  const tinggi = Math.max(1, Math.round(gambar.height * skala))

  const kanvas = document.createElement('canvas')
  kanvas.width = lebar
  kanvas.height = tinggi
  const ctx = kanvas.getContext('2d')
  if (!ctx) throw new GalatLogo('Browser ini tidak bisa mengolah gambar.')
  ctx.drawImage(gambar, 0, 0, lebar, tinggi)
  gambar.close()

  const blob = await new Promise<Blob | null>((ok) => kanvas.toBlob(ok, 'image/png'))
  if (!blob) throw new GalatLogo('Gambar tidak bisa diolah. Coba file lain.')
  if (blob.size > LOGO_MAKS_BYTE) throw new GalatLogo('Logo masih lebih dari 1 MB setelah diperkecil. Coba gambar yang lebih sederhana.')
  return blob
}

/** "…/storage/v1/object/public/aset/logo-123.png" → "logo-123.png" (null bila bukan file bucket aset). */
export function pathLogoDariUrl(url: string | null | undefined): string | null {
  const m = url?.match(/\/storage\/v1\/object\/public\/aset\/(.+)$/)
  return m ? decodeURIComponent(m[1]) : null
}
