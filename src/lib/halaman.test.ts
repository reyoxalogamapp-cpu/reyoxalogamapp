import { describe, expect, it } from 'vitest'
import { bagiSorot, nomorHalaman, rentangBaris } from './halaman'

describe('nomorHalaman', () => {
  it('sedikit halaman: semua nomor', () => {
    expect(nomorHalaman(1, 1)).toEqual([1])
    expect(nomorHalaman(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })
  it('banyak halaman: awal, tengah, akhir', () => {
    expect(nomorHalaman(1, 20)).toEqual([1, 2, 3, 4, 5, '…', 20])
    expect(nomorHalaman(4, 20)).toEqual([1, 2, 3, 4, 5, '…', 20])
    expect(nomorHalaman(10, 20)).toEqual([1, '…', 9, 10, 11, '…', 20])
    expect(nomorHalaman(17, 20)).toEqual([1, '…', 16, 17, 18, 19, 20])
    expect(nomorHalaman(20, 20)).toEqual([1, '…', 16, 17, 18, 19, 20])
  })
  it('dekat akhir: lima nomor terakhir', () => {
    expect(nomorHalaman(5, 8)).toEqual([1, '…', 4, 5, 6, 7, 8])
  })
})

describe('rentangBaris', () => {
  it('halaman pertama, tengah, terakhir', () => {
    expect(rentangBaris(1, 50, 230)).toEqual({ awal: 1, akhir: 50 })
    expect(rentangBaris(2, 50, 230)).toEqual({ awal: 51, akhir: 100 })
    expect(rentangBaris(5, 50, 230)).toEqual({ awal: 201, akhir: 230 })
    expect(rentangBaris(1, 50, 9)).toEqual({ awal: 1, akhir: 9 })
  })
})

describe('bagiSorot', () => {
  it('tanpa kata cari: utuh', () => {
    expect(bagiSorot('Pak Slamet', '  ')).toEqual([{ teks: 'Pak Slamet', cocok: false }])
  })
  it('tidak membedakan huruf besar/kecil, semua kemunculan, huruf asli dipertahankan', () => {
    expect(bagiSorot('Pak Slamet → CV Slamet', 'slamet')).toEqual([
      { teks: 'Pak ', cocok: false },
      { teks: 'Slamet', cocok: true },
      { teks: ' → CV ', cocok: false },
      { teks: 'Slamet', cocok: true },
    ])
    expect(bagiSorot('NB-0012', 'nb-00')).toEqual([
      { teks: 'NB-00', cocok: true },
      { teks: '12', cocok: false },
    ])
  })
  it('tidak cocok: utuh', () => {
    expect(bagiSorot('Bu Ani', 'slamet')).toEqual([{ teks: 'Bu Ani', cocok: false }])
  })
})
