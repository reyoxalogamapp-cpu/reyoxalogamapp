import { useEffect, useRef, useState } from 'react'
import { useGerakDikurangi } from './useMediaQuery'

/**
 * Angka yang "menghitung" ke nilai tujuan (Beranda): dari 0 saat pertama tampil, lalu dari angka
 * sebelumnya setiap kali nilainya berubah. Melambat di akhir (ease-out). Pengguna yang memilih
 * "kurangi gerakan" langsung melihat angka akhir.
 */
export function useHitungNaik(tujuan: number, durasi = 1100): number {
  const kurangi = useGerakDikurangi()
  const [nilai, setNilai] = useState(() => (kurangi ? tujuan : 0))
  const sekarang = useRef(nilai)

  useEffect(() => {
    if (kurangi) {
      sekarang.current = tujuan
      setNilai(tujuan)
      return
    }
    const dari = sekarang.current
    if (dari === tujuan) return
    const mulai = performance.now()
    let id = 0
    const langkah = (t: number) => {
      const p = Math.min(1, (t - mulai) / durasi)
      const v = p < 1 ? dari + (tujuan - dari) * (1 - Math.pow(1 - p, 4)) : tujuan
      sekarang.current = v
      setNilai(v)
      if (p < 1) id = requestAnimationFrame(langkah)
    }
    id = requestAnimationFrame(langkah)
    return () => cancelAnimationFrame(id)
  }, [tujuan, durasi, kurangi])

  return nilai
}
