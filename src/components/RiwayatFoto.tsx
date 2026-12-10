import { useState } from 'react'
import { useFotoStok, useFotoTampil, type FotoStok } from '../hooks/queries/foto'
import { PESAN_TERTAHAN, pesanGalatMuat } from '../lib/galatData'
import { namaBulan, rentangBulan, tanggalPendekDari } from '../lib/tanggal'
import { FotoKecil } from './FotoGrid'
import { GaleriFoto } from './GaleriFoto'
import { Ikon } from './Ikon'
import { Tombol } from './Tombol'

const SAMPUL = 4

/**
 * Riwayat foto stok satu bulan (SPEC 7.4, owner): per tanggal, terbaru di atas.
 * Ketuk tanggal untuk galeri ukuran penuh.
 */
export function RiwayatFoto({ bulan }: { bulan: string }) {
  const r = rentangBulan(bulan)
  const data = useFotoStok(r.tglAwal, r.tglAkhir)
  const [buka, setBuka] = useState<string | null>(null)

  const perTanggal: { tanggal: string; foto: FotoStok[] }[] = []
  for (const f of data.data ?? []) {
    const akhir = perTanggal.at(-1)
    if (akhir?.tanggal === f.tanggal) akhir.foto.push(f)
    else perTanggal.push({ tanggal: f.tanggal, foto: [f] })
  }
  const sampul = useFotoTampil(perTanggal.flatMap((g) => g.foto.slice(0, SAMPUL)))
  const petaSampul = new Map(sampul.foto.map((f) => [f.id, f]))
  const galeri = useFotoTampil(perTanggal.find((g) => g.tanggal === buka)?.foto)

  return (
    <section aria-labelledby="judul-riwayat-foto" className="flex flex-col gap-2 rounded-kartu border border-garis bg-putih p-3.5 shadow-tipis">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="judul-riwayat-foto" className="m-0 text-[15px] font-extrabold">
          Riwayat foto stok
        </h2>
        <span className="text-[12px] text-teks-2 tabular-nums">{data.isSuccess ? `${data.data.length} foto` : ''}</span>
      </div>

      {data.isPending ? (
        <p role="status" className="m-0 text-[14px] text-teks-2">
          {data.fetchStatus === 'paused' ? PESAN_TERTAHAN : 'Memuat…'}
        </p>
      ) : data.isError ? (
        <div className="flex flex-col gap-2">
          <p role="alert" className="m-0 text-[13px] font-semibold text-merah">
            {pesanGalatMuat(data.error)}
          </p>
          <Tombol varian="kedua" onClick={() => data.refetch()}>
            Coba lagi
          </Tombol>
        </div>
      ) : perTanggal.length === 0 ? (
        <p className="m-0 py-2 text-[14px] text-teks-2">Belum ada foto stok di {namaBulan(bulan)}.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {perTanggal.map((g) => (
            <li key={g.tanggal} className="border-t border-garis first:border-t-0">
              <button
                type="button"
                onClick={() => setBuka(g.tanggal)}
                className="flex min-h-11 w-full cursor-pointer items-center gap-3 border-0 bg-transparent px-0 py-2.5 text-left font-sans text-teks hover:bg-latar"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[14px] font-bold">{tanggalPendekDari(g.tanggal)}</span>
                  <span className="text-[12px] text-teks-2 tabular-nums">{g.foto.length} foto</span>
                </span>
                <span aria-hidden="true" className="flex shrink-0 gap-1.5">
                  {g.foto.slice(0, SAMPUL).map((f, n) => {
                    const t = petaSampul.get(f.id)
                    const lebih = n === SAMPUL - 1 ? g.foto.length - SAMPUL : 0
                    return (
                      <span
                        key={f.id}
                        className={`relative size-11 overflow-hidden rounded-[8px] bg-garis tablet:size-14 ${n >= 2 ? 'max-[479px]:hidden' : ''}`}
                      >
                        {t && <FotoKecil foto={t} />}
                        {lebih > 0 && (
                          <span className="absolute inset-0 flex items-center justify-center bg-hitam/55 text-[13px] font-extrabold text-putih">
                            +{lebih}
                          </span>
                        )}
                      </span>
                    )
                  })}
                </span>
                <Ikon nama="lanjut" ukuran={18} className="shrink-0 text-teks-2" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <GaleriFoto foto={galeri.foto} buka={buka ? 0 : null} onTutup={() => setBuka(null)} bisaHapus />
    </section>
  )
}
