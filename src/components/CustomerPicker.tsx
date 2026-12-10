import { useEffect, useId, useRef, useState } from 'react'
import { useCustomer, useCustomerTerakhir, useTambahCustomer, useUbahCustomer, type Customer } from '../hooks/queries/customer'
import { useSinyal } from '../hooks/useAntrean'
import { MAKS_NAMA_CUSTOMER, customerSementara, sementara } from '../lib/draftNota'
import { PESAN_TERTAHAN, pesanGalatData } from '../lib/galatData'
import { statusSinyal } from '../lib/sinyal'
import { Badge } from './Badge'
import { Pesan } from './Pesan'

const MAKS_HASIL = 6

interface Props {
  /** Label di atas tombol, mis. "Penjual (dari daftar customer)" */
  label: string
  /** Judul daftar, mis. "Pilih penjual" */
  judul: string
  terpilih: Customer | null
  onPilih: (c: Customer) => void
  /** Customer yang tidak boleh dipilih (transaksi langsung: penjual ≠ pembeli) */
  kecuali?: number | null
  /** Label di samping tombol (desktop), bukan di atasnya */
  labelSamping?: boolean
  /** Tombol lebih ringkas untuk dua kolom (langsung) */
  ringkas?: boolean
}

const normal = (s: string) => s.trim().toLowerCase()

/**
 * Pemilih customer (SPEC 7.1 & 8.4 `CustomerPicker`): bottom sheet di HP, popover di
 * tablet/desktop. Kolom cari, maks. 6 hasil (yang terakhir dipakai di atas), dan
 * `+ Buat nama baru "<teks>"` bila teks tidak persis sama dengan nama yang ada.
 *
 * Sinyal putus (RENCANA-TABLET 3.3): nama baru dipakai sebagai customer sementara (badge "Baru")
 * dan dikirim sebagai nama; server mencari nama yang sama atau membuatnya saat nota terkirim.
 */
export function CustomerPicker({ label, judul, terpilih, onPilih, kecuali, labelSamping = false, ringkas = false }: Props) {
  const id = useId()
  const [buka, setBuka] = useState(false)
  const pemicu = useRef<HTMLButtonElement>(null)
  const wadah = useRef<HTMLDivElement>(null)

  function tutup() {
    setBuka(false)
    pemicu.current?.focus()
  }

  // Popover (tablet/desktop): tutup bila mengetuk di luar
  useEffect(() => {
    if (!buka) return
    const luar = (e: PointerEvent) => {
      if (wadah.current && !wadah.current.contains(e.target as Node) && window.matchMedia('(min-width: 48rem)').matches) setBuka(false)
    }
    document.addEventListener('pointerdown', luar)
    return () => document.removeEventListener('pointerdown', luar)
  }, [buka])

  return (
    <div ref={wadah} className={`relative flex min-w-0 flex-col gap-1.5 ${labelSamping ? 'desktop:flex-row desktop:items-center desktop:gap-4' : ''}`}>
      <span id={`${id}-label`} className={`text-[12px] font-bold text-teks-2 ${labelSamping ? 'desktop:w-44 desktop:shrink-0 desktop:text-[13px]' : ''}`}>
        {label}
      </span>
      <button
        ref={pemicu}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={buka}
        aria-labelledby={`${id}-label ${id}-nilai`}
        onClick={() => setBuka((b) => !b)}
        className={`flex h-12 w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-tombol border border-garis-2 bg-putih font-sans text-left font-bold text-teks ${
          ringkas ? 'px-2.5 text-[14px]' : 'px-3.5 text-[15px]'
        }`}
      >
        <span id={`${id}-nilai`} className="flex min-w-0 items-center gap-2">
          <span className={`truncate ${terpilih ? '' : 'font-semibold text-teks-2'}`}>{terpilih ? terpilih.nama : 'Pilih nama'}</span>
          {sementara(terpilih) && <Badge varian="emas">Baru</Badge>}
        </span>
        <span className="shrink-0 text-[13px] text-emas-tua">{ringkas ? '▾' : terpilih ? 'Ganti ▾' : 'Pilih / buat baru ▾'}</span>
      </button>
      {buka && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-40 bg-hitam/50 tablet:hidden" onClick={tutup} />
          <div
            role="dialog"
            aria-label={judul}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation()
                tutup()
              }
            }}
            className="fixed inset-x-0 bottom-0 z-50 flex h-[85dvh] flex-col gap-2.5 rounded-t-[20px] bg-putih p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-tipis tablet:absolute tablet:inset-x-auto tablet:top-full tablet:right-0 tablet:bottom-auto tablet:mt-2 tablet:h-auto tablet:max-h-[440px] tablet:w-full tablet:min-w-80 tablet:rounded-tombol tablet:border-2 tablet:border-emas-tua tablet:p-3"
          >
            <IsiPicker judul={judul} kecuali={kecuali ?? null} onTutup={tutup} onPilih={(c) => (onPilih(c), tutup())} />
          </div>
        </>
      )}
    </div>
  )
}

