import { bulanIni, geserBulan, namaBulan } from '../lib/tanggal'
import { Ikon } from './Ikon'

interface Props {
  /** "YYYY-MM" */
  nilai: string
  onUbah: (bulan: string) => void
  /** Bulan terakhir yang boleh dipilih. Bawaan: bulan ini (Jakarta). */
  maks?: string
  /** Bulan paling awal yang boleh dipilih (mis. bulan mulai usaha) */
  min?: string
  className?: string
}

/** Pemilih bulan ‹ November 2026 › (SPEC 8.4 `MonthPicker`). */
export function MonthPicker({ nilai, onUbah, maks = bulanIni(), min, className = '' }: Props) {
  const tombol =
    'flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-tombol border-0 bg-transparent text-teks hover:bg-latar disabled:cursor-not-allowed disabled:opacity-35'
  return (
    <div role="group" aria-label="Pilih bulan" className={`flex items-center gap-1 rounded-tombol border border-garis-2 bg-putih ${className}`}>
      <button
        type="button"
        aria-label="Bulan sebelumnya"
        className={tombol}
        disabled={min != null && nilai <= min}
        onClick={() => onUbah(geserBulan(nilai, -1))}
      >
        <Ikon nama="kembali" tebal={2} />
      </button>
      <span aria-live="polite" className="min-w-0 flex-1 text-center text-[15px] font-bold whitespace-nowrap">
        {namaBulan(nilai)}
      </span>
      <button
        type="button"
        aria-label="Bulan berikutnya"
        className={tombol}
        disabled={nilai >= maks}
        onClick={() => onUbah(geserBulan(nilai, 1))}
      >
        <Ikon nama="lanjut" tebal={2} />
      </button>
    </div>
  )
}
