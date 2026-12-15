import { useEffect, useId, useRef, useState } from 'react'
import { Ikon } from './Ikon'
import { useGerakDikurangi } from '../hooks/useMediaQuery'

const CONTOH_BAWAAN = ['NB-0012', 'Pak Slamet', 'NJ-0003', 'CV Maju Jaya']

interface Props {
  id: string
  label: string
  nilai: string
  onUbah: (nilai: string) => void
  /** Sedang mencari: menunggu ketikan selesai atau hasil dimuat */
  sibuk?: boolean
  /** Contoh yang "diketik" bergantian saat kolom kosong */
  contoh?: string[]
}

/**
 * Kolom cari beranimasi: contoh pencarian diketik bergantian, kaca pembesar bergoyang saat disentuh,
 * garis emas berjalan selama mencari, tombol hapus muncul memantul. Tombol "/" langsung ke kolom ini.
 * Semua animasi mati bila perangkat memilih "kurangi gerakan".
 */
export function KolomCari({ id, label, nilai, onUbah, sibuk = false, contoh = CONTOH_BAWAAN }: Props) {
  const ref = useRef<HTMLInputElement>(null)
  const idPetunjuk = useId()
  const [fokus, setFokus] = useState(false)
  const [goyang, setGoyang] = useState(0)
  const kosong = nilai === ''
  const ketikan = useKetikan(contoh, kosong)

  // "/" dari mana saja (bukan saat mengetik di kolom lain) → langsung ke kolom cari
  useEffect(() => {
    const tekan = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return
      const t = e.target as HTMLElement | null
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
      if (document.querySelector('dialog[open]')) return
      e.preventDefault()
      ref.current?.focus()
    }
    window.addEventListener('keydown', tekan)
    return () => window.removeEventListener('keydown', tekan)
  }, [])

  return (
    <div className="flex min-w-0 flex-col gap-1.5 text-left">
      <label htmlFor={id} className="text-[13px] font-semibold text-teks-2">
        {label}
      </label>
      <div
        className={`relative h-12 overflow-hidden rounded-tombol border bg-putih transition-[border-color,box-shadow] duration-200 ${
          fokus ? 'border-emas-tua ring-4 ring-emas/15' : 'border-garis-2 hover:border-emas-garis'
        }`}
      >
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center">
          {sibuk ? (
            <span className="size-[18px] animate-spin rounded-full border-2 border-krem-garis border-t-emas-tua" />
          ) : (
            <span key={goyang} className={`flex transition-colors duration-200 ${goyang ? 'animate-goyang' : ''} ${fokus ? 'text-emas-tua' : 'text-teks-2'}`}>
              <Ikon nama="cari" ukuran={20} tebal={2.2} />
            </span>
          )}
        </span>

        <input
          ref={ref}
          id={id}
          type="search"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          aria-describedby={idPetunjuk}
          value={nilai}
          onChange={(e) => onUbah(e.target.value)}
          onFocus={() => {
            setFokus(true)
            setGoyang((g) => g + 1)
          }}
          onBlur={() => setFokus(false)}
          className="h-full w-full bg-transparent pr-12 pl-10 font-sans text-[16px] text-teks outline-none focus-visible:outline-none [&::-webkit-search-cancel-button]:appearance-none"
        />
        <span id={idPetunjuk} className="sr-only">
          Contoh: {contoh.slice(0, 2).join(' atau ')}. Tekan garis miring untuk langsung mencari.
        </span>

        {/* Contoh yang diketik bergantian, hanya saat kolom kosong */}
        {kosong && (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0 right-12 left-10 flex items-center overflow-hidden text-[16px] whitespace-nowrap transition-opacity duration-200 ${
              fokus ? 'opacity-60' : ''
            }`}
          >
            <span className="text-teks-2">Cari&nbsp;</span>
            <span className="font-semibold text-teks-3">{ketikan.teks}</span>
            {ketikan.kursor && <span className="ml-0.5 h-5 w-0.5 animate-kedip rounded-full bg-emas" />}
          </span>
        )}

        {kosong ? (
          !fokus && (
            <kbd
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 right-3 hidden h-6 min-w-6 -translate-y-1/2 items-center justify-center rounded-md border border-garis-2 bg-latar px-1.5 font-sans text-[12px] font-bold text-teks-2 desktop:flex"
            >
              /
            </kbd>
          )
        ) : (
          <button
            type="button"
            aria-label="Hapus pencarian"
            onClick={() => {
              onUbah('')
              ref.current?.focus()
            }}
            className="absolute inset-y-0 right-0 flex w-12 animate-pop cursor-pointer items-center justify-center text-teks-2 hover:text-teks"
          >
            <span className="flex size-7 items-center justify-center rounded-full bg-latar transition-colors hover:bg-garis">
              <Ikon nama="tutup" ukuran={15} tebal={2.4} />
            </span>
          </button>
        )}

        {/* Garis emas berjalan selama mencari */}
        {sibuk && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 overflow-hidden">
            <span className="block h-full w-1/3 animate-sapu rounded-full bg-emas" />
          </span>
        )}
      </div>
    </div>
  )
}

/** Mesin ketik contoh: ketik huruf demi huruf, tahan, hapus, lanjut contoh berikutnya. */
function useKetikan(daftar: string[], aktif: boolean): { teks: string; kursor: boolean } {
  const gerakDikurangi = useGerakDikurangi()
  const [teks, setTeks] = useState('')
  const kunci = daftar.join('|')
  useEffect(() => {
    if (!aktif || gerakDikurangi) return
    const kata = kunci.split('|')
    let i = 0
    let n = 0
    let hapus = false
    let t = 0
    const langkah = () => {
      const k = kata[i % kata.length]
      if (!hapus) {
        n++
        setTeks(k.slice(0, n))
        if (n >= k.length) hapus = true
        t = window.setTimeout(langkah, n >= k.length ? 1600 : 80)
      } else {
        n--
        setTeks(k.slice(0, n))
        if (n <= 0) {
          hapus = false
          i++
        }
        t = window.setTimeout(langkah, n <= 0 ? 380 : 35)
      }
    }
    t = window.setTimeout(langkah, 450)
    return () => window.clearTimeout(t)
  }, [aktif, gerakDikurangi, kunci])
  if (gerakDikurangi) return { teks: daftar.slice(0, 2).join(' atau '), kursor: false }
  return { teks, kursor: true }
}
