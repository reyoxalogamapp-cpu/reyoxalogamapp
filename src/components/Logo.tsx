import { useState } from 'react'
import { usePengaturan } from '../hooks/queries/pengaturan'

/**
 * Logo selalu berupa gambar, bukan teks (SPEC 8.2).
 * Ukuran: 52 px header HP, 56 px rail tablet, 44 px sidebar desktop, 104 px nota A4.
 */
export const LOGO_BAWAAN = '/logo-reyoxa.png'

interface Props {
  /** Piksel, atau ukuran CSS (mis. milimeter kertas di KertasA4) */
  ukuran: number | string
  className?: string
  /** Isi `true` bila nama usaha sudah tertulis di sebelah logo, agar pembaca layar tidak membaca dua kali */
  hiasan?: boolean
  /** URL logo usaha; kosong atau gagal dimuat → logo bawaan */
  src?: string | null
}

export function Logo({ ukuran, className, hiasan = false, src }: Props) {
  const [gagal, setGagal] = useState(false)
  return (
    <img
      src={src && !gagal ? src : LOGO_BAWAAN}
      onError={() => setGagal(true)}
      alt={hiasan ? '' : 'Logo Reyoxa Logam'}
      width={typeof ukuran === 'number' ? ukuran : undefined}
      height={typeof ukuran === 'number' ? ukuran : undefined}
      decoding="async"
      className={`shrink-0 object-contain ${className ?? ''}`}
      style={{ width: ukuran, height: ukuran }}
    />
  )
}

/**
 * Logo yang diunggah owner di Pengaturan (`pengaturan.logo_url`, SPEC 5.4).
 * Hanya untuk halaman setelah login; layar publik memakai <Logo> bawaan.
 */
export function LogoUsaha(props: Omit<Props, 'src'>) {
  const url = usePengaturan().data?.logo_url ?? null
  return <Logo key={url ?? 'bawaan'} {...props} src={url} />
}
