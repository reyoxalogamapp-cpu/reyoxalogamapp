/** Semua tanggal di layar memakai zona Asia/Jakarta (SPEC Bagian 1). */
export const ZONA_WAKTU = 'Asia/Jakarta'

const pendek = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: ZONA_WAKTU,
})

const panjang = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: ZONA_WAKTU,
})

/** "Minggu, 29 Nov 2026" — header HP */
export function tanggalPendek(d: Date = new Date()): string {
  return pendek.format(d)
}

/** "Minggu, 29 November 2026" — header desktop */
export function tanggalPanjang(d: Date = new Date()): string {
  return panjang.format(d)
}
