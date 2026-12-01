import { angka, angkaKg } from '../lib/format'

interface Props {
  nama: string
  stokKg: number
  hpp: number
  terpilih: boolean
  onPilih: () => void
}

/** Kartu jenis logam (SPEC 7.1 & 8.4 `LogamCard`): terpilih = gradasi emas. */
export function LogamCard({ nama, stokKg, hpp, terpilih, onPilih }: Props) {
  return (
    <button
      type="button"
      aria-pressed={terpilih}
      onClick={onPilih}
      className={`flex min-h-[72px] min-w-0 cursor-pointer flex-col items-start gap-0.5 rounded-[14px] border-2 px-3 py-2.5 text-left font-sans ${
        terpilih ? 'border-emas bg-emas-gradasi text-hitam' : 'border-garis bg-putih text-teks hover:border-garis-2'
      }`}
    >
      <span className="text-[15px] font-extrabold">{nama}</span>
      <span className="text-[12px] tabular-nums">Stok {angkaKg(stokKg)} kg</span>
      <span className="text-[12px] tabular-nums">{hpp > 0 ? `HPP rata-rata ${angka(hpp)}` : 'HPP belum ada'}</span>
    </button>
  )
}
