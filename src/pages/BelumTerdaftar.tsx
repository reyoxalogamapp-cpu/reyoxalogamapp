import { LayarPublik } from '../components/LayarPublik'

/**
 * Ditampilkan bila sudah login tetapi email tidak ada / tidak aktif di tabel `pengguna` (SPEC 6).
 * Bukan rute sendiri: Fase 2 menampilkannya sebagai pengganti seluruh aplikasi, lengkap dengan tombol Keluar.
 */
export default function BelumTerdaftar() {
  return (
    <LayarPublik>
      <p className="m-0 text-[16px] font-extrabold">Akun belum terdaftar.</p>
      <p className="mt-2 mb-0 text-[14px] text-teks-2">Hubungi owner Reyoxa Logam.</p>
    </LayarPublik>
  )
}
