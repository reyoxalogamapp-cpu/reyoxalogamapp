import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Ikon, type NamaIkon } from './Ikon'

/** Grup menu berjudul, gaya daftar pengaturan (judul tebal di atas kartu putih). */
export function GrupMenu({ id, judul, children }: { id: string; judul?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={judul ? `${id}-judul` : undefined} className="flex flex-col gap-2">
      {judul && (
        <h2 id={`${id}-judul`} className="m-0 px-1 text-[15px] font-extrabold text-teks">
          {judul}
        </h2>
      )}
      <ul className="m-0 flex list-none flex-col rounded-kartu border border-garis bg-putih p-1.5 shadow-tipis">{children}</ul>
    </section>
  )
}

interface PropsBaris {
  ikon: NamaIkon
  label: string
  /** Keterangan singkat di kanan (mis. jumlah, status) */
  nilai?: ReactNode
  /** Tujuan sub-halaman; tanpa `to` baris menjadi tombol */
  to?: string
  onClick?: () => void
  disabled?: boolean
  /** Merah, untuk aksi seperti Keluar */
  bahaya?: boolean
}

/** Satu baris menu: ikon dalam kotak bulat, label, nilai di kanan, panah. Tinggi ≥ 56 px. */
export function BarisMenu({ ikon, label, nilai, to, onClick, disabled, bahaya = false }: PropsBaris) {
  const isi = (
    <>
      <span
        className={`flex size-10 shrink-0 items-center justify-center rounded-[11px] ${
          bahaya ? 'bg-merah-bg text-merah' : 'bg-latar text-teks-3'
        }`}
      >
        <Ikon nama={ikon} ukuran={20} />
      </span>
      <span className={`min-w-0 flex-1 text-[15px] font-semibold ${bahaya ? 'text-merah' : 'text-teks'}`}>{label}</span>
      {nilai != null && nilai !== '' && (
        <span className="flex max-w-[45%] min-w-0 items-center justify-end truncate text-right text-[14px] text-teks-2 tabular-nums">
          {nilai}
        </span>
      )}
      {to && <Ikon nama="lanjut" ukuran={18} tebal={2} className="shrink-0 text-garis-2" />}
    </>
  )
  const kelas =
    'flex min-h-14 w-full items-center gap-3 rounded-tombol px-2.5 py-2 text-left font-sans no-underline transition-colors hover:bg-latar'
  return (
    <li>
      {to ? (
        <Link to={to} className={kelas}>
          {isi}
        </Link>
      ) : (
        <button
          type="button"
          onClick={onClick}
          disabled={disabled}
          className={`${kelas} cursor-pointer border-0 bg-transparent disabled:cursor-not-allowed disabled:opacity-60`}
        >
          {isi}
        </button>
      )}
    </li>
  )
}
