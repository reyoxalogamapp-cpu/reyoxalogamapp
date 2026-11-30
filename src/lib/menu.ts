/**
 * Daftar menu navigasi untuk ketiga tata letak (SPEC 8.3).
 * - HP (nav bawah): owner 5 item, admin 4 item.
 * - Tablet (rail kiri): label pendek, Pengaturan di bawah.
 * - Desktop (sidebar): label panjang.
 */

export type Peran = 'owner' | 'admin'

export type MenuId = 'beranda' | 'nota-baru' | 'daftar' | 'audit' | 'buku' | 'laporan' | 'pengaturan'

export type IkonNama = 'beranda' | 'nota' | 'daftar' | 'audit' | 'buku' | 'laporan' | 'pengaturan'

export interface MenuItem {
  id: MenuId
  to: string
  /** Label untuk nav bawah HP & rail tablet */
  pendek: string
  /** Label untuk sidebar desktop */
  panjang: string
  ikon: IkonNama
  ownerSaja: boolean
}

export const SEMUA_MENU: Record<MenuId, MenuItem> = {
  beranda: { id: 'beranda', to: '/', pendek: 'Beranda', panjang: 'Beranda', ikon: 'beranda', ownerSaja: false },
  'nota-baru': { id: 'nota-baru', to: '/nota/baru', pendek: 'Nota', panjang: 'Nota baru', ikon: 'nota', ownerSaja: false },
  daftar: { id: 'daftar', to: '/nota', pendek: 'Daftar', panjang: 'Daftar nota', ikon: 'daftar', ownerSaja: false },
  audit: { id: 'audit', to: '/audit', pendek: 'Audit', panjang: 'Audit & keuntungan', ikon: 'audit', ownerSaja: false },
  buku: { id: 'buku', to: '/buku', pendek: 'Buku', panjang: 'Buku besar & neraca', ikon: 'buku', ownerSaja: true },
  laporan: { id: 'laporan', to: '/laporan', pendek: 'Laporan', panjang: 'Laporan owner', ikon: 'laporan', ownerSaja: true },
  pengaturan: { id: 'pengaturan', to: '/pengaturan', pendek: 'Pengaturan', panjang: 'Pengaturan', ikon: 'pengaturan', ownerSaja: false },
}

const URUTAN: Record<'hp' | 'rail' | 'sidebar', Record<Peran, MenuId[]>> = {
  // SPEC 8.3: "Beranda, Nota, Audit, Buku, Laporan. Admin: Beranda, Nota, Daftar, Audit."
  hp: {
    owner: ['beranda', 'nota-baru', 'audit', 'buku', 'laporan'],
    admin: ['beranda', 'nota-baru', 'daftar', 'audit'],
  },
  rail: {
    owner: ['beranda', 'nota-baru', 'daftar', 'audit', 'buku', 'laporan'],
    admin: ['beranda', 'nota-baru', 'daftar', 'audit'],
  },
  // SPEC 8.3: "Beranda, Nota baru, Daftar nota, Audit & keuntungan, Buku besar & neraca, Laporan owner, Pengaturan"
  sidebar: {
    owner: ['beranda', 'nota-baru', 'daftar', 'audit', 'buku', 'laporan', 'pengaturan'],
    admin: ['beranda', 'nota-baru', 'daftar', 'audit', 'pengaturan'],
  },
}

export function menuUntuk(tempat: 'hp' | 'rail' | 'sidebar', peran: Peran): MenuItem[] {
  return URUTAN[tempat][peran].map((id) => SEMUA_MENU[id]).filter((m) => peran === 'owner' || !m.ownerSaja)
}

/**
 * Menu mana yang aktif untuk alamat tertentu.
 * Kalau daftar menu tidak punya "Daftar" (HP owner), semua halaman /nota… menyalakan "Nota".
 */
export function menuAktif(pathname: string, ids: readonly MenuId[]): MenuId | null {
  const p = pathname.replace(/\/+$/, '') || '/'
  if (p === '/') return 'beranda'
  if (p === '/nota' || p.startsWith('/nota/')) {
    if (!ids.includes('daftar')) return 'nota-baru'
    return p === '/nota/baru' ? 'nota-baru' : 'daftar'
  }
  for (const id of ['audit', 'buku', 'laporan', 'pengaturan'] as const) {
    const to = SEMUA_MENU[id].to
    if (p === to || p.startsWith(to + '/')) return ids.includes(id) ? id : null
  }
  return null
}
