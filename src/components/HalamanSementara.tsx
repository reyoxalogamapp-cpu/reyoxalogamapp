import type { ReactNode } from 'react'
import { EmptyState } from './EmptyState'
import { IsiHalaman } from './IsiHalaman'
import { PageHeader } from './PageHeader'

interface Props {
  judul: string
  sub?: string
  kembali?: string
  beranda?: boolean
  /** Fase (SPEC Bagian 13) yang akan mengisi halaman ini */
  fase: number
  isi: ReactNode
}

/** Penanda halaman yang belum dibuat. Diganti isi asli pada fase masing-masing. */
export function HalamanSementara({ judul, sub, kembali, beranda, fase, isi }: Props) {
  return (
    <>
      <PageHeader judul={judul} sub={sub} kembali={kembali} beranda={beranda} />
      <IsiHalaman>
        <EmptyState judul="Halaman ini masih kosong" keterangan={<>Isinya dibuat pada Fase {fase}: {isi}</>} />
      </IsiHalaman>
    </>
  )
}
