import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { AntreanNota } from '../components/AntreanNota'
import { EmptyState } from '../components/EmptyState'
import { Ikon } from '../components/Ikon'
import { IsiHalaman } from '../components/IsiHalaman'
import { KolomCari } from '../components/KolomCari'
import { NavHalaman } from '../components/NavHalaman'
import { PageHeader } from '../components/PageHeader'
import { Pesan } from '../components/Pesan'
import { PilihRentangTanggal } from '../components/PilihRentangTanggal'
import { Sorot } from '../components/Sorot'
import { Tombol, kelasTombol } from '../components/Tombol'
import { DeretLogam, GAYA_JENIS, KartuNota, StatusNota } from '../components/KartuNota'
import { PER_HALAMAN, useDaftarNota, type FilterNota } from '../hooks/queries/nota'
import { usePengguna } from '../hooks/queries/pengguna'
import { useSisaBelumLunas } from '../hooks/queries/sisa'
import { useGerakDikurangi } from '../hooks/useMediaQuery'
import { usePeran } from '../hooks/usePeran'
import { angkaKg, rupiah } from '../lib/format'
import { PESAN_TERTAHAN, pesanGalatMuat } from '../lib/galatData'
import { rentangBaris } from '../lib/halaman'
import type { JenisNota } from '../lib/hitung'
import { NAMA_JENIS, hariNota, kelompokPerHari, labelPihak, logamNota, namaCustomer, teksCariAman, type HariNota, type NotaRingkas } from '../lib/notaRingkas'
import { jam } from '../lib/tanggal'

const CHIP: { nilai: JenisNota | null; teks: string }[] = [
  { nilai: null, teks: 'Semua' },
  { nilai: 'beli', teks: 'Beli' },
  { nilai: 'jual', teks: 'Jual' },
  { nilai: 'langsung', teks: 'Langsung' },
]
const TANGGAL_VALID = /^\d{4}-\d{2}-\d{2}$/
/** Jeda animasi muncul per baris (dibatasi supaya halaman panjang tidak lambat) */
const jedaMasuk = (i: number) => ({ animationDelay: `${Math.min(i, 12) * 28}ms` })

/**
 * /nota — Daftar nota (SPEC 7): filter jenis (chip), rentang tanggal (kalender), cari nomor/customer;
 * kartu di HP/tablet, tabel di desktop; 50 nota per halaman dengan tombol Sebelumnya/Berikutnya.
 * Filter & halaman disimpan di alamat halaman.
 * Di atasnya: nota yang belum sampai ke server (Belum terkirim / Perlu dicek, RENCANA-TABLET 3.4).
 */
