import { useEffect } from 'react'
import { Link, Outlet, ScrollRestoration, useLocation } from 'react-router'
import { mulaiPengirim } from '../lib/kirimAntrean'
import { SEMUA_MENU, menuAktif, menuUntuk, type MenuItem } from '../lib/menu'
import { usePeran } from '../hooks/usePeran'
import { BannerSinyal } from './BannerSinyal'
import { Ikon } from './Ikon'
import { LogoUsaha } from './Logo'

/**
 * Kerangka aplikasi (SPEC 8.3):
 * - HP (< 768 px): nav bawah putih 68 px. Header hitam ada di tiap halaman (PageHeader).
 * - Tablet (768–1199 px): rail kiri hitam 96 px.
 * - Desktop (≥ 1200 px): sidebar hitam 232 px, konten maks. 1440 px.
 *
 * Selama pengguna masuk, pengirim antrean (nota/audit yang tertahan saat sinyal putus) berjalan
 * di latar — docs/RENCANA-TABLET.md 3.3. Banner status kiriman tampil di atas konten (3.4).
 */
export function AppShell() {
  useEffect(() => mulaiPengirim(), [])

  return (
    <div className="min-h-dvh">
      <a
        href="#konten"
        className="sr-only z-50 rounded-tombol bg-hitam px-4 py-3 font-bold text-putih focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Lewati ke isi halaman
      </a>

      <RailTablet />
      <SidebarDesktop />

      <main
        id="konten"
        className="pb-[calc(var(--spacing-nav-bawah)+env(safe-area-inset-bottom))] tablet:pb-6 tablet:pl-rail desktop:pl-sidebar"
      >
        <div className="mx-auto w-full max-w-[1440px]">
          <BannerSinyal />
          <Outlet />
        </div>
      </main>

      <NavBawah />
      <ScrollRestoration />
    </div>
  )
}

function useMenu(tempat: 'hp' | 'rail' | 'sidebar') {
  const peran = usePeran()
  const { pathname } = useLocation()
  const items = menuUntuk(tempat, peran)
  const aktif = menuAktif(
    pathname,
    items.map((m) => m.id),
  )
  return { items, aktif }
}

/* ---------- HP: nav bawah ---------- */

function NavBawah() {
  const { items, aktif } = useMenu('hp')
  return (
    <nav
      aria-label="Navigasi bawah"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-garis bg-putih pb-[env(safe-area-inset-bottom)] tablet:hidden"
    >
      <ul
        className="m-0 grid h-nav-bawah list-none p-0"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((m) => (
          <li key={m.id} className="flex">
            <ItemNavBawah menu={m} aktif={m.id === aktif} />
          </li>
        ))}
      </ul>
    </nav>
  )
}

function ItemNavBawah({ menu, aktif }: { menu: MenuItem; aktif: boolean }) {
  return (
    <Link
      to={menu.to}
      aria-current={aktif ? 'page' : undefined}
      className={`flex min-h-11 flex-1 flex-col items-center justify-center gap-1 text-[12px] no-underline ${
        aktif ? 'font-bold text-emas-tua' : 'font-semibold text-teks-2'
      }`}
    >
      <Ikon nama={menu.ikon} tebal={aktif ? 2 : 1.8} />
      {menu.pendek}
    </Link>
  )
}

/* ---------- Tablet: rail kiri ---------- */

function RailTablet() {
  const { items } = useMenu('rail')
  const { pathname } = useLocation()
  // Pengaturan ditaruh terpisah di bagian bawah rail
  const pengaturan = SEMUA_MENU.pengaturan
  const aktif = menuAktif(pathname, [...items.map((m) => m.id), pengaturan.id])
  return (
    <nav
      aria-label="Menu utama"
      className="area-gelap fixed inset-y-0 left-0 z-30 hidden w-rail flex-col items-center gap-1.5 overflow-y-auto bg-hitam px-1.5 py-5 tablet:flex desktop:hidden"
    >
      <Link to="/" aria-label="Beranda Reyoxa Logam" className="mb-3.5 rounded-full">
        <LogoUsaha ukuran={56} hiasan />
      </Link>
      {items.map((m) => (
        <ItemRail key={m.id} menu={m} aktif={m.id === aktif} />
      ))}
      <div className="mt-auto pt-2">
        <ItemRail menu={pengaturan} aktif={aktif === pengaturan.id} />
      </div>
    </nav>
  )
}

function ItemRail({ menu, aktif }: { menu: MenuItem; aktif: boolean }) {
  return (
    <Link
      to={menu.to}
      aria-current={aktif ? 'page' : undefined}
      className={`flex w-[84px] flex-col items-center gap-1 rounded-tombol py-2.5 text-[12px] no-underline transition-colors ${
        aktif ? 'bg-emas-tua font-bold text-putih' : 'font-semibold text-krem-garis hover:bg-hitam-2'
      }`}
    >
      <Ikon nama={menu.ikon} tebal={aktif ? 2 : 1.8} />
      {menu.pendek}
    </Link>
  )
}

/* ---------- Desktop: sidebar ---------- */

function SidebarDesktop() {
  const { items, aktif } = useMenu('sidebar')
  return (
    <nav
      aria-label="Menu utama"
      className="area-gelap fixed inset-y-0 left-0 z-30 hidden w-sidebar flex-col gap-1 overflow-y-auto bg-hitam px-3.5 py-6 desktop:flex"
    >
      <Link to="/" className="mb-[18px] flex items-center gap-3 rounded-tombol px-2 py-1 no-underline">
        <LogoUsaha ukuran={44} hiasan />
        <span className="flex flex-col">
          <span className="text-[15px] font-extrabold text-putih">Reyoxa Logam</span>
          <span className="text-[12px] text-krem-garis">Jual beli rongsok</span>
        </span>
      </Link>
      {items.map((m) => {
        const isAktif = m.id === aktif
        return (
          <Link
            key={m.id}
            to={m.to}
            aria-current={isAktif ? 'page' : undefined}
            className={`flex min-h-11 items-center rounded-[10px] px-3.5 py-2.5 text-[14px] no-underline transition-colors ${
              isAktif ? 'bg-emas-gradasi font-bold text-hitam' : 'text-krem hover:bg-hitam-2'
            }`}
          >
            {m.panjang}
          </Link>
        )
      })}
    </nav>
  )
}
