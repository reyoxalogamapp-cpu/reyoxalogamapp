import { createBrowserRouter } from 'react-router'
import { AkarAplikasi } from './components/AkarAplikasi'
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
import { PengaturanPenyimpanan } from './pages/pengaturan/Penyimpanan'
import { PengaturanStokAwal } from './pages/pengaturan/StokAwal'
import SisaBelumLunas from './pages/SisaBelumLunas'
import CatatHutangPiutang from './pages/CatatHutangPiutang'
import DetailHutangPiutang from './pages/DetailHutangPiutang'
import CatatSaldo from './pages/CatatSaldo'
import SaldoCustomer from './pages/SaldoCustomer'
import SaldoDetail from './pages/SaldoDetail'
import TidakDitemukan from './pages/TidakDitemukan'
import UbahNota from './pages/UbahNota'

/**
 * Rute sesuai SPEC Bagian 7.
 * - /masuk dan /atur-password publik.
 * - Selain itu wajib login dengan email terdaftar (<WajibMasuk>).
 * - /buku, /laporan, dan sub-halaman Pengaturan selain Customer khusus owner (<KhususOwner>);
 *   admin dialihkan ke Beranda. /pengaturan, /pengaturan/customer, dan /pengaturan/penyimpanan terbuka untuk admin.
 */
export const router = createBrowserRouter([
  {
    // Akar semua rute: judul tab per halaman (handle.judul)
    Component: AkarAplikasi,
    ErrorBoundary: HalamanGalat,
    children: [
      { path: '/masuk', Component: Masuk, ErrorBoundary: HalamanGalat, handle: { judul: 'Masuk' } },
      { path: '/atur-password', Component: AturPassword, ErrorBoundary: HalamanGalat, handle: { judul: 'Atur password' } },

      {
        Component: WajibMasuk,
        ErrorBoundary: HalamanGalat,
        children: [
          {
            Component: AppShell,
            children: [
              { index: true, Component: Beranda, handle: { judul: 'Beranda' } },
              { path: 'nota', Component: DaftarNota, handle: { judul: 'Daftar nota' } },
              { path: 'nota/baru', Component: NotaBaru, handle: { judul: 'Nota baru' } },
              { path: 'nota/:id', Component: NotaDetail, handle: { judul: 'Nota' } },
              { path: 'nota/:id/ubah', Component: UbahNota, handle: { judul: 'Ubah nota' } },
              { path: 'audit', Component: Audit, handle: { judul: 'Audit & keuntungan' } },
              { path: 'sisa', Component: SisaBelumLunas, handle: { judul: 'Hutang & piutang' } },
              { path: 'sisa/catat', Component: CatatHutangPiutang, handle: { judul: 'Catat hutang/piutang' } },
              { path: 'sisa/hp/:id', Component: DetailHutangPiutang, handle: { judul: 'Hutang & piutang' } },
              { path: 'saldo', Component: SaldoCustomer, handle: { judul: 'Saldo customer' } },
              { path: 'saldo/catat', Component: CatatSaldo, handle: { judul: 'Catat saldo' } },
              { path: 'saldo/:pihak/:id', Component: SaldoDetail, handle: { judul: 'Saldo customer' } },
              {
                Component: KhususOwner,
                children: [
                  { path: 'buku', Component: BukuBesar, handle: { judul: 'Buku besar & neraca' } },
                  { path: 'laporan', Component: Laporan, handle: { judul: 'Laporan owner' } },
                  { path: 'pengaturan/usaha', Component: PengaturanUsaha, handle: { judul: 'Data usaha' } },
                  { path: 'pengaturan/logo', Component: PengaturanLogo, handle: { judul: 'Logo' } },
                  { path: 'pengaturan/kas', Component: PengaturanKas, handle: { judul: 'Kas awal' } },
                  { path: 'pengaturan/logam', Component: PengaturanLogam, handle: { judul: 'Jenis logam' } },
                  { path: 'pengaturan/stok-awal', Component: PengaturanStokAwal, handle: { judul: 'Stok awal' } },
                  { path: 'pengaturan/pengguna', Component: PengaturanPengguna, handle: { judul: 'Pengguna' } },
                ],
              },
              { path: 'pengaturan', Component: Pengaturan, handle: { judul: 'Pengaturan' } },
              { path: 'pengaturan/customer', Component: PengaturanCustomer, handle: { judul: 'Customer' } },
              { path: 'pengaturan/penyimpanan', Component: PengaturanPenyimpanan, handle: { judul: 'Penyimpanan foto' } },
              { path: '*', Component: TidakDitemukan, handle: { judul: 'Halaman tidak ada' } },
            ],
          },
        ],
      },
    ],
  },
])