export default function DaftarNota() {
  const owner = usePeran() === 'owner'
  const navigate = useNavigate()
  const gerakDikurangi = useGerakDikurangi()
  const atasDaftar = useRef<HTMLDivElement>(null)
  const [param, setParam] = useSearchParams()
  const j = param.get('jenis')
  const filter: FilterNota = {
    jenis: j === 'beli' || j === 'jual' || j === 'langsung' ? j : null,
    dari: TANGGAL_VALID.test(param.get('dari') ?? '') ? param.get('dari') : null,
    sampai: TANGGAL_VALID.test(param.get('sampai') ?? '') ? param.get('sampai') : null,
    cari: param.get('q') ?? '',
  }
  const hal = Math.max(1, Number.parseInt(param.get('hal') ?? '1', 10) || 1)
  const [teksCari, setTeksCari] = useState(filter.cari)

  /** Ubah saringan di alamat halaman; saringan berubah → kembali ke halaman 1 */
  function ubah(isi: Record<string, string | null>) {
    const p = new URLSearchParams(param)
    for (const [k, v] of Object.entries(isi)) v ? p.set(k, v) : p.delete(k)
    if (!('hal' in isi)) p.delete('hal')
    setParam(p, { replace: true })
  }

  // Cari setelah berhenti mengetik sebentar
  useEffect(() => {
    const t = setTimeout(() => {
      if (teksCari.trim() !== filter.cari) ubah({ q: teksCari.trim() || null })
    }, 350)
    return () => clearTimeout(t)
  })

  const daftar = useDaftarNota(filter, hal)
  const semua = daftar.data?.baris ?? []
  const jumlah = daftar.data?.jumlah ?? 0
  const jumlahHalaman = Math.max(1, Math.ceil(jumlah / PER_HALAMAN))
  const memuatHalaman = daftar.isPlaceholderData
  const adaFilter = !!(filter.jenis || filter.dari || filter.sampai || filter.cari)
  const cariAman = teksCariAman(filter.cari)
  const hari = kelompokPerHari(semua)
  const urutan = new Map(semua.map((n, i) => [n.id, i]))
  const sebelum = daftar.data?.sebelum
  const sesudah = daftar.data?.sesudah
  const lanjutanAtas = !!sebelum && hari.length > 0 && hariNota(sebelum) === hari[0].tanggal
  const berlanjutBawah = !!sesudah && hari.length > 0 && hariNota(sesudah) === hari[hari.length - 1].tanggal
  const pengguna = usePengguna().data
  const namaPencatat = (email?: string) => (email ? (pengguna?.find((p) => p.email === email)?.nama ?? undefined) : undefined)
  const { awal, akhir } = rentangBaris(hal, PER_HALAMAN, jumlah)

  // Alamat lama menunjuk halaman yang sudah tidak ada → ke halaman terakhir
  useEffect(() => {
    if (daftar.data && !memuatHalaman && hal > jumlahHalaman) ubah({ hal: jumlahHalaman > 1 ? String(jumlahHalaman) : null })
  })

  function pilihHalaman(n: number) {
    ubah({ hal: n > 1 ? String(n) : null })
  }

  // Pindah halaman → gulir ke awal daftar. Dijalankan sesudah ScrollRestoration (AppShell)
  // menggulir ke paling atas karena alamat berubah.
  const halSebelum = useRef(hal)
  useEffect(() => {
    if (halSebelum.current === hal) return
    halSebelum.current = hal
    const t = requestAnimationFrame(() => atasDaftar.current?.scrollIntoView({ behavior: gerakDikurangi ? 'auto' : 'smooth', block: 'start' }))
    return () => cancelAnimationFrame(t)
  }, [hal, gerakDikurangi])

  const judulHari = (h: HariNota<NotaRingkas>, i: number) => (
    <JudulHari h={h} lanjutan={i === 0 && lanjutanAtas} berlanjut={i === hari.length - 1 && berlanjutBawah} />
  )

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
                  className={`min-h-11 cursor-pointer rounded-full border px-4 font-sans text-[14px] transition-colors ${
                    aktif ? 'border-emas bg-emas-gradasi font-bold text-hitam' : 'border-garis-2 bg-putih font-semibold text-teks hover:bg-latar'
                  }`}
                >
                  {c.teks}
                </button>
              )
            })}
          </div>
          <div className="grid gap-3 tablet:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
            <PilihRentangTanggal
              id="nota-tanggal"
              label="Tanggal"
              dari={filter.dari}
              sampai={filter.sampai}
              onUbah={(r) => ubah({ dari: r.dari, sampai: r.sampai })}
            />
            <KolomCari
              id="nota-cari"
              label="Cari nomor atau customer"
              nilai={teksCari}
              onUbah={setTeksCari}
              sibuk={teksCari.trim() !== filter.cari || (!!filter.cari && (memuatHalaman || daftar.isPending))}
            />
          </div>
          {adaFilter && (
            <Tombol
              varian="teks"
              className="animate-muncul self-start"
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
          <div className="animate-muncul">
            <EmptyState
              judul={adaFilter ? 'Tidak ada nota yang cocok' : 'Belum ada nota'}
              keterangan={
                filter.cari
                  ? `Tidak ada nomor nota atau nama customer yang mengandung “${filter.cari}”.`
                  : adaFilter
                    ? 'Coba ubah saringan atau kata pencarian.'
                    : 'Nota yang disimpan akan muncul di sini.'
              }
            >
              {!adaFilter && (
                <Link to="/nota/baru" className={kelasTombol('utama', 'mt-2 max-w-xs')}>
                  Tulis nota
                </Link>
              )}
            </EmptyState>
          </div>
        ) : (
          <>
            <div ref={atasDaftar} className="flex scroll-mt-4 flex-wrap items-center justify-between gap-x-3">
              <p role="status" className="m-0 text-[13px] text-teks-2">
                <span key={`${filter.cari}|${jumlah}|${hal}`} className="inline-block animate-muncul">
                  {filter.cari ? (
                    <>
                      Ditemukan <strong className="text-teks">{jumlah} nota</strong> untuk “{filter.cari}”
                      {jumlahHalaman > 1 && ` · ${awal}–${akhir} ditampilkan`}
                    </>
                  ) : jumlahHalaman > 1 ? (
                    <>
                      Menampilkan{' '}
                      <strong className="text-teks">
                        {awal}–{akhir}
                      </strong>{' '}
                      dari {jumlah} nota
                    </>
                  ) : (
                    `Menampilkan ${jumlah} nota`
                  )}
                </span>
              </p>
              <LinkBelumLunas />
            </div>

            <div aria-busy={memuatHalaman} className={`flex flex-col gap-4 transition-opacity duration-200 ${memuatHalaman ? 'opacity-55' : ''}`}>
              {/* HP & tablet: kartu per hari */}
              <div className="flex flex-col gap-4 desktop:hidden">
                {hari.map((h, i) => (
                  <section key={h.tanggal} aria-label={h.judul} className="flex flex-col gap-2">
                    {judulHari(h, i)}
                    <ul className="m-0 flex list-none flex-col gap-2 p-0">
                      {h.nota.map((n) => (
                        <li key={n.id} className="animate-masuk" style={jedaMasuk(urutan.get(n.id) ?? 0)}>
                          <KartuNota n={n} owner={owner} namaPencatat={namaPencatat(n.dibuat_oleh)} cari={cariAman} />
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
                      {['Nota', 'Penjual / pembeli', 'Logam', 'Total', ...(owner ? ['Untung'] : []), 'Status'].map((h) => (
                        <th
                          key={h}
                          scope="col"
                          className={`px-3 py-2.5 font-bold whitespace-nowrap ${h === 'Total' || h === 'Untung' ? 'text-right' : ''}`}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  {hari.map((h, i) => (
                    <tbody key={h.tanggal}>
                      <tr className="border-b border-garis bg-latar">
                        <th scope="colgroup" colSpan={owner ? 6 : 5} className="px-3 py-2 text-left font-normal">
                          {judulHari(h, i)}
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
                            style={jedaMasuk(urutan.get(n.id) ?? 0)}
                            className="animate-masuk cursor-pointer border-b border-garis align-top transition-colors last:border-b-0 hover:bg-krem/40"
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
                                  <span className="font-extrabold text-emas-tua">
                                    <Sorot teks={n.nomor} cari={cariAman} />
                                  </span>
                                  <span className="text-[12px] whitespace-nowrap text-teks-2">
                                    {NAMA_JENIS[jenis]} · {jam(n.tanggal)}
                                  </span>
                                </span>
                              </Link>
                            </td>
                            <td className="max-w-64 min-w-44 px-3 py-2.5">
                              <span className="block text-[11px] font-bold tracking-wide text-teks-2 uppercase">{labelPihak(jenis)}</span>
                              <span className="block font-extrabold wrap-break-word">
                                <Sorot teks={namaCustomer(n)} cari={cariAman} />
                              </span>
                              {(n.pembayaran === 'transfer' || pencatat) && (
                                <span className="block text-[12px] text-teks-2">
                                  {[n.pembayaran === 'transfer' ? 'Transfer' : null, pencatat ? `oleh ${pencatat}` : null].filter(Boolean).join(' · ')}
                                </span>
                              )}
                            </td>
                            {/* Logam: satu baris, digeser ke samping bila banyak (baris tabel tidak memanjang);
                                kolom ini mengambil sisa lebar tabel */}
                            <td className="w-full max-w-0 px-3 py-2.5">
                              <DeretLogam logam={logam} />
                            </td>
                            <td className="px-3 py-2.5 text-right whitespace-nowrap">
                              <span className={`block font-extrabold ${batal ? 'text-teks-2 line-through' : ''}`}>{rupiah(n.total)}</span>
                              <span className="block text-[12px] text-teks-2">{angkaKg(n.total_berat)} kg</span>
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
            </div>

            <NavHalaman halaman={Math.min(hal, jumlahHalaman)} jumlahHalaman={jumlahHalaman} onPilih={pilihHalaman} sibuk={memuatHalaman} />
          </>
        )}
      </IsiHalaman>
    </>
  )
}

/**
 * Judul kelompok hari: "Hari ini · Rabu, 16 Des 2026" + jumlah nota & total beli/jual.
 * Hari yang terpotong batas halaman ditandai, dan angkanya "di halaman ini".
 */
function JudulHari({ h, lanjutan = false, berlanjut = false }: { h: HariNota<NotaRingkas>; lanjutan?: boolean; berlanjut?: boolean }) {
  const sebagian = lanjutan || berlanjut
  const rincian = [`${h.nota.length} nota${sebagian ? ' di halaman ini' : ''}`, h.beli > 0 && `beli ${rupiah(h.beli)}`, h.jual > 0 && `jual ${rupiah(h.jual)}`].filter(
    Boolean,
  )
  return (
    <span className="flex flex-col gap-0.5 px-0.5">
      <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <span className="text-[14px] font-extrabold text-teks">{h.judul}</span>
        <span className="text-[12px] font-semibold text-teks-2 tabular-nums">{rincian.join(' · ')}</span>
      </span>
      {sebagian && (
        <span className="text-[12px] font-semibold text-emas-tua">
          {lanjutan && berlanjut
            ? 'Lanjutan dari halaman sebelumnya, berlanjut ke halaman berikutnya'
            : lanjutan
              ? 'Lanjutan dari halaman sebelumnya'
              : 'Berlanjut ke halaman berikutnya'}
        </span>
      )}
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
