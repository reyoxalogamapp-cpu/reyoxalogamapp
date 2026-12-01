/**
 * seed.sql mengisi alamat & WA dengan teks contoh dalam kurung siku
 * ("[Alamat lengkap usaha]", "[Nomor WA]"). Teks seperti itu dianggap belum diisi.
 */
export function tanpaContoh(teks: string): string {
  return /^\[.*\]$/.test(teks.trim()) ? '' : teks
}
