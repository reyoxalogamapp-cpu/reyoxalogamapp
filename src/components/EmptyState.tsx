import type { ReactNode } from 'react'

interface Props {
  judul: string
  keterangan?: ReactNode
  children?: ReactNode
}

/** Keadaan kosong yang ramah (SPEC 8.4), mis. "Belum ada barang di nota ini." */
export function EmptyState({ judul, keterangan, children }: Props) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-kartu border border-dashed border-garis-2 bg-putih px-5 py-10 text-center shadow-tipis">
      <p className="m-0 text-[16px] font-extrabold text-teks">{judul}</p>
      {keterangan && <p className="m-0 max-w-md text-[14px] text-teks-2">{keterangan}</p>}
      {children}
    </div>
  )
}
