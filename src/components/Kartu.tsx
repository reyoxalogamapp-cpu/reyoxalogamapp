import type { ReactNode } from 'react'

interface Props {
  id: string
  judul: string
  keterangan?: ReactNode
  children: ReactNode
}

/** Satu bagian halaman dalam kartu putih berjudul. `id` dipakai tautan "Lompat ke". */
export function Kartu({ id, judul, keterangan, children }: Props) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-judul`}
      className="flex scroll-mt-4 flex-col gap-4 rounded-kartu border border-garis bg-putih p-4 shadow-tipis"
    >
      <div className="flex flex-col gap-1">
        <h2 id={`${id}-judul`} className="m-0 text-[17px] font-extrabold text-teks">
          {judul}
        </h2>
        {keterangan && <p className="m-0 text-[13px] text-teks-2">{keterangan}</p>}
      </div>
      {children}
    </section>
  )
}

/** Titik warna logam (warna dari data `barang.warna`, SPEC 8.2). */
export function TitikLogam({ warna }: { warna: string }) {
  return <span aria-hidden="true" className="inline-block size-3 shrink-0 rounded-full" style={{ background: warna }} />
}
