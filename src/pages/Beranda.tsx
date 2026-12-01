import { Link } from 'react-router'
import { Badge } from '../components/Badge'
import { DataTerisi } from '../components/DataTerisi'
import { Ikon } from '../components/Ikon'
import { LogoUsaha } from '../components/Logo'
import { StatCard } from '../components/StatCard'
import { TitikLogam } from '../components/TitikLogam'
import { useBarang } from '../hooks/queries/barang'
import { useNotaHariIni, useNotaTerakhir } from '../hooks/queries/nota'
import { usePengaturan } from '../hooks/queries/pengaturan'
import { usePeran } from '../hooks/usePeran'
import { angka, angkaBertanda, kg, rupiah } from '../lib/format'
import type { JenisNota } from '../lib/hitung'
import { NAMA_JENIS, namaCustomer, namaLogam } from '../lib/notaRingkas'
import { tanggalPanjang, tanggalPendek } from '../lib/tanggal'

/**
 * / — Beranda (SPEC 7, papan Main): beli & jual hari ini, tombol Nota Beli / Nota Jual /
 * Transaksi Langsung, stok gudang, dan 5 nota terakhir (untung langsung khusus owner).
 */
export default function Beranda() {
  const owner = usePeran() === 'owner'
  const hariIni = useNotaHariIni()
  const barang = useBarang()
  const terakhir = useNotaTerakhir()
  const namaUsaha = usePengaturan().data?.nama_usaha?.trim()

  const nilai = (rp: number | undefined) => (rp == null ? '…' : rupiah(rp))
  const berat = (b: number | undefined) => (b == null ? '' : kg(b))
  const h = hariIni.data

  return (
    <>
      {/* HP: header hitam dengan logo, tanggal, dan beli/jual hari ini (papan Main) */}
      <header className="area-gelap border-b-[3px] border-emas-garis bg-hitam px-5 pt-[26px] pb-[52px] tablet:hidden">
        <div className="flex items-center gap-3">
          <LogoUsaha ukuran={52} hiasan />
          <div className="flex min-w-0 flex-1 flex-col">
            <h1 className="m-0 truncate text-[16px] font-extrabold text-putih">{namaUsaha || 'Reyoxa Logam'}</h1>
            <span className="text-[12px] text-krem-garis">{tanggalPendek()}</span>
          </div>
          <Link to="/pengaturan" aria-label="Pengaturan" className="flex size-11 shrink-0 items-center justify-center rounded-tombol text-krem-garis">
            <Ikon nama="pengaturan" />
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2.5 tabular-nums">
          {(
            [
              ['Beli hari ini', h?.beli],
              ['Jual hari ini', h?.jual],
            ] as const
          ).map(([label, x]) => (
            <div key={label} className="flex min-w-0 flex-col gap-0.5">
              <span className="text-[12px] text-krem-garis">{label}</span>
              <span className="truncate text-[18px] font-extrabold text-putih">{nilai(x?.rp)}</span>
              <span className="text-[12px] text-krem-garis">{berat(x?.kg)}</span>
            </div>
          ))}
        </div>
      </header>

      {/* Tablet/desktop */}
      <header className="hidden flex-col gap-0.5 px-5 pt-[18px] tablet:flex desktop:px-9 desktop:pt-7">
        <span className="text-[13px] text-teks-2">{tanggalPanjang()}</span>
        <h1 className="m-0 text-[24px] leading-tight font-extrabold text-hitam desktop:text-[28px]">Beranda</h1>
      </header>

      <div className="-mt-8 flex flex-col gap-3.5 px-4 pb-5 tablet:mt-0 tablet:px-5 tablet:pt-4 desktop:gap-[18px] desktop:px-9 desktop:pt-5">
        <div className="hidden grid-cols-2 gap-3 tablet:grid">
          <StatCard label="Beli hari ini" nilai={nilai(h?.beli.rp)} keterangan={berat(h?.beli.kg)} />
          <StatCard label="Jual hari ini" nilai={nilai(h?.jual.rp)} keterangan={berat(h?.jual.kg)} />
        </div>

        <div role="group" aria-label="Tulis nota" className="grid grid-cols-2 gap-2.5 desktop:grid-cols-3">
          <Link
            to="/nota/baru?jenis=beli"
            className="flex h-16 items-center justify-center gap-2 rounded-kartu bg-emas-gradasi text-[16px] font-extrabold text-hitam no-underline shadow-tipis"
          >
            <Ikon nama="tambah" tebal={2.2} />
            Nota Beli
          </Link>
          <Link
            to="/nota/baru?jenis=jual"
            className="flex h-16 items-center justify-center gap-2 rounded-kartu border-2 border-hitam bg-putih text-[16px] font-extrabold text-hitam no-underline"
          >
            <Ikon nama="tambah" tebal={2.2} />
            Nota Jual
          </Link>
          <Link
            to="/nota/baru?jenis=langsung"
            className="col-span-2 flex min-h-14 flex-wrap items-center justify-center gap-x-2 rounded-kartu border border-krem-garis bg-krem px-3 py-2 text-[15px] font-extrabold text-emas-gelap no-underline desktop:col-span-1 desktop:h-16"
          >
            <Ikon nama="tukar" tebal={2} />
            Transaksi Langsung
            <span className="text-[12px] font-semibold">(beli &amp; jual sekaligus)</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 items-start gap-3.5 tablet:grid-cols-2 tablet:gap-4 desktop:gap-6">
          {/* Stok gudang */}
          <section aria-labelledby="judul-stok" className="flex flex-col gap-1 rounded-kartu border border-garis bg-putih p-4 shadow-tipis">
            <div className="flex items-center justify-between gap-2">
              <h2 id="judul-stok" className="m-0 text-[16px] font-extrabold">
                Stok gudang
              </h2>
              <Link to="/audit" className="inline-flex min-h-11 items-center text-[13px] font-bold text-emas-tua underline underline-offset-4">
                Audit stok
              </Link>
            </div>
            <DataTerisi query={barang}>
              {(semua) => {
                const tampil = semua.filter((b) => b.aktif || b.stok_kg !== 0)
                return tampil.length === 0 ? (
                  <p className="m-0 border-t border-garis py-3 text-[14px] text-teks-2">Belum ada jenis logam.</p>
                ) : (
                  <ul className="m-0 flex list-none flex-col p-0">
                    {tampil.map((b) => (
                      <li key={b.id} className="flex items-center justify-between gap-3 border-t border-garis py-2.5">
                        <span className="flex min-w-0 items-center gap-2.5">
                          <TitikLogam warna={b.warna} />
                          <span className="truncate font-semibold">{b.nama}</span>
                        </span>
                        <span className="shrink-0 font-extrabold tabular-nums">{kg(b.stok_kg)}</span>
                      </li>
                    ))}
                  </ul>
                )
              }}
            </DataTerisi>
            <p className="m-0 mt-1.5 text-[12px] text-teks-2">Stok bertambah otomatis dari nota beli dan berkurang dari nota jual.</p>
          </section>

          {/* Nota terakhir */}
          <section aria-labelledby="judul-terakhir" className="flex flex-col gap-1 rounded-kartu border border-garis bg-putih p-4 shadow-tipis">
            <h2 id="judul-terakhir" className="m-0 mb-1.5 text-[16px] font-extrabold">
              Nota terakhir
            </h2>
            <DataTerisi query={terakhir}>
              {(daftar) =>
                daftar.length === 0 ? (
                  <p className="m-0 border-t border-garis py-3 text-[14px] text-teks-2">Belum ada nota. Ketuk Nota Beli untuk mulai.</p>
                ) : (
                  <ul className="m-0 flex list-none flex-col p-0">
                    {daftar.map((n) => {
                      const batal = n.status === 'batal'
                      const untung = owner && n.jenis === 'langsung' && !batal
                      return (
                        <li key={n.id} className="border-t border-garis">
                          <Link
                            to={`/nota/${n.id}`}
                            className="flex min-h-11 items-center justify-between gap-2.5 py-2.5 text-teks no-underline hover:bg-latar"
                          >
                            <span className="flex min-w-0 flex-col">
                              <span className="flex min-w-0 items-center gap-2">
                                <span className="truncate font-bold">
                                  {n.nomor} · {namaCustomer(n)}
                                </span>
                                {batal && <Badge varian="merah">Dibatalkan</Badge>}
                              </span>
                              <span className="truncate text-[12px] text-teks-2 tabular-nums">
                                {NAMA_JENIS[n.jenis as JenisNota]} · {namaLogam(n)} · {kg(n.total_berat)}
                              </span>
                            </span>
                            <span
                              className={`shrink-0 font-extrabold tabular-nums ${
                                batal ? 'text-teks-2 line-through' : untung ? (n.untung < 0 ? 'text-merah' : 'text-hijau') : ''
                              }`}
                            >
                              {untung ? angkaBertanda(n.untung) : angka(n.total)}
                            </span>
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                )
              }
            </DataTerisi>
            <Link
              to="/nota"
              className="mt-1 inline-flex min-h-11 items-center gap-1 self-start text-[13px] font-bold text-emas-tua underline underline-offset-4"
            >
              Lihat semua nota
              <Ikon nama="lanjut" ukuran={16} tebal={2} />
            </Link>
          </section>
        </div>
      </div>
    </>
  )
}
