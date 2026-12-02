import type { ReactNode } from 'react'

interface Props {
  label: string
  nilai: ReactNode
  keterangan?: ReactNode
  /** Kartu di dalam header hitam HP (papan Audit) */
  gelap?: boolean
  /** Warna angka di kartu terang */
  nada?: 'merah' | 'hijau'
  /** 'sedang' = angka 17 px untuk kartu 2 kolom di HP (papan Laporan) */
  ukuran?: 'besar' | 'sedang'
  /** Isi tambahan di bawah keterangan (mis. grafik mini) */
  tambahan?: ReactNode
}

/** Kartu angka ringkasan (SPEC 8.4 `StatCard`). */
export function StatCard({ label, nilai, keterangan, gelap = false, nada, ukuran = 'besar', tambahan }: Props) {
  if (gelap)
    return (
      <div className="flex min-w-0 flex-col rounded-tombol bg-hitam-2 px-3 py-2.5">
        <span className="text-[12px] text-krem-garis">{label}</span>
        <span className="truncate text-[20px] leading-tight font-extrabold text-putih">{nilai}</span>
        {keterangan && <span className="text-[12px] text-krem-garis">{keterangan}</span>}
      </div>
    )
  const warna = nada === 'merah' ? 'text-merah' : nada === 'hijau' ? 'text-hijau' : 'text-teks'
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-kartu border border-garis bg-putih px-4 py-3.5 shadow-tipis">
      <span className="text-[13px] font-semibold text-teks-2">{label}</span>
      <span
        className={`truncate leading-tight font-extrabold ${ukuran === 'sedang' ? 'text-[17px] tablet:text-[20px]' : 'text-[24px] desktop:text-[26px]'} ${warna}`}
      >{nilai}</span>
      {keterangan && <span className="text-[12px] text-teks-2">{keterangan}</span>}
      {tambahan}
    </div>
  )
}
