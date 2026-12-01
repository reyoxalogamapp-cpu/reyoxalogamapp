import { useState } from 'react'
import { LayarPublik } from '../components/LayarPublik'
import { Tombol } from '../components/Tombol'
import { keluar } from '../lib/auth'

/**
 * Sudah login, tetapi email tidak ada / tidak aktif di tabel `pengguna` (SPEC 6, skenario 1).
 * Bukan rute sendiri: <WajibMasuk> menampilkannya sebagai pengganti seluruh aplikasi, tanpa menu.
 */
export default function BelumTerdaftar({ email }: { email: string | null }) {
  const [sedang, setSedang] = useState(false)
  return (
    <LayarPublik>
      <h2 className="m-0 text-[18px] font-extrabold text-teks">Akun belum terdaftar.</h2>
      <p className="mt-2 mb-0 text-[15px] text-teks-2">Hubungi owner Reyoxa Logam.</p>
      {email && (
        <p className="mt-4 mb-0 rounded-tombol bg-latar px-3 py-2.5 text-[14px] text-teks-3">
          Anda masuk sebagai
          <strong className="block font-bold wrap-anywhere text-teks">{email}</strong>
        </p>
      )}
      <Tombol
        varian="kedua"
        className="mt-5"
        disabled={sedang}
        onClick={async () => {
          setSedang(true)
          await keluar()
        }}
      >
        {sedang ? 'Keluar…' : 'Keluar'}
      </Tombol>
    </LayarPublik>
  )
}
