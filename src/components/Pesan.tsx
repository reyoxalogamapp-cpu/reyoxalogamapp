import { useState, type ReactNode } from 'react'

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

export interface IsiPesan {
  varian: Varian
  teks: string
}

/** Satu pesan hasil simpan per bagian form: `pesan` untuk ditampilkan, `atur(null)` untuk menghapus. */
export function usePesan() {
  const [pesan, atur] = useState<IsiPesan | null>(null)
  return {
    pesan,
    atur,
    sukses: (teks: string) => atur({ varian: 'sukses', teks }),
    galat: (teks: string) => atur({ varian: 'galat', teks }),
    tampil: pesan ? <Pesan varian={pesan.varian}>{pesan.teks}</Pesan> : null,
  }
}
