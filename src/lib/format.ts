/**
 * Format & baca angka (AGENTS.md): uang = integer Rupiah, berat = 1 desimal.
 * Tampilan `Rp 1.464.000` dan `12,5 kg` (id-ID). Logika baca disalin dari mockup
 * (`kg()` / `rp()` di Nota.dc.html), dengan tambahan: titik ribuan di berat
 * ("1.250" = 1.250 kg, seperti "Aluminium 1.250 kg" di SPEC 12).
 *
 */

const MINUS = '−'
const fBulat = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })
const fKg = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const fDua = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function tanda(n: number, isi: string): string {
  return n < 0 ? MINUS + isi : isi
}

/** 1464000 → "1.464.000" */
export function angka(n: number): string {
  return tanda(n, fBulat.format(Math.abs(Math.round(n))))
}

/** 1464000 → "Rp 1.464.000"; -350233 → "−Rp 350.233" */
export function rupiah(n: number): string {
  return tanda(n, 'Rp ' + fBulat.format(Math.abs(Math.round(n))))
}

/** 257.5 → "257,5" */
export function angkaKg(n: number): string {
  return tanda(n, fKg.format(Math.abs(n)))
}

/** 257.5 → "257,5 kg" */
export function kg(n: number): string {
  return angkaKg(n) + ' kg'
}

/** HPP 120093.2 → "120.093,20" (2 desimal, hanya untuk tampilan) */
export function angkaDuaDesimal(n: number): string {
  return tanda(n, fDua.format(Math.abs(n)))
}

/** Selisih bertanda: 2.5 → "+2,5"; -2.5 → "−2,5"; 0 → "0,0" */
export function angkaKgBertanda(n: number): string {
  return n > 0 ? '+' + angkaKg(n) : angkaKg(n)
}

/** Untung/selisih bertanda: 240000 → "+240.000"; -350233 → "−350.233" */
export function angkaBertanda(n: number): string {
  return n > 0 ? '+' + angka(n) : angka(n)
}

/** 240000 → "+Rp 240.000"; -350233 → "−Rp 350.233"; 0 → "Rp 0" */
export function rupiahBertanda(n: number): string {
  return n > 0 ? '+' + rupiah(n) : rupiah(n)
}

/** HPP rata-rata → "Rp 120.093,20/kg" (SPEC 4) */
export function hppPerKg(n: number): string {
  return tanda(n, `Rp ${fDua.format(Math.abs(n))}/kg`)
}

/** Bulatkan ke 1 desimal tanpa galat pecahan biner (12,55 → 12,6). */
export function bulatKg(n: number): number {
  return Number(Math.round(Number(n + 'e1')) + 'e-1')
}

/**
 * Baca ketikan Rupiah: semua selain angka dibuang ("Rp 1.464.000" → 1464000).
 * Bagian setelah koma diabaikan ("1.464.000,50" → 1464000). Kosong → null.
 */
export function parseRp(teks: string): number | null {
  const digit = teks.split(',')[0].replace(/\D/g, '')
  if (!digit) return null
  return Number(digit.slice(0, 15))
}

/**
 * Baca ketikan berat: "12,5" / "12.5" → 12.5; "1.250" / "1.250,5" → 1250 / 1250.5.
 * Hasil dibulatkan 1 desimal. Kosong atau tidak valid → null.
 */
export function parseKg(teks: string): number | null {
  const s = teks.trim().replace(/\s+|kg$/gi, '')
  if (!s) return null
  let n: string
  if (s.includes(',')) n = s.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) n = s.replace(/\./g, '')
  else n = s
  if (!/^\d*\.?\d*$/.test(n) || n === '.') return null
  const v = Number(n)
  if (!Number.isFinite(v) || v < 0) return null
  return bulatKg(v)
}
