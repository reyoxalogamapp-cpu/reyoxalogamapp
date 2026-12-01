import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Ikon } from '../../components/Ikon'
import { IsiHalaman } from '../../components/IsiHalaman'
import { PageHeader } from '../../components/PageHeader'

/**
 * Kerangka sub-halaman Pengaturan: judul (HP: tombol kembali di header hitam;
 * tablet/desktop: tautan "Pengaturan"), keterangan singkat, lalu isi dalam satu kartu.
 */
export function HalamanPengaturan({
  judul,
  keterangan,
  children,
}: {
  judul: string
  keterangan?: ReactNode
  children: ReactNode
}) {
  return (
    <>
      <PageHeader judul={judul} kembali="/pengaturan" />
      <IsiHalaman>
        <div className="flex w-full max-w-2xl flex-col gap-4">
          <Link
            to="/pengaturan"
            className="hidden min-h-11 items-center gap-1 self-start rounded-tombol pr-2 text-[14px] font-semibold text-teks-2 no-underline hover:text-teks tablet:inline-flex"
          >
            <Ikon nama="kembali" ukuran={18} tebal={2} /> Pengaturan
          </Link>
          {keterangan && <p className="m-0 text-[14px] text-teks-2">{keterangan}</p>}
          <div className="flex flex-col gap-4 rounded-kartu border border-garis bg-putih p-4 shadow-tipis">{children}</div>
        </div>
      </IsiHalaman>
    </>
  )
}
