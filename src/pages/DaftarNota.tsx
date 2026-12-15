import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { AntreanNota } from '../components/AntreanNota'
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
import { jam } from '../lib/tanggal'
import { NAMA_JENIS, kelompokPerHari, labelPihak, logamNota, namaCustomer, type HariNota, type NotaRingkas } from '../lib/notaRingkas'
import { ChipLogam, GAYA_JENIS, KartuNota, StatusNota } from '../components/KartuNota'
import { usePengguna } from '../hooks/queries/pengguna'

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
  const hari = kelompokPerHari(semua)
  const pengguna = usePengguna().data
  const namaPencatat = (email?: string) => (email ? (pengguna?.find((p) => p.email === email)?.nama ?? undefined) : undefined)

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

            {/* HP & tablet: kartu per hari */}
            <div className="flex flex-col gap-4 desktop:hidden">
              {hari.map((h) => (
                <section key={h.tanggal} aria-label={h.judul} className="flex flex-col gap-2">
                  <JudulHari h={h} />
                  <ul className="m-0 flex list-none flex-col gap-2 p-0">
                    {h.nota.map((n) => (
                      <li key={n.id}>
                        <KartuNota n={n} owner={owner} namaPencatat={namaPencatat(n.dibuat_oleh)} />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>

            {/* Desktop: tabel, dikelompokkan per hari */}
            <div className="hidden overflow-hidden rounded-kartu border border-garis bg-putih shadow-tipis desktop:block">
              <table className="w-full border-collapse text-[14px] tabular-nums">
                <thead>
                  <tr className="bg-hitam text-left text-putih">
                    {['Nota', 'Penjual / pembeli', 'Logam', 'Berat', 'Total', ...(owner ? ['Untung'] : []), 'Status'].map((h) => (
                      <th
                        key={h}
                        scope="col"
                        className={`px-3 py-2.5 font-bold ${h === 'Berat' || h === 'Total' || h === 'Untung' ? 'text-right' : ''}`}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                {hari.map((h) => (
                  <tbody key={h.tanggal}>
                    <tr className="border-b border-garis bg-latar">
                      <th scope="colgroup" colSpan={owner ? 7 : 6} className="px-3 py-2 text-left">
                        <JudulHari h={h} />
                      </th>
                    </tr>
                    {h.nota.map((n) => {
                      const batal = n.status === 'batal'
                      const jenis = n.jenis as JenisNota
                      const gaya = GAYA_JENIS[jenis] ?? GAYA_JENIS.beli
                      const logam = logamNota(n)
                      const pencatat = namaPencatat(n.dibuat_oleh)
                      return (
                        <tr
                          key={n.id}
                          onClick={() => navigate(`/nota/${n.id}`)}
                          className="cursor-pointer border-b border-garis align-top last:border-b-0 hover:bg-krem/40"
                        >
                          <td className="px-3 py-1.5">
                            <Link
                              to={`/nota/${n.id}`}
                              onClick={(e) => e.stopPropagation()}
                              className="flex min-h-11 items-center gap-2.5 text-teks no-underline"
                            >
                              <span aria-hidden="true" className={`flex size-8 shrink-0 items-center justify-center rounded-full ${gaya.kelas} ${batal ? 'opacity-50' : ''}`}>
                                <Ikon nama={gaya.ikon} ukuran={16} tebal={2.1} />
                              </span>
                              <span className="flex flex-col">
                                <span className="font-extrabold text-emas-tua">{n.nomor}</span>
                                <span className="text-[12px] whitespace-nowrap text-teks-2">
                                  {NAMA_JENIS[jenis]} · {jam(n.tanggal)}
                                </span>
                              </span>
                            </Link>
                          </td>
                          <td className="max-w-64 px-3 py-2.5">
                            <span className="block text-[11px] font-bold tracking-wide text-teks-2 uppercase">{labelPihak(jenis)}</span>
                            <span className="block font-extrabold wrap-break-word">{namaCustomer(n)}</span>
                            {(n.pembayaran === 'transfer' || pencatat) && (
                              <span className="block text-[12px] text-teks-2">
                                {[n.pembayaran === 'transfer' ? 'Transfer' : null, pencatat ? `oleh ${pencatat}` : null].filter(Boolean).join(' · ')}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="flex max-w-72 flex-wrap gap-1">
                              {logam.map((l) => (
                                <ChipLogam key={l.nama} l={l} />
                              ))}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">{angkaKg(n.total_berat)} kg</td>
                          <td className={`px-3 py-2.5 text-right font-extrabold whitespace-nowrap ${batal ? 'text-teks-2 line-through' : ''}`}>
                            {rupiah(n.total)}
                          </td>
                          {owner && (
                            <td className={`px-3 py-2.5 text-right font-bold whitespace-nowrap ${n.untung < 0 ? 'text-merah' : 'text-hijau'}`}>
                              {jenis !== 'beli' && !batal ? rupiah(n.untung) : ''}
                            </td>
                          )}
                          <td className="px-3 py-2.5">
                            <StatusNota n={n} />
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                ))}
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

/** Judul kelompok hari: "Hari ini · Rabu, 16 Des 2026" + jumlah nota & total beli/jual. */
function JudulHari({ h }: { h: HariNota<NotaRingkas> }) {
  const rincian = [`${h.nota.length} nota`, h.beli > 0 && `beli ${rupiah(h.beli)}`, h.jual > 0 && `jual ${rupiah(h.jual)}`].filter(Boolean)
  return (
    <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-0.5">
      <span className="text-[14px] font-extrabold text-teks">{h.judul}</span>
      <span className="text-[12px] font-semibold text-teks-2 tabular-nums">{rincian.join(' · ')}</span>
    </span>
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
