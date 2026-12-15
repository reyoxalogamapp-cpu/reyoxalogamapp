import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { AntreanNota } from '../components/AntreanNota'
import { Badge } from '../components/Badge'
import { EmptyState } from '../components/EmptyState'
import { Ikon } from '../components/Ikon'
import { Isian } from '../components/Isian'
import { IsiHalaman } from '../components/IsiHalaman'
import { PageHeader } from '../components/PageHeader'
import { Pesan } from '../components/Pesan'
import { Tombol, kelasTombol } from '../components/Tombol'
import { useDaftarNota, type FilterNota } from '../hooks/queries/nota'
import { useSisaBelumLunas } from '../hooks/queries/sisa'
import { usePeran } from '../hooks/usePeran'
import { angkaKg, rupiah } from '../lib/format'
import { PESAN_TERTAHAN, pesanGalatMuat } from '../lib/galatData'
import type { JenisNota } from '../lib/hitung'
import { tanggalJamPendek } from '../lib/tanggal'
import { NAMA_JENIS, namaCustomer, namaLogam, type NotaRingkas } from '../lib/notaRingkas'
import { belumLunas } from '../lib/sisa'
import { TandaBelumLunas } from '../components/TandaBelumLunas'

const CHIP: { nilai: JenisNota | null; teks: string }[] = [
  { nilai: null, teks: 'Semua' },
  { nilai: 'beli', teks: 'Beli' },
  { nilai: 'jual', teks: 'Jual' },
  { nilai: 'langsung', teks: 'Langsung' },
]
const TANGGAL_VALID = /^\d{4}-\d{2}-\d{2}$/

/**
 * /nota — Daftar nota (SPEC 7): filter jenis (chip), rentang tanggal, cari nomor/customer;
 * kartu di HP/tablet, tabel di desktop; 30 per halaman. Filter disimpan di alamat halaman.
 * Di atasnya: nota yang belum sampai ke server (Belum terkirim / Perlu dicek, RENCANA-TABLET 3.4).
 */
