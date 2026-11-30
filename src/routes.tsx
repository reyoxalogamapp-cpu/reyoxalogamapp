import { createBrowserRouter } from 'react-router'
import { AppShell } from './components/AppShell'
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
 * Fase 2: rute di dalam AppShell dijaga login; /buku dan /laporan khusus owner.
 */
export const router = createBrowserRouter([
  // Publik (tanpa menu)
  { path: '/masuk', Component: Masuk, ErrorBoundary: HalamanGalat },
  { path: '/atur-password', Component: AturPassword, ErrorBoundary: HalamanGalat },

  // Aplikasi (dengan header / nav bawah / rail / sidebar)
  {
    Component: AppShell,
    ErrorBoundary: HalamanGalat,
    children: [
      { index: true, Component: Beranda },
      { path: 'nota', Component: DaftarNota },
      { path: 'nota/baru', Component: NotaBaru },
      { path: 'nota/:id', Component: NotaDetail },
      { path: 'audit', Component: Audit },
      { path: 'buku', Component: BukuBesar },
      { path: 'laporan', Component: Laporan },
      { path: 'pengaturan', Component: Pengaturan },
      { path: '*', Component: TidakDitemukan },
    ],
  },
])
