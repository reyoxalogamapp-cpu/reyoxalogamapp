import { Link } from 'react-router'
import { tanggalPanjang, tanggalPendek } from '../lib/tanggal'
import { Ikon } from './Ikon'
import { LogoUsaha } from './Logo'

interface Props {
  judul: string
  /** Baris kecil di bawah judul. Bawaan: tanggal hari ini (Asia/Jakarta). */
  sub?: string
  /** Tujuan tombol kembali di HP. Kosongkan untuk Beranda. */
  kembali?: string
  /** Header Beranda HP: logo + "Reyoxa Logam" + tanggal (mockup papan Main). */
  beranda?: boolean
}

/**
 * Judul halaman.
 * - HP: header hitam dengan garis emas 3 px (SPEC 8.3).
 * - Tablet/desktop: judul di atas latar terang (logo sudah ada di rail/sidebar).
 */
export function PageHeader({ judul, sub, kembali, beranda = false }: Props) {
  return (
    <>
      {beranda ? <HeaderBerandaHp /> : <HeaderHp judul={judul} sub={sub ?? tanggalPendek()} kembali={kembali} />}

      <header className="hidden flex-col gap-0.5 px-5 pt-[18px] tablet:flex desktop:px-9 desktop:pt-7">
        <span className="text-[13px] text-teks-2">{sub ?? tanggalPanjang()}</span>
        <h1 className="m-0 text-[24px] leading-tight font-extrabold text-hitam desktop:text-[28px]">{judul}</h1>
      </header>
    </>
  )
}

function HeaderBerandaHp() {
  return (
    <header className="area-gelap border-b-[3px] border-emas-garis bg-hitam px-5 pt-[26px] pb-5 tablet:hidden">
      <div className="flex items-center gap-3">
        <LogoUsaha ukuran={52} hiasan />
        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="m-0 text-[16px] font-extrabold text-putih">Reyoxa Logam</h1>
          <span className="text-[12px] text-krem-garis">{tanggalPendek()}</span>
        </div>
        <Link
          to="/pengaturan"
          aria-label="Pengaturan"
          className="flex size-11 shrink-0 items-center justify-center rounded-tombol text-krem-garis"
        >
          <Ikon nama="pengaturan" />
        </Link>
      </div>
    </header>
  )
}

function HeaderHp({ judul, sub, kembali }: { judul: string; sub: string; kembali?: string }) {
  return (
    <header className="area-gelap border-b-[3px] border-emas-garis bg-hitam px-4 pt-[22px] pb-4 tablet:hidden">
      <div className="flex items-center gap-2">
        {kembali && (
          <Link
            to={kembali}
            aria-label="Kembali"
            className="flex size-11 shrink-0 items-center justify-center rounded-tombol text-putih"
          >
            <Ikon nama="kembali" tebal={2} />
          </Link>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="m-0 text-[20px] leading-tight font-extrabold text-putih">{judul}</h1>
          <span className="text-[12px] text-krem-garis">{sub}</span>
        </div>
      </div>
    </header>
  )
}
