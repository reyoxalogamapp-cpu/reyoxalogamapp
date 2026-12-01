import { useState, type ReactNode, type Ref } from 'react'
import { angka, angkaKg, parseKg, parseRp } from '../lib/format'

interface Props {
  id: string
  label: ReactNode
  /** `rp` = Rupiah bulat, `kg` = berat 1 desimal */
  jenis: 'rp' | 'kg'
  nilai: number | null
  onUbah: (nilai: number | null) => void
  disabled?: boolean
  required?: boolean
  /** Besar (52 px, huruf 20 px) untuk form nota (mockup papan Nota) */
  besar?: boolean
  /** Bingkai hitam 2 px untuk isian utama (berat timbang) */
  tegas?: boolean
  /** Tampilkan "Rp" / "kg" di dalam kotak */
  satuan?: boolean
  placeholder?: string
  /** Teks/tombol kecil di bawah kotak */
  keterangan?: ReactNode
  masukanRef?: Ref<HTMLInputElement>
  /** Kotak di dalam tabel (papan Audit): label hanya untuk pembaca layar, angka di tengah */
  ringkas?: boolean
}

function tampil(jenis: Props['jenis'], n: number | null): string {
  if (n == null) return ''
  return jenis === 'rp' ? angka(n) : angkaKg(n)
}

/**
 * Isian angka (SPEC 8.4 `AngkaInput`): terima koma/titik. Rupiah diberi titik ribuan
 * saat mengetik ("1464000" → "1.464.000"); berat dirapikan saat kursor keluar ("12.5" → "12,5").
 */
export function AngkaInput({
  id,
  label,
  jenis,
  nilai,
  onUbah,
  disabled,
  required,
  besar = false,
  tegas = false,
  satuan = true,
  placeholder,
  keterangan,
  masukanRef,
  ringkas = false,
}: Props) {
  const [teks, setTeks] = useState(() => tampil(jenis, nilai))
  const [fokus, setFokus] = useState(false)
  const [nilaiTerakhir, setNilaiTerakhir] = useState(nilai)

  // Nilai diganti dari luar (mis. dikosongkan setelah "Tambah ke Nota") saat tidak sedang diketik.
  if (nilai !== nilaiTerakhir && (!fokus || nilai == null)) {
    setNilaiTerakhir(nilai)
    setTeks(tampil(jenis, nilai))
  }

  const parse = jenis === 'rp' ? parseRp : parseKg
  const salah = teks.trim() !== '' && parse(teks) == null

  return (
    <div className="flex min-w-0 flex-col gap-1.5 text-left">
      <label
        htmlFor={id}
        className={ringkas ? 'sr-only' : `text-teks-3 ${besar ? 'text-[12px] font-bold' : 'text-[13px] font-semibold text-teks-2'}`}
      >
        {label}
      </label>
      <div
        className={`flex items-center rounded-tombol bg-putih focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-emas-tua ${
          besar && !ringkas ? 'h-[52px]' : 'h-12'
        } ${salah ? 'border-2 border-merah' : tegas ? 'border-2 border-hitam' : 'border border-garis-2'} ${disabled ? 'opacity-60' : ''}`}
      >
        {satuan && jenis === 'rp' && <span className="pl-3 text-[15px] font-semibold text-teks-2">Rp</span>}
        <input
          id={id}
          ref={masukanRef}
          type="text"
          inputMode={jenis === 'rp' ? 'numeric' : 'decimal'}
          autoComplete="off"
          aria-invalid={salah || undefined}
          disabled={disabled}
          required={required}
          placeholder={placeholder}
          value={teks}
          onFocus={() => setFokus(true)}
          onBlur={() => {
            setFokus(false)
            setTeks(tampil(jenis, nilai))
          }}
          onChange={(e) => {
            const el = e.target
            const mentah = el.value
            const n = parse(mentah)
            if (jenis === 'rp') {
              // Titik ribuan langsung saat mengetik; kursor tetap setelah digit yang sama.
              const digitSebelum = mentah.slice(0, el.selectionStart ?? mentah.length).replace(/\D/g, '').length
              const rapi = n == null ? '' : angka(n)
              setTeks(rapi)
              requestAnimationFrame(() => {
                let i = 0
                for (let d = 0; i < rapi.length && d < digitSebelum; i++) if (/\d/.test(rapi[i])) d++
                if (document.activeElement === el) el.setSelectionRange(i, i)
              })
            } else setTeks(mentah)
            setNilaiTerakhir(n)
            onUbah(n)
          }}
          className={`h-full w-full min-w-0 bg-transparent font-sans text-teks tabular-nums placeholder:text-garis-2 focus-visible:outline-none ${
            ringkas ? 'px-1.5 text-center text-[15px] font-extrabold' : besar ? 'px-3 text-[20px] font-extrabold' : 'px-3 text-[16px] font-bold'
          }`}
        />
        {satuan && jenis === 'kg' && <span className="pr-3 text-[15px] font-semibold text-teks-2">kg</span>}
      </div>
      {keterangan}
    </div>
  )
}
