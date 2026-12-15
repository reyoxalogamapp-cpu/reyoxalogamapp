import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { Ikon } from './Ikon'
import { kelasTombol } from './Tombol'
import { useMediaQuery } from '../hooks/useMediaQuery'
import {
  NAMA_HARI_PENDEK,
  akhirBulan,
  cocokPilihan,
  jumlahHari,
  ketukTanggal,
  kisiBulan,
  pilihanCepat,
  posisiDalamRentang,
  tanggalLengkap,
  tanggalSingkat,
  teksRentang,
  type Rentang,
} from '../lib/kalender'
import { bulanIni, geserBulan, geserHari, hariIniJakarta, namaBulan } from '../lib/tanggal'

interface Props {
  id: string
  label: string
  dari: string | null
  sampai: string | null
  onUbah: (r: Rentang) => void
}

/**
 * Pemilih rentang tanggal (Daftar nota): tombol berisi rentang terpilih; diketuk → kalender dengan
 * pilihan cepat (Hari ini, Kemarin, 7 hari, Bulan ini, Bulan lalu). Ketuk tanggal awal lalu tanggal
 * akhir; rentang langsung dipakai. HP: lembar dari bawah layar. Tablet & desktop: panel di bawah tombol.
 */
export function PilihRentangTanggal({ id, label, dari, sampai, onUbah }: Props) {
  const idLabel = useId()
  const pemicu = useRef<HTMLButtonElement>(null)
  const [buka, setBuka] = useState(false)
  const hariIni = hariIniJakarta()
  const r = { dari, sampai }
  const ada = !!(dari || sampai)
  const cepat = cocokPilihan(r, hariIni)
  const utama = cepat ? cepat.teks : teksRentang(r)
  const kecil = cepat
    ? teksRentang(r)
    : dari && sampai
      ? `${jumlahHari(dari, sampai)} hari`
      : dari
        ? 'sampai hari ini'
        : sampai
          ? 'dari awal'
          : 'Pilih hari atau rentang'

  function tutup(baru?: Rentang) {
    setBuka(false)
    if (baru) onUbah(baru)
    // Setelah dialog tertutup (selama terbuka, isi halaman lain tidak bisa difokus)
    requestAnimationFrame(() => pemicu.current?.focus())
  }

  return (
    <div className="flex min-w-0 flex-col gap-1.5 text-left">
      <span id={idLabel} className="text-[13px] font-semibold text-teks-2">
        {label}
      </span>
      <div className="relative">
        <button
          ref={pemicu}
          id={id}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={buka}
          aria-labelledby={`${idLabel} ${id}`}
          onClick={() => setBuka(true)}
          className={`flex h-12 w-full cursor-pointer items-center gap-2.5 rounded-tombol border bg-putih pr-12 pl-1.5 text-left font-sans transition-[border-color,box-shadow] duration-200 hover:border-emas-garis ${
            buka ? 'border-emas-tua ring-4 ring-emas/15' : 'border-garis-2'
          }`}
        >
          <span
            aria-hidden="true"
            className={`flex size-9 shrink-0 items-center justify-center rounded-[10px] transition-colors duration-300 ${ada ? 'bg-emas-gradasi text-hitam' : 'bg-krem text-emas-gelap'}`}
          >
            <Ikon nama="kalender" ukuran={18} tebal={2} />
          </span>
          <span key={utama} className="flex min-w-0 animate-muncul flex-col leading-tight">
            <span className="truncate text-[15px] font-bold text-teks">{utama}</span>
            <span className="truncate text-[12px] text-teks-2">{kecil}</span>
          </span>
        </button>
        {ada ? (
          <button
            type="button"
            aria-label="Hapus saringan tanggal"
            onClick={() => tutup({ dari: null, sampai: null })}
            className="absolute inset-y-0 right-0 flex w-12 animate-pop cursor-pointer items-center justify-center text-teks-2 hover:text-teks"
          >
            <span className="flex size-7 items-center justify-center rounded-full bg-latar transition-colors hover:bg-garis">
              <Ikon nama="tutup" ukuran={15} tebal={2.4} />
            </span>
          </button>
        ) : (
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 flex w-12 items-center justify-center text-teks-2">
            <Ikon nama="turun" ukuran={18} tebal={2.2} />
          </span>
        )}
      </div>
      {buka && <PanelKalender pemicu={pemicu} awal={r} hariIni={hariIni} onTutup={tutup} />}
    </div>
  )
}

