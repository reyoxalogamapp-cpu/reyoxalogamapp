/** Nomor halaman yang ditampilkan: selalu halaman pertama & terakhir, sekitar halaman aktif, sisanya "…". */
export function nomorHalaman(aktif: number, jumlah: number): (number | '…')[] {
  if (jumlah <= 7) return Array.from({ length: jumlah }, (_, i) => i + 1)
  const tampil = new Set([1, jumlah, aktif - 1, aktif, aktif + 1])
  // Di dekat ujung: tampilkan 5 nomor pertama/terakhir supaya jumlah tombol tetap
  if (aktif <= 4) [2, 3, 4, 5].forEach((n) => tampil.add(n))
  if (aktif >= jumlah - 3) [jumlah - 4, jumlah - 3, jumlah - 2, jumlah - 1].forEach((n) => tampil.add(n))
  const urut = [...tampil].filter((n) => n >= 1 && n <= jumlah).sort((a, b) => a - b)
  const hasil: (number | '…')[] = []
  for (const n of urut) {
    const sebelum = hasil[hasil.length - 1]
    // Satu nomor terlewat ditampilkan saja (lebih jelas daripada "…")
    if (typeof sebelum === 'number' && n - sebelum === 2) hasil.push(sebelum + 1)
    else if (typeof sebelum === 'number' && n - sebelum > 2) hasil.push('…')
    hasil.push(n)
  }
  return hasil
}

/** "51–100" untuk halaman 2 berisi 50 per halaman dari total 230 */
export function rentangBaris(halaman: number, perHalaman: number, jumlah: number): { awal: number; akhir: number } {
  const awal = Math.min((halaman - 1) * perHalaman + 1, jumlah)
  return { awal, akhir: Math.min(halaman * perHalaman, jumlah) }
}

/** Potongan teks yang cocok dengan kata cari (tanpa beda huruf besar/kecil), untuk disorot */
export function bagiSorot(teks: string, cari: string): { teks: string; cocok: boolean }[] {
  const kata = cari.trim()
  if (!kata) return [{ teks, cocok: false }]
  const kecil = teks.toLocaleLowerCase('id-ID')
  const kataKecil = kata.toLocaleLowerCase('id-ID')
  const hasil: { teks: string; cocok: boolean }[] = []
  let i = 0
  while (i < teks.length) {
    const j = kecil.indexOf(kataKecil, i)
    if (j < 0) break
    if (j > i) hasil.push({ teks: teks.slice(i, j), cocok: false })
    hasil.push({ teks: teks.slice(j, j + kata.length), cocok: true })
    i = j + kata.length
  }
  if (i < teks.length) hasil.push({ teks: teks.slice(i), cocok: false })
  return hasil.length ? hasil : [{ teks, cocok: false }]
}
