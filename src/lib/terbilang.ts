/**
 * Terbilang Rupiah (SPEC 9): 2.189.000 → "Dua juta seratus delapan puluh sembilan ribu rupiah".
 * Aturan bahasa Indonesia: sepuluh, sebelas, seratus, seribu; "satu juta", "satu miliar".
 */

const SATUAN = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas']

/** 0–999 → kata-kata (kosong untuk 0). */
function ratusan(n: number): string {
  if (n < 12) return SATUAN[n]
  if (n < 20) return `${SATUAN[n - 10]} belas`
  if (n < 100) {
    const sisa = n % 10
    return `${SATUAN[Math.floor(n / 10)]} puluh${sisa ? ' ' + SATUAN[sisa] : ''}`
  }
  const sisa = n % 100
  const depan = n < 200 ? 'seratus' : `${SATUAN[Math.floor(n / 100)]} ratus`
  return sisa ? `${depan} ${ratusan(sisa)}` : depan
}

const TINGKAT: [number, string][] = [
  [1e12, 'triliun'],
  [1e9, 'miliar'],
  [1e6, 'juta'],
  [1e3, 'ribu'],
]

/** Kata-kata untuk bilangan bulat ≥ 0 (tanpa "rupiah", huruf kecil). 0 → "nol". */
export function ejaAngka(n: number): string {
  let sisa = Math.floor(Math.abs(n))
  if (sisa === 0) return 'nol'
  const bagian: string[] = []
  for (const [nilai, nama] of TINGKAT) {
    const kelompok = Math.floor(sisa / nilai)
    if (kelompok > 0) {
      bagian.push(nilai === 1e3 && kelompok === 1 ? 'seribu' : `${ejaAngka(kelompok)} ${nama}`)
      sisa -= kelompok * nilai
    }
  }
  if (sisa > 0) bagian.push(ratusan(sisa))
  return bagian.join(' ')
}

/** Terbilang Rupiah, huruf pertama kapital. Negatif → "Minus …". */
export function terbilang(rupiah: number): string {
  const n = Math.round(rupiah)
  const kata = `${n < 0 ? 'minus ' : ''}${ejaAngka(n)} rupiah`
  return kata.charAt(0).toUpperCase() + kata.slice(1)
}