interface PropsPanel {
  pemicu: RefObject<HTMLButtonElement | null>
  awal: Rentang
  hariIni: string
  /** Tanpa rentang = ditutup tanpa mengubah */
  onTutup: (baru?: Rentang) => void
}

function PanelKalender({ pemicu, awal, hariIni, onTutup }: PropsPanel) {
  const ref = useRef<HTMLDialogElement>(null)
  const kisiRef = useRef<HTMLDivElement>(null)
  const idJudul = useId()
  // Dibaca sekali saat dibuka: bentuk panel tidak berganti selama terbuka
  const [lebar] = useState(() => window.matchMedia('(min-width: 48rem)').matches)
  const lebarSekarang = useMediaQuery('(min-width: 48rem)')
  const [draf, setDraf] = useState<Rentang>(awal)
  const [arah, setArah] = useState<string | null>(null)
  const mulai = batasi(awal.sampai ?? awal.dari ?? hariIni, hariIni)
  const [bulan, setBulan] = useState(mulai.slice(0, 7))
  const [geser, setGeser] = useState<'kiri' | 'kanan' | null>(null)
  const [fokus, setFokus] = useState(mulai)
  const [ikutFokus, setIkutFokus] = useState(false)
  const [posisi, setPosisi] = useState<{ top: number; left: number } | null>(null)
  const jeda = useRef(0)

  // Buka sebagai dialog modal (fokus terkunci, Escape menutup), lalu fokus ke tanggal terpilih
  useLayoutEffect(() => {
    const d = ref.current
    if (!d) return
    if (!d.open) d.showModal()
    d.querySelector<HTMLButtonElement>(`[data-tgl="${mulai}"]`)?.focus()
    return () => {
      window.clearTimeout(jeda.current)
      if (d.open) d.close()
    }
  }, []) // hanya saat dibuka

  // Layar berubah bentuk (diputar) selagi terbuka → tutup saja, supaya panel tidak salah tempat
  useEffect(() => {
    if (lebarSekarang !== lebar) onTutup()
  }, [lebarSekarang, lebar, onTutup])

  // Tablet & desktop: panel menempel di bawah tombol (atau di atasnya bila tidak muat)
  useLayoutEffect(() => {
    if (!lebar) return
    const atur = () => {
      const d = ref.current
      const p = pemicu.current
      if (!d || !p) return
      const t = p.getBoundingClientRect()
      const w = d.offsetWidth
      const h = d.offsetHeight
      let top = t.bottom + 8
      if (top + h > window.innerHeight - 12) top = t.top - 8 - h >= 12 ? t.top - 8 - h : Math.max(12, window.innerHeight - h - 12)
      const left = Math.min(Math.max(12, t.left), window.innerWidth - w - 12)
      setPosisi((p0) => (p0 && p0.top === top && p0.left === left ? p0 : { top, left }))
    }
    atur()
    window.addEventListener('resize', atur)
    window.addEventListener('scroll', atur, true)
    return () => {
      window.removeEventListener('resize', atur)
      window.removeEventListener('scroll', atur, true)
    }
  }, [lebar, pemicu])

  // Fokus mengikuti tombol panah
  useEffect(() => {
    if (ikutFokus) kisiRef.current?.querySelector<HTMLButtonElement>(`[data-tgl="${fokus}"]`)?.focus()
  }, [fokus, bulan, ikutFokus])

  const bulanSekarang = bulanIni()
  const pilihan = pilihanCepat(hariIni)
  const aktifCepat = cocokPilihan(draf, hariIni)?.id
  const kisi = kisiBulan(bulan)
  const pratinjau = draf.dari && !draf.sampai && arah ? arah : null
  const ujungLain = draf.sampai ?? pratinjau

  function keBulan(b: string, dariTanggal?: string) {
    if (b === bulan) return
    setGeser(b > bulan ? 'kiri' : 'kanan')
    setBulan(b)
    if (!dariTanggal) {
      // Fokus pindah ke tanggal yang sama di bulan baru (tidak melewati hari ini)
      const hari = Math.min(Number(fokus.slice(8)), Number(akhirBulan(b).slice(8)))
      setFokus(batasi(`${b}-${String(hari).padStart(2, '0')}`, hariIni))
    }
  }

  function ketuk(t: string) {
    if (t > hariIni) return
    const baru = ketukTanggal(draf, t)
    setDraf({ dari: baru.dari, sampai: baru.sampai })
    setFokus(t)
    setArah(null)
    // Rentang lengkap: tampilkan pitanya sebentar, lalu pakai
    if (baru.selesai) jeda.current = window.setTimeout(() => onTutup({ dari: baru.dari, sampai: baru.sampai }), 260)
  }

  function tombol(e: KeyboardEvent<HTMLDivElement>) {
    const langkah: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
    let t: string | null = null
    if (e.key in langkah) t = geserHari(fokus, langkah[e.key])
    else if (e.key === 'Home') t = geserHari(fokus, -((new Date(`${fokus}T12:00:00Z`).getUTCDay() + 6) % 7))
    else if (e.key === 'End') t = geserHari(fokus, 6 - ((new Date(`${fokus}T12:00:00Z`).getUTCDay() + 6) % 7))
    else if (e.key === 'PageUp' || e.key === 'PageDown') {
      const b = geserBulan(fokus.slice(0, 7), e.key === 'PageUp' ? -1 : 1)
      t = `${b}-${String(Math.min(Number(fokus.slice(8)), Number(akhirBulan(b).slice(8)))).padStart(2, '0')}`
    }
    if (!t) return
    e.preventDefault()
    t = batasi(t, hariIni)
    setIkutFokus(true)
    setFokus(t)
    if (draf.dari && !draf.sampai) setArah(t)
    keBulan(t.slice(0, 7), t)
  }

  const ringkasan = !draf.dari
    ? 'Ketuk tanggal awal, lalu tanggal akhir.'
    : !draf.sampai
      ? `Mulai ${tanggalSingkat(draf.dari)}. Ketuk tanggal akhir, atau Terapkan untuk satu hari saja.`
      : `${teksRentang(draf)} · ${jumlahHari(draf.dari, draf.sampai)} hari`

  return (
    <dialog
      ref={ref}
      aria-labelledby={idJudul}
      onCancel={(e) => {
        e.preventDefault()
        onTutup()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onTutup()
      }}
      style={lebar ? { top: posisi?.top ?? 0, left: posisi?.left ?? 0, right: 'auto', bottom: 'auto' } : undefined}
      className={
        lebar
          ? 'm-0 max-h-[calc(100dvh-24px)] w-[580px] max-w-[calc(100vw-24px)] animate-muncul rounded-kartu border border-garis bg-putih p-0 text-teks shadow-[0_16px_48px_rgb(11_11_11/0.18)] backdrop:bg-hitam/10'
          : 'mx-0 mt-auto mb-0 max-h-[92dvh] w-full max-w-none animate-naik rounded-t-[22px] border-0 bg-putih p-0 text-teks backdrop:bg-hitam/50'
      }
    >
      <div className={`flex flex-col gap-3 p-4 ${lebar ? '' : 'pb-[max(16px,env(safe-area-inset-bottom))]'}`}>
        {!lebar && <span aria-hidden="true" className="mx-auto -mt-1 h-1.5 w-10 rounded-full bg-garis-2" />}
        <div className="flex items-center justify-between gap-2">
          <h2 id={idJudul} className="m-0 text-[17px] font-extrabold">
            Pilih tanggal
          </h2>
          <button
            type="button"
            aria-label="Tutup"
            onClick={() => onTutup()}
            className="-mr-2 flex size-11 cursor-pointer items-center justify-center rounded-full text-teks-2 transition-colors hover:bg-latar hover:text-teks"
          >
            <Ikon nama="tutup" ukuran={20} tebal={2.2} />
          </button>
        </div>

        {/* Tablet & desktop: pilihan cepat di kiri, kalender di kanan (panel lebih pendek) */}
        <div className={lebar ? 'flex gap-4' : 'flex flex-col gap-3'}>
          {/* Pilihan cepat: langsung dipakai */}
          <div
            role="group"
            aria-label="Pilihan cepat"
            className={lebar ? 'flex w-36 shrink-0 flex-col gap-1 border-r border-garis pr-3' : 'flex flex-wrap gap-2'}
          >
            {pilihan.map((p) => {
              const aktif = aktifCepat === p.id
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={aktif}
                  onClick={() => onTutup({ dari: p.dari, sampai: p.sampai })}
                  className={`min-h-11 shrink-0 cursor-pointer font-sans font-bold whitespace-nowrap transition-colors ${
                    lebar ? 'rounded-tombol px-3 text-left text-[14px]' : 'rounded-full border px-3.5 text-[13px]'
                  } ${
                    aktif
                      ? 'border-emas bg-emas-gradasi text-hitam'
                      : lebar
                        ? 'text-teks hover:bg-krem'
                        : 'border-garis-2 bg-putih text-teks hover:border-emas-garis hover:bg-krem'
                  }`}
                >
                  {p.teks}
                </button>
              )
            })}
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-3">
            {/* Kepala bulan */}
            <div className="flex items-center justify-between">
              <button
                type="button"
                aria-label="Bulan sebelumnya"
                onClick={() => keBulan(geserBulan(bulan, -1))}
                className="flex size-11 cursor-pointer items-center justify-center rounded-full border border-garis text-teks transition-colors hover:border-emas-garis hover:bg-krem"
              >
                <Ikon nama="kembali" ukuran={18} tebal={2.4} />
              </button>
              <span aria-live="polite" className="text-[16px] font-extrabold">
                <span key={bulan} className="inline-block animate-muncul">
                  {namaBulan(bulan)}
                </span>
              </span>
              <button
                type="button"
                aria-label="Bulan berikutnya"
                disabled={bulan >= bulanSekarang}
                onClick={() => keBulan(geserBulan(bulan, 1))}
                className="flex size-11 cursor-pointer items-center justify-center rounded-full border border-garis text-teks transition-colors hover:border-emas-garis hover:bg-krem disabled:cursor-default disabled:opacity-30 disabled:hover:border-garis disabled:hover:bg-transparent"
              >
                <Ikon nama="lanjut" ukuran={18} tebal={2.4} />
              </button>
            </div>

            <div className="overflow-hidden">
              <div aria-hidden="true" className="grid grid-cols-7 pb-1 text-center text-[11px] font-bold tracking-wide text-teks-2 uppercase">
                {NAMA_HARI_PENDEK.map((h) => (
                  <span key={h} className={h === 'Min' ? 'text-merah/80' : ''}>
                    {h}
                  </span>
                ))}
              </div>
              <div
                ref={kisiRef}
                key={bulan}
                role="group"
                aria-label={namaBulan(bulan)}
                onKeyDown={tombol}
                onMouseLeave={() => setArah(null)}
                className={`grid grid-cols-7 gap-y-0.5 ${geser === 'kiri' ? 'animate-geser-kiri' : geser === 'kanan' ? 'animate-geser-kanan' : ''}`}
              >
                {kisi.map((t, i) => {
                  if (!t) return <span key={`k${i}`} aria-hidden="true" className="h-11" />
                  const kolom = i % 7
                  const pos = posisiDalamRentang(t, draf.dari, ujungLain)
                  const ujung = t === draf.dari || t === draf.sampai
                  const nanti = t > hariIni
                  const hariIniIni = t === hariIni
                  const pita =
                    pos === 'dalam'
                      ? `inset-x-0 ${kolom === 0 ? 'rounded-l-full' : ''} ${kolom === 6 ? 'rounded-r-full' : ''}`
                      : pos === 'awal'
                        ? `left-1/2 right-0 ${kolom === 6 ? 'hidden' : ''}`
                        : pos === 'akhir'
                          ? `left-0 right-1/2 ${kolom === 0 ? 'hidden' : ''}`
                          : 'hidden'
                  return (
                    <button
                      key={t}
                      type="button"
                      data-tgl={t}
                      tabIndex={t === fokus ? 0 : -1}
                      aria-label={`${tanggalLengkap(t)}${hariIniIni ? ', hari ini' : ''}${nanti ? ', belum bisa dipilih' : ''}`}
                      aria-pressed={ujung}
                      aria-disabled={nanti || undefined}
                      onClick={() => ketuk(t)}
                      onMouseEnter={() => draf.dari && !draf.sampai && !nanti && setArah(t)}
                      onFocus={() => draf.dari && !draf.sampai && !nanti && setArah(t)}
                      className={`group relative flex h-11 items-center justify-center font-sans focus-visible:outline-none ${nanti ? 'cursor-default' : 'cursor-pointer'}`}
                    >
                      <span aria-hidden="true" className={`absolute inset-y-1 ${pita} ${pratinjau ? 'bg-krem/70' : 'bg-krem'} transition-colors`} />
                      <span
                        className={`relative flex size-10 items-center justify-center rounded-full text-[14px] tabular-nums transition-[background-color,color,box-shadow] duration-150 group-focus-visible:outline-2 group-focus-visible:outline-offset-1 group-focus-visible:outline-emas-tua ${
                          ujung
                            ? 'animate-pop bg-emas-gradasi font-extrabold text-hitam shadow-tipis'
                            : t === pratinjau
                              ? 'border-2 border-dashed border-emas-garis font-bold text-teks'
                              : nanti
                                ? 'font-medium text-garis-2'
                                : hariIniIni
                                  ? 'font-extrabold text-emas-tua ring-1 ring-emas-tua group-hover:bg-krem-garis/60'
                                  : `font-semibold ${kolom === 6 ? 'text-merah/90' : 'text-teks'} group-hover:bg-krem-garis/60`
                        }`}
                      >
                        {Number(t.slice(8))}
                        {hariIniIni && !ujung && <span aria-hidden="true" className="absolute bottom-1 size-1 rounded-full bg-emas" />}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>

        <div className={`border-t border-garis pt-3 ${lebar ? 'flex items-center gap-3' : 'flex flex-col gap-3'}`}>
          <p aria-live="polite" className={`m-0 text-[13px] leading-snug text-teks-2 ${lebar ? 'flex-1' : 'min-h-[2.6em]'}`}>
            <span key={ringkasan} className="block animate-muncul">
              {ringkasan}
            </span>
          </p>
          <div className="flex shrink-0 gap-2">
            <button type="button" onClick={() => onTutup({ dari: null, sampai: null })} className={kelasTombol('kedua', lebar ? '' : 'flex-1', !lebar)}>
              Semua tanggal
            </button>
            <button
              type="button"
              disabled={!draf.dari}
              onClick={() => draf.dari && onTutup({ dari: draf.dari, sampai: draf.sampai ?? draf.dari })}
              className={kelasTombol('utama', lebar ? '' : 'flex-1', !lebar)}
            >
              Terapkan
            </button>
          </div>
        </div>
      </div>
    </dialog>
  )
}

/** Tanggal tidak boleh melewati hari ini */
function batasi(t: string, hariIni: string): string {
  return t > hariIni ? hariIni : t
}
