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
import TidakDitemukan from './pages/TidakDitemukan'

/**
 * Rute sesuai SPEC Bagian 7.
 * - /masuk dan /atur-password publik.
 * - Selain itu wajib login dengan email terdaftar (<WajibMasuk>).
 * - /buku dan /laporan khusus owner (<KhususOwner>); admin dialihkan ke Beranda.
 *   /pengaturan terbuka untuk admin (Fase 3 membatasi isinya ke harga hari ini & customer).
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
            ],
          },
          { path: 'pengaturan', Component: Pengaturan },
          { path: '*', Component: TidakDitemukan },
        ],
      },
    ],
  },
])
