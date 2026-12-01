import type { ReactNode } from 'react'

type Varian = 'galat' | 'info' | 'sukses'

const GAYA: Record<Varian, string> = {
  galat: 'border-merah/25 bg-merah-bg text-merah',
  info: 'border-krem-garis bg-krem text-emas-gelap',
  sukses: 'border-hijau/25 bg-hijau-bg text-hijau',
}

/** Kotak pesan singkat di dalam kartu/form. Galat dibacakan pembaca layar segera. */
export function Pesan({ varian, children }: { varian: Varian; children: ReactNode }) {
  return (
    <div
      role={varian === 'galat' ? 'alert' : 'status'}
      className={`rounded-tombol border px-3.5 py-3 text-left text-[14px] font-semibold ${GAYA[varian]}`}
    >
      {children}
    </div>
  )
}
