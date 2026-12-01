import { useState } from 'react'
import { angka, angkaKg, parseKg, parseRp } from '../lib/format'

interface Props {
  id: string
  label: string
  /** `rp` = Rupiah bulat, `kg` = berat 1 desimal */
  jenis: 'rp' | 'kg'
  nilai: number | null
  onUbah: (nilai: number | null) => void
  disabled?: boolean
  required?: boolean
}

function tampil(jenis: Props['jenis'], n: number | null): string {
  if (n == null) return ''
  return jenis === 'rp' ? angka(n) : angkaKg(n)
}

/**
 * Isian angka (SPEC 8.4 `AngkaInput`): terima koma/titik, rapikan jadi format
 * ribuan saat kursor keluar ("1464000" → "1.464.000", "12.5" → "12,5").
 */
export function AngkaInput({ id, label, jenis, nilai, onUbah, disabled, required }: Props) {
  const [teks, setTeks] = useState(() => tampil(jenis, nilai))
  const [fokus, setFokus] = useState(false)
  const [nilaiTerakhir, setNilaiTerakhir] = useState(nilai)

  // Nilai diganti dari luar (mis. data dimuat ulang) saat tidak sedang diketik.
  if (!fokus && nilai !== nilaiTerakhir) {
    setNilaiTerakhir(nilai)
    setTeks(tampil(jenis, nilai))
  }

  const parse = jenis === 'rp' ? parseRp : parseKg
  const salah = teks.trim() !== '' && parse(teks) == null

  return (
    <div className="flex min-w-0 flex-col gap-1.5 text-left">
      <label htmlFor={id} className="text-[13px] font-semibold text-teks-2">
        {label}
      </label>
      <div
        className={`flex h-12 items-center rounded-tombol border bg-putih focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-emas-tua ${
          salah ? 'border-merah' : 'border-garis-2'
        } ${disabled ? 'opacity-60' : ''}`}
      >
        {jenis === 'rp' && <span className="pl-3 text-[15px] font-semibold text-teks-2">Rp</span>}
        <input
          id={id}
          type="text"
          inputMode={jenis === 'rp' ? 'numeric' : 'decimal'}
          autoComplete="off"
          aria-invalid={salah || undefined}
          disabled={disabled}
          required={required}
          value={teks}
          onFocus={() => setFokus(true)}
          onBlur={() => {
            setFokus(false)
            setTeks(tampil(jenis, nilai))
          }}
          onChange={(e) => {
            setTeks(e.target.value)
            const n = parse(e.target.value)
            setNilaiTerakhir(n)
            onUbah(n)
          }}
          className="h-full w-full min-w-0 bg-transparent px-3 font-sans text-[16px] font-bold text-teks tabular-nums focus-visible:outline-none"
        />
        {jenis === 'kg' && <span className="pr-3 text-[15px] font-semibold text-teks-2">kg</span>}
      </div>
    </div>
  )
}
