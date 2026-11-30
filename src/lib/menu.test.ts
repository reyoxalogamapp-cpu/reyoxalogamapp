import { describe, expect, it } from 'vitest'
import { menuAktif, menuUntuk } from './menu'

const id = (tempat: 'hp' | 'rail' | 'sidebar', peran: 'owner' | 'admin') => menuUntuk(tempat, peran).map((m) => m.pendek)

describe('menu per peran (SPEC 8.3)', () => {
  it('nav bawah HP owner: 5 menu', () => {
    expect(id('hp', 'owner')).toEqual(['Beranda', 'Nota', 'Audit', 'Buku', 'Laporan'])
  })

  it('nav bawah HP admin: Beranda, Nota, Daftar, Audit', () => {
    expect(id('hp', 'admin')).toEqual(['Beranda', 'Nota', 'Daftar', 'Audit'])
  })

  it('sidebar desktop owner: 7 menu dengan label panjang', () => {
    expect(menuUntuk('sidebar', 'owner').map((m) => m.panjang)).toEqual([
      'Beranda',
      'Nota baru',
      'Daftar nota',
      'Audit & keuntungan',
      'Buku besar & neraca',
      'Laporan owner',
      'Pengaturan',
    ])
  })

  it('admin tidak pernah melihat Buku besar atau Laporan owner', () => {
    for (const tempat of ['hp', 'rail', 'sidebar'] as const) {
      const ids = menuUntuk(tempat, 'admin').map((m) => m.id)
      expect(ids).not.toContain('buku')
      expect(ids).not.toContain('laporan')
    }
  })
})

describe('menu aktif', () => {
  const hpOwner = menuUntuk('hp', 'owner').map((m) => m.id)
  const sidebar = menuUntuk('sidebar', 'owner').map((m) => m.id)

  it('beranda hanya di /', () => {
    expect(menuAktif('/', sidebar)).toBe('beranda')
  })

  it('HP owner tanpa menu Daftar: semua /nota… menyalakan Nota', () => {
    expect(menuAktif('/nota', hpOwner)).toBe('nota-baru')
    expect(menuAktif('/nota/baru', hpOwner)).toBe('nota-baru')
    expect(menuAktif('/nota/12', hpOwner)).toBe('nota-baru')
  })

  it('dengan menu Daftar: /nota/baru → Nota baru, lainnya → Daftar nota', () => {
    expect(menuAktif('/nota/baru', sidebar)).toBe('nota-baru')
    expect(menuAktif('/nota', sidebar)).toBe('daftar')
    expect(menuAktif('/nota/12', sidebar)).toBe('daftar')
  })

  it('halaman lain, garis miring di akhir, dan alamat tak dikenal', () => {
    expect(menuAktif('/audit', sidebar)).toBe('audit')
    expect(menuAktif('/laporan/', sidebar)).toBe('laporan')
    expect(menuAktif('/pengaturan', hpOwner)).toBeNull()
    expect(menuAktif('/tidak-ada', sidebar)).toBeNull()
  })
})
