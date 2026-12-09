import { Link } from 'react-router'
import { DataTerisi } from '../components/DataTerisi'
import { EmptyState } from '../components/EmptyState'
import { Ikon } from '../components/Ikon'
import { IsiHalaman } from '../components/IsiHalaman'
import { PageHeader } from '../components/PageHeader'
import { kelasTombol } from '../components/Tombol'
import { useSaldoCustomer } from '../hooks/queries/saldo'
import { rupiah } from '../lib/format'
import { ARTI_SALDO, kelompokkanSaldo, NAMA_SALDO, type BarisSaldo, type PihakSaldo } from '../lib/saldo'

const TOMBOL_CATAT: Record<PihakSaldo, string> = {
  pembeli: '+ Saldo pembeli',
  penjual: '+ Saldo ke penjual',
}

/**
 * /saldo — Saldo customer (0013, owner & admin): saldo pembeli (titipan) dan saldo saya di penjual,
 * dari view `saldo_customer`. Ketuk customer untuk riwayat, tambah, atau kembalikan saldo.
 */
export default function SaldoCustomer() {
  const saldo = useSaldoCustomer()
  return (
    <>
      <PageHeader judul="Saldo customer" sub="Titipan pembeli & saldo di penjual" kembali="/" />
      <IsiHalaman>
        <div className="grid grid-cols-2 gap-2.5 tablet:max-w-xl">
          {(['pembeli', 'penjual'] as const).map((p) => (
            <Link key={p} to={`/saldo/catat?pihak=${p}`} className={kelasTombol('kedua', 'text-[15px]')}>
              {TOMBOL_CATAT[p]}
            </Link>
          ))}
        </div>
        <DataTerisi query={saldo}>
          {(baris) =>
            baris.length === 0 ? (
              <EmptyState
                judul="Belum ada saldo"
                keterangan="Catat uang yang dititipkan pembeli, atau uang yang Anda berikan lebih dulu ke penjual. Saldo bisa dipakai memotong nota."
              />
            ) : (
              <>
                <div className="grid grid-cols-1 items-start gap-3 tablet:grid-cols-2 tablet:gap-4 desktop:gap-6">
                  {(['pembeli', 'penjual'] as const).map((p) => (
                    <BagianSaldo key={p} pihak={p} baris={baris} />
                  ))}
                </div>
                <p className="m-0 text-[12px] text-teks-2">
                  Saldo dipakai saat menulis nota (isian "Potong dari saldo") atau saat melunasi sisa DP di halaman nota. Di nota cetak,
                  potongan saldo tertulis sebagai DP.
                </p>
              </>
            )
          }
        </DataTerisi>
      </IsiHalaman>
    </>
  )
}

function BagianSaldo({ pihak, baris }: { pihak: PihakSaldo; baris: BarisSaldo[] }) {
  const r = kelompokkanSaldo(baris, pihak)
  const habis = baris.filter((b) => b.pihak === pihak && b.saldo <= 0)
  const id = `judul-saldo-${pihak}`
  return (
    <section aria-labelledby={id} className="flex flex-col gap-1 rounded-kartu border border-garis bg-putih p-4 shadow-tipis">
      <h2 id={id} className="m-0 text-[16px] font-extrabold">
        {NAMA_SALDO[pihak]}
      </h2>
      <span className="text-[12px] text-teks-2">{ARTI_SALDO[pihak]}</span>
      <div className="mt-1 flex items-baseline justify-between gap-3">
        <span className="text-[24px] leading-tight font-extrabold tabular-nums">{rupiah(r.total)}</span>
        <span className="shrink-0 text-[13px] text-teks-2">{r.customer.length} customer</span>
      </div>
      {r.customer.length === 0 ? (
        <p className="m-0 border-t border-garis py-3 text-[14px] text-teks-2">Tidak ada saldo.</p>
      ) : (
        <ul className="m-0 mt-1 flex list-none flex-col p-0">
          {r.customer.map((c) => (
            <li key={c.customer_id} className="border-t border-garis">
              <Link
                to={`/saldo/${pihak}/${c.customer_id}`}
                className="flex min-h-12 items-center justify-between gap-2 text-teks no-underline hover:bg-latar"
              >
                <span className="min-w-0 truncate font-bold">{c.customer_nama ?? '—'}</span>
                <span className="flex shrink-0 items-center gap-1 font-extrabold tabular-nums">
                  {rupiah(c.saldo)}
                  <Ikon nama="lanjut" ukuran={16} tebal={2} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {habis.length > 0 && (
        <p className="m-0 border-t border-garis pt-2.5 text-[12px] text-teks-2">
          Saldo sudah habis:{' '}
          {habis.map((c, i) => (
            <span key={c.customer_id}>
              {i > 0 && ', '}
              <Link to={`/saldo/${pihak}/${c.customer_id}`} className="inline-flex min-h-11 items-center font-semibold text-emas-tua underline underline-offset-4">
                {c.customer_nama ?? '—'}
              </Link>
            </span>
          ))}
        </p>
      )}
    </section>
  )
}