function IsiPicker({
  judul,
  kecuali,
  onTutup,
  onPilih,
}: {
  judul: string
  kecuali: number | null
  onTutup: () => void
  onPilih: (c: Customer) => void
}) {
  const semua = useCustomer()
  const terakhir = useCustomerTerakhir().data ?? []
  const tambah = useTambahCustomer()
  const ubah = useUbahCustomer()
  const sinyal = useSinyal()
  const [q, setQ] = useState('')
  const [galat, setGalat] = useState<string | null>(null)

  const daftar = semua.data ?? []
  const kata = normal(q)
  const peringkat = (c: Customer) => {
    const i = terakhir.indexOf(c.id)
    return i === -1 ? Number.MAX_SAFE_INTEGER : i
  }
  const hasil = daftar
    .filter((c) => c.aktif && c.id !== kecuali)
    .filter((c) => !kata || c.nama.toLowerCase().includes(kata) || (c.no_hp ?? '').includes(kata))
    .sort((a, b) => peringkat(a) - peringkat(b) || a.nama.localeCompare(b.nama, 'id'))
    .slice(0, MAKS_HASIL)
  const kembar = kata ? daftar.find((c) => normal(c.nama) === kata) : undefined
  const bisaBuat = kata !== '' && !kembar
  const sibuk = tambah.isPending || ubah.isPending

  function buat() {
    setGalat(null)
    const nama = q.trim()
    if (nama.length > MAKS_NAMA_CUSTOMER) {
      setGalat(`Nama terlalu panjang (maksimal ${MAKS_NAMA_CUSTOMER} huruf).`)
      return
    }
    // Sinyal putus: belum bisa dicatat di server → dipakai sebagai nama, dicatat saat nota terkirim.
    if (statusSinyal() === 'offline') {
      onPilih(customerSementara(nama))
      return
    }
    tambah.mutate(
      { nama, no_hp: null, alamat: null, catatan: null },
      {
        onSuccess: onPilih,
        onError: (g) => {
          if (statusSinyal() === 'offline') onPilih(customerSementara(nama))
          else setGalat(pesanGalatData(g, 'Nama customer ini sudah ada.'))
        },
      },
    )
  }

  function aktifkan(c: Customer) {
    setGalat(null)
    ubah.mutate({ id: c.id, aktif: true }, { onSuccess: () => onPilih({ ...c, aktif: true }), onError: (g) => setGalat(pesanGalatData(g)) })
  }

  return (
    <>
      <div className="flex items-center justify-between">
        <span className="text-[15px] font-extrabold text-teks">{judul}</span>
        <button
          type="button"
          onClick={onTutup}
          aria-label="Tutup daftar nama"
          className="flex size-11 cursor-pointer items-center justify-center rounded-tombol border-0 bg-transparent font-sans text-[22px] text-teks-2 hover:bg-latar"
        >
          ×
        </button>
      </div>
      <input
        type="search"
        autoFocus
        autoComplete="off"
        placeholder="Cari atau ketik nama baru…"
        aria-label="Cari nama customer"
        value={q}
        onChange={(e) => {
          setGalat(null)
          setQ(e.target.value)
        }}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          e.preventDefault()
          if (hasil.length === 1 && !bisaBuat) onPilih(hasil[0])
          else if (bisaBuat && hasil.length === 0) buat()
        }}
        className="h-12 w-full shrink-0 rounded-tombol border border-garis-2 bg-putih px-3 font-sans text-[16px] text-teks"
      />
      {galat && <Pesan varian="galat">{galat}</Pesan>}
      <div className="flex min-h-0 flex-col gap-2 overflow-y-auto">
        {semua.isPending && <p className="m-0 text-[14px] text-teks-2">{semua.fetchStatus === 'paused' ? PESAN_TERTAHAN : 'Memuat…'}</p>}
        {hasil.map((c) => (
          <button
            key={c.id}
            type="button"
            disabled={sibuk}
            onClick={() => onPilih(c)}
            className="flex min-h-11 w-full shrink-0 cursor-pointer flex-col justify-center rounded-[10px] border border-garis bg-putih px-3 py-1.5 text-left font-sans hover:bg-latar"
          >
            <span className="text-[15px] font-semibold text-teks">{c.nama}</span>
            {(c.no_hp || c.alamat) && (
              <span className="truncate text-[12px] text-teks-2">{[c.no_hp, c.alamat].filter(Boolean).join(' · ')}</span>
            )}
          </button>
        ))}
        {bisaBuat && (
          <button
            type="button"
            disabled={sibuk}
            onClick={buat}
            className="flex min-h-11 w-full shrink-0 cursor-pointer items-center rounded-[10px] border border-dashed border-emas-tua bg-krem px-3 text-left font-sans text-[15px] font-extrabold text-emas-gelap"
          >
            {tambah.isPending ? 'Menyimpan…' : `+ Buat nama baru "${q.trim()}"`}
          </button>
        )}
        {bisaBuat && sinyal === 'offline' && (
          <p className="m-0 text-[13px] text-teks-2">Sinyal putus: nama baru dicatat saat nota terkirim.</p>
        )}
        {kembar && !kembar.aktif && (
          <button
            type="button"
            disabled={sibuk}
            onClick={() => aktifkan(kembar)}
            className="flex min-h-11 w-full shrink-0 cursor-pointer items-center rounded-[10px] border border-dashed border-emas-tua bg-krem px-3 text-left font-sans text-[15px] font-bold text-emas-gelap"
          >
            Aktifkan lagi "{kembar.nama}" (sedang nonaktif)
          </button>
        )}
        {kembar && kembar.id === kecuali && (
          <p className="m-0 text-[13px] text-teks-2">"{kembar.nama}" sudah dipilih di kolom sebelah. Penjual dan pembeli harus berbeda.</p>
        )}
        {!semua.isPending && hasil.length === 0 && !bisaBuat && !kembar && (
          <p className="m-0 text-[14px] text-teks-2">Belum ada customer. Ketik nama untuk membuat baru.</p>
        )}
      </div>
    </>
  )
}
