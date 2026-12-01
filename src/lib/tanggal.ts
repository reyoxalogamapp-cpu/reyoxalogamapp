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

const tanpaHari = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: ZONA_WAKTU,
})

/** Kolom `date` dari database: "2026-11-30" → "30 November 2026". */
export function tanggalPanjangDari(isoTanggal: string): string {
  // Jam 12 siang UTC = tanggal yang sama di Jakarta (UTC+7), tidak bergeser hari.
  return tanpaHari.format(new Date(isoTanggal + 'T12:00:00Z'))
}

/** Tanggal hari ini di Jakarta, format "YYYY-MM-DD" (untuk <input type="date">). */
export function hariIniJakarta(d: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONA_WAKTU }).format(d)
}
