import { useEffect, useRef, type ReactNode } from 'react'
import { Tombol } from './Tombol'

interface Props {
  buka: boolean
  judul: string
  isi?: ReactNode
  teksYa: string
  teksBatal?: string
  /** Tombol "ya" merah, untuk tindakan yang menghapus/membatalkan */
  bahaya?: boolean
  onYa: () => void
  onBatal: () => void
}

/**
 * Dialog konfirmasi (SPEC 8.4 `ConfirmDialog`) memakai <dialog> bawaan browser:
 * fokus terkunci di dalam dialog, Escape menutup.
 */
export function ConfirmDialog({ buka, judul, isi, teksYa, teksBatal = 'Batal', bahaya = false, onYa, onBatal }: Props) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (buka && !d.open) d.showModal()
    if (!buka && d.open) d.close()
  }, [buka])

  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-judul"
      onCancel={(e) => {
        e.preventDefault()
        onBatal()
      }}
      className="m-auto w-[min(92vw,420px)] rounded-kartu border border-garis bg-putih p-0 text-teks shadow-tipis backdrop:bg-hitam/50"
    >
      <div className="flex flex-col gap-4 p-5">
        <h2 id="dialog-judul" className="m-0 text-[18px] font-extrabold">
          {judul}
        </h2>
        {isi && <div className="text-[15px] text-teks-2">{isi}</div>}
        <div className="grid grid-cols-2 gap-2">
          <Tombol varian="kedua" onClick={onBatal}>
            {teksBatal}
          </Tombol>
          <Tombol varian={bahaya ? 'bahaya' : 'utama'} onClick={onYa}>
            {teksYa}
          </Tombol>
        </div>
      </div>
    </dialog>
  )
}
