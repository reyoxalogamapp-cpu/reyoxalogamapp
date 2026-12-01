import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Tombol } from './Tombol'

interface Props {
  buka: boolean
  judul: string
  isi?: ReactNode
  teksYa: string
  teksBatal?: string
  /** Tombol "ya" merah, untuk tindakan yang menghapus/membatalkan */
  bahaya?: boolean
  /** Tombol "ya" belum bisa diketuk (mis. alasan belum diisi) */
  yaNonaktif?: boolean
  /** Sedang memproses: kedua tombol dikunci */
  sibuk?: boolean
  onYa: () => void
  onBatal: () => void
}

/**
 * Dialog konfirmasi (SPEC 8.4 `ConfirmDialog`) memakai <dialog> bawaan browser:
 * fokus terkunci di dalam dialog, Escape menutup.
 */
export function ConfirmDialog({
  buka,
  judul,
  isi,
  teksYa,
  teksBatal = 'Batal',
  bahaya = false,
  yaNonaktif = false,
  sibuk = false,
  onYa,
  onBatal,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const idJudul = useId()

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (buka && !d.open) d.showModal()
    if (!buka && d.open) d.close()
  }, [buka])

  return (
    <dialog
      ref={ref}
      aria-labelledby={idJudul}
      onCancel={(e) => {
        e.preventDefault()
        if (!sibuk) onBatal()
      }}
      className="m-auto w-[min(92vw,440px)] rounded-kartu border border-garis bg-putih p-0 text-teks shadow-tipis backdrop:bg-hitam/50"
    >
      <div className="flex flex-col gap-4 p-5">
        <h2 id={idJudul} className="m-0 text-[18px] font-extrabold">
          {judul}
        </h2>
        {isi && <div className="flex flex-col gap-3 text-[15px] text-teks-2">{isi}</div>}
        <div className="grid grid-cols-2 gap-2">
          <Tombol varian="kedua" onClick={onBatal} disabled={sibuk}>
            {teksBatal}
          </Tombol>
          <Tombol varian={bahaya ? 'bahaya' : 'utama'} onClick={onYa} disabled={sibuk || yaNonaktif}>
            {teksYa}
          </Tombol>
        </div>
      </div>
    </dialog>
  )
}
