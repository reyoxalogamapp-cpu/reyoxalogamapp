import type { ButtonHTMLAttributes } from 'react'

export type VarianTombol = 'utama' | 'kedua' | 'teks' | 'bahaya' | 'garisMerah' | 'garisHitam'

const DASAR =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-tombol font-sans text-[15px] no-underline transition-colors disabled:cursor-not-allowed disabled:opacity-60'

const VARIAN: Record<VarianTombol, string> = {
  // SPEC 8.2: tombol utama 52 px, gradasi emas, teks hitam
  utama: 'min-h-[52px] border-0 bg-emas-gradasi px-5 font-extrabold text-hitam',
  kedua: 'min-h-12 border border-garis-2 bg-putih px-5 font-bold text-teks hover:bg-latar',
  teks: 'min-h-11 border-0 bg-transparent px-2 font-semibold text-teks-2 underline underline-offset-4 hover:text-teks',
  bahaya: 'min-h-[52px] border-0 bg-merah px-5 font-extrabold text-putih',
  garisMerah: 'min-h-12 border-2 border-merah bg-putih px-5 font-bold text-merah hover:bg-merah-bg',
  // Tombol kedua yang sejajar dengan tombol utama (papan Struk: "Print A4")
  garisHitam: 'min-h-[52px] border-2 border-hitam bg-putih px-5 font-extrabold text-hitam hover:bg-latar',
}

/**
 * Kelas tombol, juga untuk <Link> yang tampil seperti tombol.
 * `penuh` = selebar wadah (bawaan untuk semua varian kecuali `teks`).
 */
export function kelasTombol(varian: VarianTombol = 'utama', tambahan = '', penuh = varian !== 'teks'): string {
  return `${DASAR} ${VARIAN[varian]} ${penuh ? 'w-full' : ''} ${tambahan}`.trim()
}

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  varian?: VarianTombol
  /** false = selebar isinya (mis. tombol Simpan di bar bawah) */
  penuh?: boolean
}

export function Tombol({ varian = 'utama', penuh, className = '', type = 'button', ...props }: Props) {
  return <button type={type} className={kelasTombol(varian, className, penuh)} {...props} />
}
