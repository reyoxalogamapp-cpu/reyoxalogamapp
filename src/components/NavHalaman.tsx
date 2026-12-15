import { Ikon } from './Ikon'
import { nomorHalaman } from '../lib/halaman'

interface Props {
  halaman: number
  jumlahHalaman: number
  onPilih: (halaman: number) => void
  /** Halaman baru sedang dimuat: tombol dikunci */
  sibuk?: boolean
}

/**
 * Pindah halaman daftar: Sebelumnya · nomor halaman (tablet & desktop) / "2 dari 5" (HP) · Berikutnya.
 * Tidak tampil bila hanya satu halaman.
 */
export function NavHalaman({ halaman, jumlahHalaman, onPilih, sibuk = false }: Props) {
  if (jumlahHalaman <= 1) return null
  const pertama = halaman <= 1
  const terakhir = halaman >= jumlahHalaman
  return (
    <nav aria-label="Halaman daftar nota" className="flex items-center justify-between gap-2 rounded-kartu border border-garis bg-putih p-2 shadow-tipis">
      <button
        type="button"
        disabled={pertama || sibuk}
        onClick={() => onPilih(halaman - 1)}
        className="group inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-tombol px-3 font-sans text-[14px] font-bold text-teks transition-colors hover:bg-latar disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent"
      >
        <span className="flex transition-transform duration-200 group-enabled:group-hover:-translate-x-0.5">
          <Ikon nama="kembali" ukuran={18} tebal={2.4} />
        </span>
        Sebelumnya
      </button>

      <ol className="m-0 hidden list-none items-center gap-1 p-0 tablet:flex">
        {nomorHalaman(halaman, jumlahHalaman).map((n, i) =>
          n === '…' ? (
            <li key={`jeda-${i}`} aria-hidden="true" className="w-6 text-center font-bold text-teks-2">
              …
            </li>
          ) : (
            <li key={n}>
              <button
                type="button"
                aria-label={`Halaman ${n}`}
                aria-current={n === halaman ? 'page' : undefined}
                disabled={sibuk && n !== halaman}
                onClick={() => n !== halaman && onPilih(n)}
                className={`flex size-11 cursor-pointer items-center justify-center rounded-full font-sans text-[14px] font-bold tabular-nums transition-colors ${
                  n === halaman ? 'animate-pop bg-emas-gradasi text-hitam shadow-tipis' : 'text-teks hover:bg-latar'
                }`}
              >
                {n}
              </button>
            </li>
          ),
        )}
      </ol>
      <p className="m-0 text-[14px] font-extrabold tabular-nums tablet:hidden">
        {halaman} <span className="font-semibold text-teks-2">dari {jumlahHalaman}</span>
      </p>

      <button
        type="button"
        disabled={terakhir || sibuk}
        onClick={() => onPilih(halaman + 1)}
        className="group inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-tombol bg-hitam px-3.5 font-sans text-[14px] font-bold text-emas-terang transition-colors hover:bg-hitam-2 disabled:cursor-default disabled:bg-latar disabled:text-teks-2 disabled:opacity-60"
      >
        Berikutnya
        <span className="flex transition-transform duration-200 group-enabled:group-hover:translate-x-0.5">
          <Ikon nama="lanjut" ukuran={18} tebal={2.4} />
        </span>
      </button>
    </nav>
  )
}