export default function DaftarNota() {
  const owner = usePeran() === 'owner'
  const navigate = useNavigate()
  const [param, setParam] = useSearchParams()
  const j = param.get('jenis')
  const filter: FilterNota = {
    jenis: j === 'beli' || j === 'jual' || j === 'langsung' ? j : null,
    dari: TANGGAL_VALID.test(param.get('dari') ?? '') ? param.get('dari') : null,
    sampai: TANGGAL_VALID.test(param.get('sampai') ?? '') ? param.get('sampai') : null,
    cari: param.get('q') ?? '',
  }
  const [teksCari, setTeksCari] = useState(filter.cari)

  function ubah(isi: Record<string, string | null>) {
    const p = new URLSearchParams(param)
    for (const [k, v] of Object.entries(isi)) v ? p.set(k, v) : p.delete(k)
    setParam(p, { replace: true })
  }

  // Cari setelah berhenti mengetik sebentar
  useEffect(() => {
    const t = setTimeout(() => {
      if (teksCari.trim() !== filter.cari) ubah({ q: teksCari.trim() || null })
    }, 350)
    return () => clearTimeout(t)
  })

  const daftar = useDaftarNota(filter)
  const semua = (daftar.data?.pages.flatMap((h) => h.baris) ?? []) as NotaRingkas[]
  const jumlah = daftar.data?.pages[0]?.jumlah ?? 0
  const adaFilter = !!(filter.jenis || filter.dari || filter.sampai || filter.cari)

  return (
    <>
      <PageHeader judul="Daftar Nota" kembali="/" />
      <IsiHalaman>
        <AntreanNota />
        <section aria-label="Saring nota" className="flex flex-col gap-3 rounded-kartu border border-garis bg-putih p-3.5 shadow-tipis">
          <div role="group" aria-label="Jenis nota" className="flex flex-wrap gap-2">
            {CHIP.map((c) => {
              const aktif = filter.jenis === c.nilai
              return (
                <button
                  key={c.teks}
                  type="button"
                  aria-pressed={aktif}
                  onClick={() => ubah({ jenis: c.nilai })}
                  className={`min-h-11 cursor-pointer rounded-full border px-4 font-sans text-[14px] ${
                    aktif ? 'border-emas bg-emas-gradasi font-bold text-hitam' : 'border-garis-2 bg-putih font-semibold text-teks hover:bg-latar'
                  }`}
                >
                  {c.teks}
                </button>
              )
            })}
          </div>
          <div className="grid gap-3 tablet:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)]">
            <div className="grid grid-cols-2 gap-3 tablet:contents">
              <Isian
                id="nota-dari"
                label="Dari tanggal"
                type="date"
                value={filter.dari ?? ''}
                max={filter.sampai ?? undefined}
                onChange={(e) => ubah({ dari: e.target.value || null })}
              />
              <Isian
                id="nota-sampai"
                label="Sampai tanggal"
                type="date"
                value={filter.sampai ?? ''}
                min={filter.dari ?? undefined}
                onChange={(e) => ubah({ sampai: e.target.value || null })}
              />
            </div>
            <Isian
              id="nota-cari"
              label="Cari nomor atau customer"
              type="search"
              placeholder="Contoh: NB-0012 atau Pak Slamet"
              autoComplete="off"
              value={teksCari}
              onChange={(e) => setTeksCari(e.target.value)}
            />
          </div>
          {adaFilter && (
            <Tombol
              varian="teks"
              className="self-start"
              onClick={() => {
                setTeksCari('')
                setParam(new URLSearchParams(), { replace: true })
              }}
            >
              Hapus semua saringan
            </Tombol>
          )}
        </section>

        {daftar.isPending && daftar.fetchStatus === 'paused' ? (
          <Pesan varian="info">{PESAN_TERTAHAN}</Pesan>
        ) : daftar.isPending ? (
          <p role="status" className="m-0 text-[14px] text-teks-2">
            Memuat…
          </p>
        ) : daftar.isError ? (
          <div className="flex flex-col gap-2">
            <Pesan varian="galat">{pesanGalatMuat(daftar.error)}</Pesan>
            <Tombol varian="kedua" onClick={() => daftar.refetch()}>
              Coba lagi
            </Tombol>
          </div>
        ) : semua.length === 0 ? (
          <EmptyState
            judul={adaFilter ? 'Tidak ada nota yang cocok' : 'Belum ada nota'}
            keterangan={adaFilter ? 'Coba ubah saringan atau kata pencarian.' : 'Nota yang disimpan akan muncul di sini.'}
          >
            {!adaFilter && (
              <Link to="/nota/baru" className={kelasTombol('utama', 'mt-2 max-w-xs')}>
                Tulis nota
              </Link>
            )}
          </EmptyState>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <p role="status" className="m-0 text-[13px] text-teks-2">
                Menampilkan {semua.length} dari {jumlah} nota
              </p>
              <LinkBelumLunas />
            </div>

            {/* HP & tablet: kartu */}
            <ul className="m-0 flex list-none flex-col gap-2 p-0 desktop:hidden">
              {semua.map((n) => {
                const batal = n.status === 'batal'
                return (
                  <li key={n.id}>
                    <Link
                      to={`/nota/${n.id}`}
                      className="flex flex-col gap-1 rounded-kartu border border-garis bg-putih p-3.5 text-teks no-underline shadow-tipis hover:border-garis-2"
                    >
                      <span className="flex items-start justify-between gap-2">
                        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                          <strong className="text-[16px] font-extrabold">{n.nomor}</strong>
                          <span className="text-[12px] font-semibold text-teks-2">{NAMA_JENIS[n.jenis as JenisNota]}</span>
                          {belumLunas(n, n.pelunasan) && <TandaBelumLunas tanggal={n.tanggal} />}
                          {batal && <Badge varian="merah">Dibatalkan</Badge>}
                        </span>
                        <strong className={`shrink-0 text-[16px] font-extrabold tabular-nums ${batal ? 'text-teks-2 line-through' : ''}`}>
                          {rupiah(n.total)}
                        </strong>
                      </span>
                      <span className="truncate text-[14px] font-semibold">{namaCustomer(n)}</span>
                      <span className="flex flex-wrap justify-between gap-x-3 text-[12px] text-teks-2 tabular-nums">
                        <span className="min-w-0 truncate">
                          {namaLogam(n)} · {angkaKg(n.total_berat)} kg
                        </span>
                        <span>{tanggalJamPendek(n.tanggal)}</span>
                      </span>
                      {owner && n.jenis === 'langsung' && !batal && (
                        <span className="text-[12px] font-bold text-hijau tabular-nums">+untung {rupiah(n.untung)}</span>
                      )}
                    </Link>
                  </li>
                )
              })}
            </ul>

            {/* Desktop: tabel */}
            <div className="hidden overflow-hidden rounded-kartu border border-garis bg-putih shadow-tipis desktop:block">
              <table className="w-full border-collapse text-[14px] tabular-nums">
                <thead>
                  <tr className="bg-hitam text-left text-putih">
                    {['Nomor', 'Waktu', 'Jenis', 'Customer', 'Logam', 'Berat', 'Total', ...(owner ? ['Untung'] : []), 'Status'].map((h, i) => (
                      <th key={h} scope="col" className={`px-3 py-2.5 font-bold ${i >= 5 && h !== 'Status' ? 'text-right' : ''}`}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {semua.map((n) => {
                    const batal = n.status === 'batal'
                    return (
                      <tr
                        key={n.id}
                        onClick={() => navigate(`/nota/${n.id}`)}
                        className="cursor-pointer border-b border-garis last:border-b-0 hover:bg-latar"
                      >
                        <td className="px-3 py-2.5">
                          <Link to={`/nota/${n.id}`} className="inline-flex min-h-11 items-center font-extrabold text-emas-tua">
                            {n.nomor}
                          </Link>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-teks-2">{tanggalJamPendek(n.tanggal)}</td>
                        <td className="px-3 py-2.5">{NAMA_JENIS[n.jenis as JenisNota]}</td>
                        <td className="max-w-56 truncate px-3 py-2.5 font-semibold">{namaCustomer(n)}</td>
                        <td className="max-w-44 truncate px-3 py-2.5 text-teks-2">{namaLogam(n)}</td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">{angkaKg(n.total_berat)} kg</td>
                        <td className={`px-3 py-2.5 text-right font-extrabold whitespace-nowrap ${batal ? 'text-teks-2 line-through' : ''}`}>
                          {rupiah(n.total)}
                        </td>
                        {owner && (
                          <td className="px-3 py-2.5 text-right font-bold whitespace-nowrap text-hijau">
                            {n.jenis === 'langsung' && !batal ? rupiah(n.untung) : ''}
                          </td>
                        )}
                        <td className="px-3 py-2.5">
                          <span className="flex flex-wrap gap-1">
                            {batal ? <Badge varian="merah">Dibatalkan</Badge> : <Badge varian="hijau">Aktif</Badge>}
                            {belumLunas(n, n.pelunasan) && <TandaBelumLunas tanggal={n.tanggal} />}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {daftar.hasNextPage && (
              <Tombol varian="kedua" onClick={() => daftar.fetchNextPage()} disabled={daftar.isFetchingNextPage}>
                {daftar.isFetchingNextPage ? 'Memuat…' : `Tampilkan ${Math.min(30, jumlah - semua.length)} lagi`}
              </Tombol>
            )}
          </>
        )}
      </IsiHalaman>
    </>
  )
}

/** Tautan ke /sisa, hanya bila masih ada nota yang belum lunas. */
function LinkBelumLunas() {
  const sisa = useSisaBelumLunas()
  const jumlah = new Set(sisa.data?.map((b) => b.nota_id)).size
  if (!jumlah) return null
  return (
    <Link to="/sisa" className="inline-flex min-h-11 items-center gap-1 text-[13px] font-bold text-emas-tua underline underline-offset-4">
      {jumlah} nota belum lunas
      <Ikon nama="lanjut" ukuran={16} tebal={2} />
    </Link>
  )
}
