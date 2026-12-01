import type { ButtonHTMLAttributes } from 'react'

export type VarianTombol = 'utama' | 'kedua' | 'teks'

const DASAR =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-tombol font-sans text-[15px] no-underline transition-colors disabled:cursor-not-allowed disabled:opacity-60'

const VARIAN: Record<VarianTombol, string> = {
  // SPEC 8.2: tombol utama 52 px, gradasi emas, teks hitam
  utama: 'min-h-[52px] w-full border-0 bg-emas-gradasi px-5 font-extrabold text-hitam',
  kedua: 'min-h-12 w-full border border-garis-2 bg-putih px-5 font-bold text-teks hover:bg-latar',
  teks: 'min-h-11 border-0 bg-transparent px-2 font-semibold text-teks-2 underline underline-offset-4 hover:text-teks',
}

/** Kelas tombol, juga untuk <Link> yang tampil seperti tombol. */
export function kelasTombol(varian: VarianTombol = 'utama', tambahan = ''): string {
  return `${DASAR} ${VARIAN[varian]} ${tambahan}`.trim()
}

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  varian?: VarianTombol
}

export function Tombol({ varian = 'utama', className = '', type = 'button', ...props }: Props) {
  return <button type={type} className={kelasTombol(varian, className)} {...props} />
}
