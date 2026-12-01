import type { ReactNode } from 'react'

type Varian = 'hijau' | 'merah' | 'abu' | 'emas'

const GAYA: Record<Varian, string> = {
  hijau: 'bg-hijau-bg text-hijau',
  merah: 'bg-merah-bg text-merah',
  abu: 'bg-latar text-teks-2 border border-garis',
  emas: 'bg-krem text-emas-gelap',
}

/** Label kecil (SPEC 8.4 `Badge`: hijau/merah/abu/emas). */
export function Badge({ varian, children }: { varian: Varian; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-bold whitespace-nowrap ${GAYA[varian]}`}>
      {children}
    </span>
  )
}
