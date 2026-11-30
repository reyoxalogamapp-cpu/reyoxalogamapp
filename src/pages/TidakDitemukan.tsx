import { Link } from 'react-router'
import { EmptyState } from '../components/EmptyState'
import { IsiHalaman } from '../components/IsiHalaman'
import { PageHeader } from '../components/PageHeader'

export default function TidakDitemukan() {
  return (
    <>
      <PageHeader judul="Halaman tidak ditemukan" kembali="/" />
      <IsiHalaman>
        <EmptyState judul="Halaman ini tidak ada" keterangan="Mungkin alamatnya salah ketik.">
          <Link
            to="/"
            className="mt-2 flex min-h-[52px] items-center justify-center rounded-tombol bg-emas-gradasi px-6 font-extrabold text-hitam no-underline"
          >
            Ke Beranda
          </Link>
        </EmptyState>
      </IsiHalaman>
    </>
  )
}
