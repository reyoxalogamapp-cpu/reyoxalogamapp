import type { InputHTMLAttributes } from 'react'

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  id: string
  label: string
}

/** Kolom isian berlabel (SPEC 8.2: input 48 px, sudut 12 px, garis `garis-2`). */
export function Isian({ id, label, className = '', ...input }: Props) {
  return (
    <div className="flex flex-col gap-1.5 text-left">
      <label htmlFor={id} className="text-[13px] font-semibold text-teks-2">
        {label}
      </label>
      {/* 16 px agar Safari iPhone tidak memperbesar layar saat input disentuh */}
      <input
        id={id}
        className={`h-12 w-full rounded-tombol border border-garis-2 bg-putih px-3 font-sans text-[16px] text-teks ${className}`}
        {...input}
      />
    </div>
  )
}
