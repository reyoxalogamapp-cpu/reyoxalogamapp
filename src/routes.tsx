import { createBrowserRouter } from 'react-router'
import { AppShell } from './components/AppShell'
import { KhususOwner } from './components/KhususOwner'
import { WajibMasuk } from './components/WajibMasuk'
import AturPassword from './pages/AturPassword'
import Audit from './pages/Audit'
import Beranda from './pages/Beranda'
import BukuBesar from './pages/BukuBesar'
import DaftarNota from './pages/DaftarNota'
import HalamanGalat from './pages/HalamanGalat'
import Laporan from './pages/Laporan'
import Masuk from './pages/Masuk'
import NotaBaru from './pages/NotaBaru'
import NotaDetail from './pages/NotaDetail'
import Pengaturan from './pages/Pengaturan'
import { PengaturanCustomer } from './pages/pengaturan/DaftarCustomer'
import { PengaturanPengguna } from './pages/pengaturan/DaftarPengguna'
import { PengaturanLogo, PengaturanUsaha } from './pages/pengaturan/DataUsaha'
import { PengaturanLogam } from './pages/pengaturan/JenisLogam'
import { PengaturanKas } from './pages/pengaturan/KasAwal'
import { PengaturanStokAwal } from './pages/pengaturan/StokAwal'
import TidakDitemukan from './pages/TidakDitemukan'

/**
 * Rute sesuai SPEC Bagian 7.
 * - /masuk dan /atur-password publik.
 * - Selain itu wajib login dengan email terdaftar (<WajibMasuk>).
 * - /buku, /laporan, dan sub-halaman Pengaturan selain Customer khusus owner (<KhususOwner>);
 *   admin dialihkan ke Beranda. /pengaturan dan /pengaturan/customer terbuka untuk admin.
 */
export const router = createBrowserRouter([
  { path: '/masuk', Component: Masuk, ErrorBoundary: HalamanGalat },
  { path: '/atur-password', Component: AturPassword, ErrorBoundary: HalamanGalat },

  {
    Component: WajibMasuk,
    ErrorBoundary: HalamanGalat,
    children: [
      {
        Component: AppShell,
        children: [
          { index: true, Component: Beranda },
          { path: 'nota', Component: DaftarNota },
          { path: 'nota/baru', Component: NotaBaru },
          { path: 'nota/:id', Component: NotaDetail },
          { path: 'audit', Component: Audit },
          {
            Component: KhususOwner,
            children: [
              { path: 'buku', Component: BukuBesar },
              { path: 'laporan', Component: Laporan },
              { path: 'pengaturan/usaha', Component: PengaturanUsaha },
              { path: 'pengaturan/logo', Component: PengaturanLogo },
              { path: 'pengaturan/kas', Component: PengaturanKas },
              { path: 'pengaturan/logam', Component: PengaturanLogam },
              { path: 'pengaturan/stok-awal', Component: PengaturanStokAwal },
              { path: 'pengaturan/pengguna', Component: PengaturanPengguna },
            ],
          },
          { path: 'pengaturan', Component: Pengaturan },
          { path: 'pengaturan/customer', Component: PengaturanCustomer },
          { path: '*', Component: TidakDitemukan },
        ],
      },
    ],
  },
])
