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

const tglNota = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: ZONA_WAKTU,
})

/** Waktu nota (timestamptz) → "29 November 2026 · 10.24" (SPEC 9, jam Jakarta). */
export function tanggalJamNota(waktu: string | Date): string {
  const b = Object.fromEntries(tglNota.formatToParts(new Date(waktu)).map((p) => [p.type, p.value]))
  return `${b.day} ${b.month} ${b.year} · ${b.hour}.${b.minute}`
}

const tglPendek = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: ZONA_WAKTU,
})

/** Waktu ringkas untuk daftar: "1 Des 2026 · 14.52" (jam Jakarta). */
export function tanggalJamPendek(waktu: string | Date): string {
  const b = Object.fromEntries(tglPendek.formatToParts(new Date(waktu)).map((p) => [p.type, p.value]))
  return `${b.day} ${b.month} ${b.year} · ${b.hour}.${b.minute}`
}

/** Tanggal hari ini di Jakarta, format "YYYY-MM-DD" (untuk <input type="date">). */
export function hariIniJakarta(d: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONA_WAKTU }).format(d)
}

/** "2026-11-29" → "Minggu, 29 Nov 2026" (kolom date dari database). */
export function tanggalPendekDari(isoTanggal: string): string {
  return pendek.format(new Date(isoTanggal + 'T12:00:00Z'))
}

const hariBulan = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: ZONA_WAKTU })

/** Waktu (timestamptz) → "29 Nov" (jam Jakarta), mis. daftar untung transaksi langsung. */
export function tanggalHariBulan(waktu: string | Date): string {
  return hariBulan.format(new Date(waktu))
}

const fJam = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: ZONA_WAKTU })

/** Waktu (timestamptz) → "14.52" (jam Jakarta). */
export function jam(waktu: string | Date): string {
  const b = Object.fromEntries(fJam.formatToParts(new Date(waktu)).map((p) => [p.type, p.value]))
  return `${b.hour}.${b.minute}`
}

// ---------------------------------------------------------------- bulan ("YYYY-MM")

/** Bulan berjalan di Jakarta: "2026-12". */
export function bulanIni(d: Date = new Date()): string {
  return hariIniJakarta(d).slice(0, 7)
}

/** Geser bulan: ("2026-12", 1) → "2027-01"; ("2027-01", -1) → "2026-12". */
export function geserBulan(bulan: string, n: number): string {
  const [y, m] = bulan.split('-').map(Number)
  const t = y * 12 + (m - 1) + n
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`
}

const fBulan = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const fBulanSaja = new Intl.DateTimeFormat('id-ID', { month: 'long', timeZone: 'UTC' })

/** "2026-11" → "November 2026" */
export function namaBulan(bulan: string): string {
  return fBulan.format(new Date(`${bulan}-15T00:00:00Z`))
}

/** "2026-11" → "November" */
export function namaBulanSaja(bulan: string): string {
  return fBulanSaja.format(new Date(`${bulan}-15T00:00:00Z`))
}

/**
 * Batas satu bulan menurut jam Jakarta, untuk filter query:
 * `awal`/`akhir` untuk kolom timestamptz (akhir tidak termasuk),
 * `tglAwal`/`tglAkhir` untuk kolom date (akhir tidak termasuk).
 */
export function rentangBulan(bulan: string): { awal: string; akhir: string; tglAwal: string; tglAkhir: string } {
  const depan = geserBulan(bulan, 1)
  return {
    awal: `${bulan}-01T00:00:00+07:00`,
    akhir: `${depan}-01T00:00:00+07:00`,
    tglAwal: `${bulan}-01`,
    tglAkhir: `${depan}-01`,
  }
}

/** Geser tanggal "YYYY-MM-DD": ("2026-11-30", 1) → "2026-12-01". */
export function geserHari(tanggal: string, n: number): string {
  const d = new Date(`${tanggal}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

const fBulanPendek = new Intl.DateTimeFormat('id-ID', { month: 'short', year: 'numeric', timeZone: 'UTC' })

/** "2026-11" → "Nov 2026" */
export function namaBulanPendek(bulan: string): string {
  return fBulanPendek.format(new Date(`${bulan}-15T00:00:00Z`))
}

/**
 * Mundur n bulan dari tanggal "YYYY-MM-DD"; hari dipotong ke akhir bulan bila perlu:
 * ("2026-12-03", 3) → "2026-09-03"; ("2026-05-31", 3) → "2026-02-28".
 */
export function mundurBulan(tanggal: string, n: number): string {
  const [y, m, d] = tanggal.split('-').map(Number)
  const t = y * 12 + (m - 1) - n
  const th = Math.floor(t / 12)
  const bl = t - th * 12
  const akhir = new Date(Date.UTC(th, bl + 1, 0)).getUTCDate()
  return `${th}-${String(bl + 1).padStart(2, '0')}-${String(Math.min(d, akhir)).padStart(2, '0')}`
}

// ---------------------------------------------------------------- cap lunas & sapaan

const fCap = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

/** Tanggal di cap LUNAS nota: "2026-12-16" → "16 DES 2026". */
export function tanggalCap(isoTanggal: string): string {
  return fCap.format(new Date(`${isoTanggal}T12:00:00Z`)).replace('.', '').toUpperCase()
}

const fJamAngka = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: ZONA_WAKTU })

/** Sapaan menurut jam Jakarta: 04–10 pagi, 11–14 siang, 15–17 sore, selebihnya malam. */
export function sapaan(d: Date = new Date()): string {
  const j = Number(fJamAngka.format(d))
  if (j >= 4 && j < 11) return 'Selamat pagi'
  if (j >= 11 && j < 15) return 'Selamat siang'
  if (j >= 15 && j < 18) return 'Selamat sore'
  return 'Selamat malam'
}
