import { IsiHalaman } from '../components/IsiHalaman'
import { PageHeader } from '../components/PageHeader'
import { usePeran } from '../hooks/usePeran'
import { AkunSaya } from './pengaturan/AkunSaya'
import { DaftarCustomer } from './pengaturan/DaftarCustomer'
import { DaftarPengguna } from './pengaturan/DaftarPengguna'
import { DataUsaha } from './pengaturan/DataUsaha'
import { HargaHariIni } from './pengaturan/HargaHariIni'
import { JenisLogam } from './pengaturan/JenisLogam'
import { KasAwal } from './pengaturan/KasAwal'
import { StokAwal } from './pengaturan/StokAwal'

const LOMPAT_OWNER = [
  { id: 'harga', teks: 'Harga' },
  { id: 'stok-awal', teks: 'Stok awal' },
  { id: 'jenis-logam', teks: 'Jenis logam' },
  { id: 'usaha', teks: 'Data usaha' },
  { id: 'kas-awal', teks: 'Kas awal' },
  { id: 'customer', teks: 'Customer' },
  { id: 'pengguna', teks: 'Pengguna' },
]

/**
 * Pengaturan (SPEC 7). Owner: semua bagian. Admin: hanya Harga hari ini dan Customer.
 * HP satu kolom; tablet & desktop dua kolom kartu (SPEC 8.3).
 */
export default function Pengaturan() {
  const owner = usePeran() === 'owner'
  return (
    <>
      <PageHeader judul="Pengaturan" kembali="/" />
      <IsiHalaman>
        <AkunSaya />
        {owner && (
          <nav aria-label="Lompat ke bagian" className="-mx-4 overflow-x-auto px-4 tablet:mx-0 tablet:px-0">
            <ul className="m-0 flex w-max list-none gap-2 p-0 tablet:w-auto tablet:flex-wrap">
              {LOMPAT_OWNER.map((l) => (
                <li key={l.id}>
                  <a
                    href={`#${l.id}`}
                    className="flex min-h-11 items-center rounded-full border border-garis-2 bg-putih px-4 text-[14px] font-semibold whitespace-nowrap text-teks no-underline hover:bg-latar"
                  >
                    {l.teks}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <div className="grid items-start gap-3 tablet:grid-cols-2 desktop:gap-[18px]">
          <div className="flex min-w-0 flex-col gap-3 desktop:gap-[18px]">
            <HargaHariIni />
            {owner && <StokAwal />}
            {owner && <JenisLogam />}
          </div>
          <div className="flex min-w-0 flex-col gap-3 desktop:gap-[18px]">
            {owner && <DataUsaha />}
            {owner && <KasAwal />}
            <DaftarCustomer />
            {owner && <DaftarPengguna />}
          </div>
        </div>
      </IsiHalaman>
    </>
  )
}
