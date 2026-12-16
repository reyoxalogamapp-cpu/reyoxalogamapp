import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Ikon } from './Ikon'

/**
 * Tautan berbentuk pil dengan panah dalam lingkaran (pengganti teks bergaris bawah di Beranda).
 * Tinggi 44 px; panah bergeser & lingkaran menjadi emas saat diarahkan.
 */
export function TautanPil({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="group inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-krem-garis bg-krem py-1 pr-1 pl-3.5 text-[13px] font-bold whitespace-nowrap text-emas-gelap no-underline transition-[border-color,transform] duration-200 hover:border-emas-garis active:scale-[0.97]"
    >
      {children}
      <PanahBulat />
    </Link>
  )
}

/**
 * Lingkaran berpanah (hiasan): di dalam tautan/kartu yang punya kelas `group`, panah bergeser
 * dan lingkaran berubah emas saat diarahkan. Latar lingkaran: `putih` (di atas krem),
 * `abu` (di atas kartu putih), `gelap` (hitam, untuk kartu krem yang perlu menonjol).
 */
export function PanahBulat({ latar = 'putih' }: { latar?: 'putih' | 'abu' | 'gelap' }) {
  return (
    <span
      aria-hidden="true"
      className={`flex size-8 shrink-0 items-center justify-center rounded-full transition-colors duration-300 group-hover:bg-emas-gradasi group-hover:text-hitam ${
        latar === 'gelap' ? 'bg-hitam text-emas-terang' : latar === 'abu' ? 'bg-latar text-emas-tua' : 'bg-putih text-emas-tua'
      }`}
    >
      <Ikon nama="lanjut" ukuran={15} tebal={2.4} className="transition-transform duration-300 group-hover:translate-x-0.5" />
    </span>
  )
}
