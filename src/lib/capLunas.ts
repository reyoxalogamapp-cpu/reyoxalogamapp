/**
 * Ukuran cap LUNAS dalam milimeter kertas A4, dipakai bersama oleh cap di layar
 * (components/CapLunas.tsx) dan cap di PDF (lib/pdf/notaPdf.ts) supaya keduanya sama.
 * `miring` = derajat, berlawanan arah jarum jam.
 */
export const CAP = { lebar: 54, tinggi: 22, miring: 7 } as const

/**
 * Isi cap dalam koordinat viewBox (mm, 0..lebar × 0..tinggi): bingkai luar & dalam,
 * "LUNAS", tanggal, dan dua garis pendek di kiri-kanan tanggal.
 */
export const ISI_CAP = {
  luar: { tepi: 0.6, sudut: 3, tebal: 1.2 },
  dalam: { tepi: 2.2, sudut: 1.9, tebal: 0.4 },
  lunas: { y: 13.3, ukuran: 10.5, jarak: 1.5 },
  tanggal: { y: 18, ukuran: 3.4, jarak: 0.5 },
  garis: { y: 16.9, kiri: [5.5, 12], kanan: [42, 48.5], tebal: 0.4 },
} as const

/** Jarak pusat cap di bawah garis dasar tulisan "Hormat kami," (mm) */
export const TURUN_CAP = 15
