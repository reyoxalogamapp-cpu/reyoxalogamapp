import { useState } from 'react'
import { EmptyState } from '../components/EmptyState'
import { IsiHalaman } from '../components/IsiHalaman'
import { PageHeader } from '../components/PageHeader'
import { Tombol } from '../components/Tombol'
import { useAkun } from '../hooks/usePeran'
import { keluar } from '../lib/auth'

export default function Pengaturan() {
  return (
    <>
      <PageHeader judul="Pengaturan" kembali="/" />
      <IsiHalaman>
        <div className="flex flex-col gap-4">
          <AkunSaya />
          <EmptyState
            judul="Pengaturan lain masih kosong"
            keterangan="Isinya dibuat pada Fase 3: data usaha dan logo, jenis logam dan harga hari ini, stok awal, kas awal, customer, dan pengguna."
          />
        </div>
      </IsiHalaman>
    </>
  )
}

/** Siapa yang sedang masuk + tombol Keluar (hanya dari perangkat ini). */
function AkunSaya() {
  const akun = useAkun()
  const [sedang, setSedang] = useState(false)
  return (
    <section
      aria-labelledby="judul-akun"
      className="flex flex-col gap-4 rounded-kartu border border-garis bg-putih p-4 shadow-tipis tablet:flex-row tablet:items-center tablet:justify-between"
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <h2 id="judul-akun" className="m-0 text-[13px] font-semibold text-teks-2">
          Masuk sebagai
        </h2>
        <p className="m-0 text-[16px] font-extrabold text-teks">
          {akun.nama}{' '}
          <span className="ml-1 inline-block rounded-full bg-krem px-2.5 py-0.5 align-middle text-[12px] font-bold text-emas-gelap">
            {akun.peran === 'owner' ? 'Owner' : 'Admin'}
          </span>
        </p>
        <p className="m-0 text-[14px] wrap-anywhere text-teks-2">{akun.email}</p>
      </div>
      <Tombol
        varian="kedua"
        className="tablet:w-auto tablet:min-w-40"
        disabled={sedang}
        onClick={async () => {
          setSedang(true)
          await keluar()
        }}
      >
        {sedang ? 'Keluar…' : 'Keluar'}
      </Tombol>
    </section>
  )
}
