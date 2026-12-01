/**
 * Bagikan / unduh PDF nota (SPEC 9):
 * - HP (Web Share API dengan file): lembar bagikan bawaan → pilih WhatsApp.
 * - Desktop: PDF diunduh, lalu WhatsApp Web dibuka dengan teks pesan.
 */

/** No HP Indonesia → format wa.me ("0812-3456-7890" → "6281234567890"). Tidak valid → "". */
export function nomorWa(hp: string | null | undefined): string {
  const d = (hp ?? '').replace(/\D/g, '')
  let n = d
  if (d.startsWith('0')) n = '62' + d.slice(1)
  else if (d.startsWith('8')) n = '62' + d
  return n.length >= 10 && n.length <= 15 ? n : ''
}

/** Bisa membagikan file PDF lewat Web Share API? Dicek tanpa membuat PDF dulu. */
export function bisaBagikanFile(): boolean {
  try {
    const contoh = new File([new Uint8Array(1)], 'nota.pdf', { type: 'application/pdf' })
    return typeof navigator.share === 'function' && !!navigator.canShare?.({ files: [contoh] })
  } catch {
    return false
  }
}

export function unduhFile(file: File) {
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

export function urlWa(teks: string, hp?: string | null): string {
  return `https://wa.me/${nomorWa(hp)}?text=${encodeURIComponent(teks)}`
}

export type HasilKirim = { cara: 'bagikan' } | { cara: 'batal' } | { cara: 'unduh'; nama: string }

/**
 * Kirim PDF ke WhatsApp. HP: lembar bagikan bawaan (pilih WhatsApp). Desktop: PDF diunduh
 * lalu WhatsApp Web dibuka dengan teks pesan (`hp` kosong = pilih kontak sendiri).
 * Panggil langsung dari ketukan: jendela WhatsApp dibuka sebelum PDF selesai dibuat
 * supaya tidak diblokir browser. Galat pembuatan PDF diteruskan ke pemanggil.
 */
export async function kirimPdf(buat: () => Promise<File>, teks: string, hp?: string | null): Promise<HasilKirim> {
  const lewatBagikan = bisaBagikanFile()
  const jendela = lewatBagikan ? null : window.open('', '_blank')
  try {
    const file = await buat()
    if (lewatBagikan) {
      try {
        await navigator.share({ files: [file], title: file.name, text: teks })
        return { cara: 'bagikan' }
      } catch (e) {
        if ((e as Error).name === 'AbortError') return { cara: 'batal' }
        throw e
      }
    }
    unduhFile(file)
    const url = urlWa(teks, hp)
    if (jendela) jendela.location.href = url
    else window.open(url, '_blank', 'noopener')
    return { cara: 'unduh', nama: file.name }
  } catch (e) {
    jendela?.close()
    throw e
  }
}
