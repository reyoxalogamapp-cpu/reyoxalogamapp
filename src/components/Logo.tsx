/**
 * Logo selalu berupa gambar, bukan teks (SPEC 8.2).
 * Ukuran: 52 px header HP, 56 px rail tablet, 44 px sidebar desktop, 104 px nota A4.
 * Fase 3: sumber diganti `pengaturan.logo_url` bila sudah diunggah owner.
 */
export const LOGO_BAWAAN = '/logo-reyoxa.png'

interface Props {
  ukuran: number
  className?: string
  /** Isi `true` bila nama usaha sudah tertulis di sebelah logo, agar pembaca layar tidak membaca dua kali */
  hiasan?: boolean
}

export function Logo({ ukuran, className, hiasan = false }: Props) {
  return (
    <img
      src={LOGO_BAWAAN}
      alt={hiasan ? '' : 'Logo Reyoxa Logam'}
      width={ukuran}
      height={ukuran}
      decoding="async"
      className={`shrink-0 object-contain ${className ?? ''}`}
      style={{ width: ukuran, height: ukuran }}
    />
  )
}
