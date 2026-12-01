/**
 * Rumus SPEC Bagian 4 untuk pratinjau di layar. Database tetap sumber kebenaran.
 * Fase 3 baru butuh nilai stok awal; Fase 4 melengkapi rumus lainnya.
 */

/**
 * round(kg × harga) dengan aritmetika bilangan bulat (kg disimpan 1 desimal),
 * sama dengan `round(p_kg * p_hpp)` di set_saldo_awal / `round(bersih * harga)` di simpan_nota.
 * Contoh: 245,5 kg × 120.000 = 29.460.000; 12,0 × 122.000 = 1.464.000.
 */
export function kaliKgHarga(kg: number, harga: number): number {
  const kgPerSepuluh = Math.round(kg * 10)
  return Math.round((kgPerSepuluh * harga) / 10)
}
