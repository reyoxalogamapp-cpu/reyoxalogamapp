import { useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { useAkunSaya } from '../hooks/queries/akun'
import { usePengaturan } from '../hooks/queries/pengaturan'
import { AkunContext } from '../hooks/usePeran'
import { useSesi } from '../hooks/useSesi'
import { keluar } from '../lib/auth'
import { galatDariUrl } from '../lib/pesanAuth'
import BelumTerdaftar from '../pages/BelumTerdaftar'
import { LayarMemuat } from './LayarMemuat'
import { LayarPublik } from './LayarPublik'
import { Tombol } from './Tombol'

/**
 * Penjaga semua halaman aplikasi (SPEC 6):
 * belum login → /masuk; login tapi email tidak terdaftar/aktif → "Akun belum terdaftar"
 * tanpa menu; terdaftar → peran disimpan di context dan aplikasi tampil.
 */
export function WajibMasuk() {
  const sesi = useSesi()
  const lokasi = useLocation()
  const email = sesi.status === 'masuk' ? sesi.email : undefined
  const akun = useAkunSaya(email || undefined)
  // Dimuat sekali di depan supaya logo usaha di shell tidak berkedip dari logo bawaan.
  // Galat tidak menghalangi aplikasi (logo bawaan dipakai).
  const pengaturan = usePengaturan(!!akun.data)

  if (sesi.status === 'memuat') return <LayarMemuat />

  if (sesi.status === 'keluar') {
    return (
      <Navigate
        to="/masuk"
        replace
        state={{ dari: lokasi.pathname + lokasi.search, galat: galatDariUrl(window.location.href) }}
      />
    )
  }

  // Datang dari link "atur password" di email, tetapi mendarat di halaman lain.
  if (sesi.pemulihan) return <Navigate to="/atur-password" replace />

  if (!email) return <BelumTerdaftar email={null} />
  if (akun.isPending) return <LayarMemuat />
  if (akun.isError) return <GagalMemeriksaAkun ulangi={() => akun.refetch()} />
  if (!akun.data) return <BelumTerdaftar email={email} />
  if (pengaturan.isPending) return <LayarMemuat />

  return (
    <AkunContext value={akun.data}>
      <Outlet />
    </AkunContext>
  )
}

/** Internet putus saat memeriksa akun: jangan sampai dianggap "belum terdaftar". */
function GagalMemeriksaAkun({ ulangi }: { ulangi: () => void }) {
  const [sedang, setSedang] = useState(false)
  return (
    <LayarPublik>
      <p className="m-0 text-[16px] font-extrabold text-teks">Tidak bisa memeriksa akun</p>
      <p className="mt-2 mb-4 text-[14px] text-teks-2">Periksa internet lalu coba lagi.</p>
      <div className="flex flex-col gap-2">
        <Tombol onClick={ulangi}>Coba lagi</Tombol>
        <Tombol
          varian="kedua"
          disabled={sedang}
          onClick={async () => {
            setSedang(true)
            await keluar()
          }}
        >
          Keluar
        </Tombol>
      </div>
    </LayarPublik>
  )
}
