import { useState } from 'react'
import { Badge } from '../../components/Badge'
import { Tombol } from '../../components/Tombol'
import { useAkun } from '../../hooks/usePeran'
import { keluar } from '../../lib/auth'

/** Siapa yang sedang masuk + tombol Keluar (hanya dari perangkat ini). */
export function AkunSaya() {
  const akun = useAkun()
  const [sedang, setSedang] = useState(false)
  return (
    <section
      aria-labelledby="judul-akun"
      className="flex flex-col gap-4 rounded-kartu border border-garis bg-putih p-4 shadow-tipis desktop:flex-row desktop:items-center desktop:justify-between"
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <h2 id="judul-akun" className="m-0 text-[13px] font-semibold text-teks-2">
          Masuk sebagai
        </h2>
        <p className="m-0 flex flex-wrap items-center gap-2 text-[16px] font-extrabold text-teks">
          {akun.nama} <Badge varian="emas">{akun.peran === 'owner' ? 'Owner' : 'Admin'}</Badge>
        </p>
        <p className="m-0 text-[14px] wrap-anywhere text-teks-2">{akun.email}</p>
      </div>
      <Tombol
        varian="kedua"
        className="desktop:w-auto desktop:min-w-40"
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
