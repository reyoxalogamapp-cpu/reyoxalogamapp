import { useEffect, useRef, useState } from 'react'
import { useHapusFoto, type FotoTampil } from '../hooks/queries/foto'
import { usePengguna } from '../hooks/queries/pengguna'
import { pesanGalatFoto } from '../lib/foto'
import { jam, tanggalPendekDari } from '../lib/tanggal'
import { ConfirmDialog } from './ConfirmDialog'
import { Ikon } from './Ikon'
import { Pesan } from './Pesan'
import { Tombol } from './Tombol'

interface Props {
  foto: FotoTampil[]
  /** Foto ke-berapa yang dibuka; null = galeri tertutup */
  buka: number | null
  onTutup: () => void
  /** Owner: tombol Hapus foto */
  bisaHapus?: boolean
}

/**
 * Galeri foto ukuran penuh (layar penuh di HP). Geser kiri/kanan atau tombol ‹ ›
 * untuk pindah foto; Escape atau × untuk menutup.
 */
export function GaleriFoto({ foto, buka, onTutup, bisaHapus = false }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const jalur = useRef<HTMLDivElement>(null)
  const [ke, setKe] = useState(0)
  const [bukaTerakhir, setBukaTerakhir] = useState<number | null>(null)
  const [tanyaHapus, setTanyaHapus] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  const hapus = useHapusFoto()
  const pengguna = usePengguna()

  if (buka !== bukaTerakhir) {
    setBukaTerakhir(buka)
    if (buka != null) setKe(buka)
    setGalat(null)
  }

  const i = Math.max(0, Math.min(ke, foto.length - 1))
  const f = foto[i] as FotoTampil | undefined

  function geser(ke: number, perilaku: ScrollBehavior = 'smooth') {
    const el = jalur.current
    if (el) el.scrollTo({ left: ke * el.clientWidth, behavior: perilaku })
  }

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (buka != null && !d.open) {
      d.showModal()
      requestAnimationFrame(() => geser(buka, 'instant'))
    }
    if (buka == null && d.open) d.close()
  }, [buka])

  // Foto terakhir dihapus: tutup galeri
  useEffect(() => {
    if (buka != null && foto.length === 0) onTutup()
  }, [buka, foto.length, onTutup])

  const namaPengunggah = (email: string) => pengguna.data?.find((p) => p.email === email)?.nama ?? email

  return (
    <dialog
      ref={dialog}
      aria-label="Galeri foto stok"
      onCancel={(e) => {
        e.preventDefault()
        onTutup()
      }}
      onKeyDown={(e) => {
        if (tanyaHapus) return
        if (e.key === 'ArrowRight') geser(Math.min(i + 1, foto.length - 1))
        if (e.key === 'ArrowLeft') geser(Math.max(i - 1, 0))
      }}
      className="area-gelap m-0 h-dvh max-h-none w-full max-w-none border-0 bg-hitam p-0 text-putih backdrop:bg-hitam/80 tablet:m-auto tablet:h-[min(92dvh,960px)] tablet:w-[min(94vw,1100px)] tablet:rounded-kartu"
    >
      {buka != null && f && (
        <div className="flex h-full flex-col">
          <div className="flex items-center gap-2 px-3 pt-[max(8px,env(safe-area-inset-top))] pb-2">
            <div className="flex min-w-0 flex-1 flex-col pl-1">
              <span className="truncate text-[15px] font-extrabold">Foto stok · {tanggalPendekDari(f.tanggal)}</span>
              <span className="text-[12px] text-krem-garis tabular-nums">
                {i + 1} dari {foto.length}
              </span>
            </div>
            <button
              type="button"
              aria-label="Tutup galeri"
              onClick={onTutup}
              className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-tombol border-0 bg-hitam-2 text-putih"
            >
              <Ikon nama="tutup" tebal={2} />
            </button>
          </div>

          <div
            ref={jalur}
            onScroll={(e) => {
              const el = e.currentTarget
              const n = Math.round(el.scrollLeft / Math.max(1, el.clientWidth))
              if (n !== ke) setKe(n)
            }}
            className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none]"
          >
            {foto.map((x, n) => (
              <div key={x.id} className="flex h-full w-full flex-none snap-center items-center justify-center p-2">
                {x.url ? (
                  <img
                    src={x.url}
                    alt={`Foto stok ${n + 1}${x.barang ? `, ${x.barang.nama}` : ''}`}
                    loading={Math.abs(n - i) <= 1 ? 'eager' : 'lazy'}
                    decoding="async"
                    className="max-h-full max-w-full rounded-kertas object-contain"
                  />
                ) : (
                  <span className="text-[14px] text-krem-garis">{x.url === undefined ? 'Memuat…' : 'Foto tidak bisa dimuat.'}</span>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-2.5 px-4 pt-2 pb-[max(12px,env(safe-area-inset-bottom))]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Foto sebelumnya"
                disabled={i === 0}
                onClick={() => geser(i - 1)}
                className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-tombol border-0 bg-hitam-2 text-putih disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Ikon nama="kembali" tebal={2} />
              </button>
              <div className="flex min-w-0 flex-1 flex-col text-center">
                <span className="truncate text-[15px] font-bold">{f.barang?.nama ?? 'Tanpa keterangan logam'}</span>
                <span className="truncate text-[12px] text-krem-garis">
                  Pukul {jam(f.dibuat_pada)} · oleh {namaPengunggah(f.dibuat_oleh)}
                </span>
              </div>
              <button
                type="button"
                aria-label="Foto berikutnya"
                disabled={i >= foto.length - 1}
                onClick={() => geser(i + 1)}
                className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-tombol border-0 bg-hitam-2 text-putih disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Ikon nama="lanjut" tebal={2} />
              </button>
            </div>
            {galat && <Pesan varian="galat">{galat}</Pesan>}
            {bisaHapus && (
              <Tombol varian="garisMerah" onClick={() => setTanyaHapus(true)} className="tablet:mx-auto tablet:max-w-xs">
                Hapus foto ini
              </Tombol>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        buka={tanyaHapus}
        judul="Hapus foto ini?"
        isi={<p className="m-0">Foto dihapus permanen dan tidak bisa dikembalikan.</p>}
        teksYa={hapus.isPending ? 'Menghapus…' : 'Ya, hapus'}
        bahaya
        sibuk={hapus.isPending}
        onBatal={() => setTanyaHapus(false)}
        onYa={() => {
          if (!f) return
          setGalat(null)
          hapus.mutate(
            { id: f.id, path: f.path },
            {
              onSuccess: () => setTanyaHapus(false),
              onError: (e) => {
                setTanyaHapus(false)
                setGalat(pesanGalatFoto(e))
              },
            },
          )
        }}
      />
    </dialog>
  )
}
