import { describe, expect, it } from 'vitest'
import type { ItemAntrean } from './antrean'
import { PESAN_KONEKSI } from './pesanAuth'
import { bagiAntrean, isiBanner, pesanTolakKeluar, teksJumlah } from './statusAntrean'

let urut = 0
const item = (jenis: ItemAntrean['jenis'], ubahan: Partial<ItemAntrean> = {}): ItemAntrean => ({
  client_id: `id-${++urut}`,
  jenis,
  payload: {},
  dibuat: '2026-12-10T03:00:00.000Z',
  urut,
  status: 'menunggu',
  percobaan: 0,
  ...ubahan,
})

describe('teks jumlah antrean', () => {
  it('per jenis: nota, audit, foto', () => {
    expect(teksJumlah([item('nota'), item('nota')])).toBe('2 nota')
    expect(teksJumlah([item('audit'), item('nota')])).toBe('1 nota dan 1 audit')
    expect(teksJumlah([item('foto'), item('nota'), item('audit'), item('foto'), item('nota')])).toBe('2 nota, 1 audit dan 2 foto')
    expect(teksJumlah([])).toBe('0 nota')
  })
})

describe('banner status sinyal (RENCANA-TABLET 3.4)', () => {
  it('antrean kosong → tanpa banner', () => {
    expect(isiBanner(bagiAntrean([]), 'offline')).toEqual([])
    expect(isiBanner(bagiAntrean([]), 'online')).toEqual([])
  })

  it('sinyal putus · 2 nota menunggu dikirim', () => {
    const b = isiBanner(bagiAntrean([item('nota'), item('nota', { status: 'mengirim' })]), 'offline')
    expect(b).toEqual([{ varian: 'info', teks: 'Sinyal putus · 2 nota menunggu dikirim', kirim: true }])
  })

  it('online: "Mengirim 2 nota…" + Kirim sekarang; pesan server sibuk ikut, pesan koneksi lama tidak', () => {
    expect(isiBanner(bagiAntrean([item('nota'), item('nota')]), 'online')).toEqual([
      { varian: 'info', teks: 'Mengirim 2 nota…', kirim: true },
    ])
    const sibuk = item('nota', { percobaan: 2, pesan_error: 'Server sedang sibuk. Dicoba lagi otomatis.' })
    expect(isiBanner(bagiAntrean([sibuk]), 'online')[0].keterangan).toBe('Server sedang sibuk. Dicoba lagi otomatis.')
    const lama = item('nota', { percobaan: 1, pesan_error: PESAN_KONEKSI })
    expect(isiBanner(bagiAntrean([lama]), 'online')[0].keterangan).toBeUndefined()
  })

  it('merah "1 nota perlu dicek" yang menaut ke Daftar nota, bersama banner kuning', () => {
    const b = isiBanner(bagiAntrean([item('nota'), item('nota', { status: 'perlu_dicek', pesan_error: 'Stok Tembaga tidak cukup' })]), 'offline')
    expect(b).toEqual([
      { varian: 'info', teks: 'Sinyal putus · 1 nota menunggu dikirim', kirim: true },
      { varian: 'galat', teks: '1 nota perlu dicek', tautan: true },
    ])
  })
})

describe('keluar akun', () => {
  it('ditolak bila antrean belum kosong', () => {
    expect(pesanTolakKeluar([item('nota'), item('nota', { status: 'perlu_dicek' })])).toBe('Masih ada 2 nota belum terkirim.')
    expect(pesanTolakKeluar([item('audit')])).toBe('Masih ada 1 audit belum terkirim.')
    expect(pesanTolakKeluar([])).toBeNull()
  })
})
