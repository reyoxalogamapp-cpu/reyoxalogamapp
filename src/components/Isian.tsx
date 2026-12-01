import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'

const LABEL = 'text-[13px] font-semibold text-teks-2'
// 16 px agar Safari iPhone tidak memperbesar layar saat isian disentuh
const KOTAK = 'w-full rounded-tombol border border-garis-2 bg-putih px-3 font-sans text-[16px] text-teks disabled:opacity-60'

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  id: string
  label: string
}

/** Kolom isian berlabel (SPEC 8.2: input 48 px, sudut 12 px, garis `garis-2`). */
export function Isian({ id, label, className = '', ...input }: Props) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 text-left">
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <input id={id} className={`h-12 ${KOTAK} ${className}`} {...input} />
    </div>
  )
}

interface PropsPanjang extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  id: string
  label: string
}

/** Isian beberapa baris (alamat, catatan). */
export function IsianPanjang({ id, label, className = '', rows = 3, ...input }: PropsPanjang) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 text-left">
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <textarea id={id} rows={rows} className={`min-h-12 py-2.5 leading-snug ${KOTAK} ${className}`} {...input} />
    </div>
  )
}

interface PropsPilihan extends SelectHTMLAttributes<HTMLSelectElement> {
  id: string
  label: string
  pilihan: { nilai: string; teks: string }[]
}

export function Pilihan({ id, label, pilihan, className = '', ...select }: PropsPilihan) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 text-left">
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <select id={id} className={`h-12 ${KOTAK} ${className}`} {...select}>
        {pilihan.map((p) => (
          <option key={p.nilai} value={p.nilai}>
            {p.teks}
          </option>
        ))}
      </select>
    </div>
  )
}
