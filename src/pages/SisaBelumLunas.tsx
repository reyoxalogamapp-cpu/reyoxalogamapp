import { Link } from 'react-router'
import { Badge } from '../components/Badge'
import { DataTerisi } from '../components/DataTerisi'
import { EmptyState } from '../components/EmptyState'
import { Ikon } from '../components/Ikon'
import { IsiHalaman } from '../components/IsiHalaman'
import { PageHeader } from '../components/PageHeader'
import { TandaBelumLunas } from '../components/TandaBelumLunas'
import { useSisaBelumLunas } from '../hooks/queries/sisa'
import { rupiah } from '../lib/format'
import type { JenisNota } from '../lib/hitung'
import { NAMA_JENIS } from '../lib/notaRingkas'
import { HARI_LAMA, JUDUL_PIHAK, kelompokkanSisa, type PihakSisa, type RingkasanSisa } from '../lib/sisa'
import { tanggalHariBulan } from '../lib/tanggal'

const SUB: Record<PihakSisa, string> = {
  pembeli: 'Piutang: uang yang akan masuk ke kas',
  penjual: 'Uang yang akan keluar dari kas',
}

/**
 * /sisa — Hutang & piutang (0012, owner & admin): sisa DP per customer, dari view `sisa_nota`.
 * Tiap nota diberi umur sejak tanggal nota; merah bila lewat HARI_LAMA hari.
 * Ketuk nota untuk mencatat pelunasan di halaman nota.
 */
export default function SisaBelumLunas() {
  const sisa = useSisaBelumLunas()
  return (
    <>
      <PageHeader judul="Hutang & piutang" sub="Nota yang belum lunas" kembali="/" />
      <IsiHalaman>
        <DataTerisi query={sisa}>
          {(baris) =>
            baris.length === 0 ? (
              <EmptyState
                judul="Semua nota sudah lunas"
                keterangan="Tidak ada hutang atau piutang. Nota yang memakai DP dan masih punya sisa akan muncul di sini."
              />
            ) : (
              <>
                <div className="grid grid-cols-1 items-start gap-3 tablet:grid-cols-2 tablet:gap-4 desktop:gap-6">
                  {(['pembeli', 'penjual'] as const).map((p) => (
                    <BagianSisa key={p} pihak={p} r={kelompokkanSisa(baris, p)} />
                  ))}
                </div>
                <p className="m-0 text-[12px] text-teks-2">
                  Sisa = total nota − DP − pelunasan. Umur dihitung dari tanggal nota; tanda merah = belum lunas lebih dari {HARI_LAMA}{' '}
                  hari. Ketuk nota untuk mencatat pelunasan. Nota tanpa DP sudah lunas saat disimpan.
                </p>
              </>
            )
          }
        </DataTerisi>
      </IsiHalaman>
    </>
  )
}

function BagianSisa({ pihak, r }: { pihak: PihakSisa; r: RingkasanSisa }) {
  const id = `judul-sisa-${pihak}`
  return (
    <section aria-labelledby={id} className="flex flex-col gap-1 rounded-kartu border border-garis bg-putih p-4 shadow-tipis">
      <h2 id={id} className="m-0 text-[16px] font-extrabold">
        {JUDUL_PIHAK[pihak]}
      </h2>
      <span className="text-[12px] text-teks-2">{SUB[pihak]}</span>
      <div className="mt-1 flex items-baseline justify-between gap-3">
        <span className="text-[24px] leading-tight font-extrabold tabular-nums">{rupiah(r.total)}</span>
        <span className="shrink-0 text-[13px] text-teks-2">{r.jumlahNota} nota</span>
      </div>
      {r.lama > 0 && (
        <span className="flex">
          <Badge varian="merah">
            {r.lama} nota lewat {HARI_LAMA} hari
          </Badge>
        </span>
      )}
      {r.customer.length === 0 ? (
        <p className="m-0 border-t border-garis py-3 text-[14px] text-teks-2">Tidak ada. Semua sudah lunas.</p>
      ) : (
        <ul className="m-0 mt-1 flex list-none flex-col p-0">
          {r.customer.map((c) => (
            <li key={c.customerId ?? c.nama} className="flex flex-col border-t border-garis pt-2.5 pb-1">
              <span className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate font-bold">{c.nama}</span>
                <span className="shrink-0 font-extrabold tabular-nums">{rupiah(c.total)}</span>
              </span>
              <ul className="m-0 flex list-none flex-col p-0">
                {c.nota.map((n) => (
                  <li key={`${n.nota_id}-${n.pihak}`}>
                    <Link
                      to={`/nota/${n.nota_id}`}
                      className="flex min-h-11 items-center justify-between gap-2 text-teks no-underline hover:bg-latar"
                    >
                      <span className="flex min-w-0 flex-col">
                        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="truncate text-[14px] font-semibold text-emas-tua underline underline-offset-4">{n.nomor}</span>
                          <TandaBelumLunas tanggal={n.tanggal} ringkas />
                        </span>
                        <span className="text-[12px] text-teks-2 tabular-nums">
                          {NAMA_JENIS[n.jenis as JenisNota]} · {tanggalHariBulan(n.tanggal)} · total {rupiah(n.tagihan)}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1 text-[14px] font-bold tabular-nums">
                        {rupiah(n.sisa)}
                        <Ikon nama="lanjut" ukuran={16} tebal={2} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
