import { useHitungNaik } from '../hooks/useHitungNaik'

/**
 * Angka yang menghitung naik ke nilainya (Beranda). Pembaca layar hanya mendengar angka akhir.
 * `desimal` = 1 untuk berat (kg), 0 untuk Rupiah.
 */
export function AngkaNaik({ nilai, format, desimal = 0 }: { nilai: number; format: (n: number) => string; desimal?: 0 | 1 }) {
  const v = useHitungNaik(nilai)
  const kali = desimal ? 10 : 1
  return (
    <>
      <span aria-hidden="true">{format(Math.round(v * kali) / kali)}</span>
      <span className="sr-only">{format(nilai)}</span>
    </>
  )
}
