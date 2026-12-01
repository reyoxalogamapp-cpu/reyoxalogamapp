import { describe, expect, it } from 'vitest'
import {
  angka,
  angkaBertanda,
  angkaDuaDesimal,
  angkaKg,
  angkaKgBertanda,
  bulatKg,
  hppPerKg,
  kg,
  parseKg,
  parseRp,
  rupiah,
  rupiahBertanda,
} from './format'

describe('tampilan angka (AGENTS.md: "Rp 1.464.000" dan "12,5 kg")', () => {
  it('rupiah', () => {
    expect(rupiah(1464000)).toBe('Rp 1.464.000')
    expect(rupiah(2189000)).toBe('Rp 2.189.000')
    expect(rupiah(0)).toBe('Rp 0')
    expect(rupiah(-350233)).toBe('−Rp 350.233')
    expect(angka(110939408)).toBe('110.939.408')
  })

  it('berat 1 desimal', () => {
    expect(kg(12.5)).toBe('12,5 kg')
    expect(kg(257.5)).toBe('257,5 kg')
    expect(kg(1250)).toBe('1.250,0 kg')
    expect(angkaKg(-4.5)).toBe('−4,5')
  })

  it('HPP 2 desimal (SPEC 4: Rp 120.093,20/kg)', () => {
    expect(angkaDuaDesimal(120093.2)).toBe('120.093,20')
    expect(hppPerKg(120093.2)).toBe('Rp 120.093,20/kg')
  })
})

describe('parseRp', () => {
  it('membuang selain angka', () => {
    expect(parseRp('122000')).toBe(122000)
    expect(parseRp('Rp 1.464.000')).toBe(1464000)
    expect(parseRp('1.464.000,50')).toBe(1464000)
  })
  it('kosong → null', () => {
    expect(parseRp('')).toBeNull()
    expect(parseRp('Rp ')).toBeNull()
  })
})

describe('parseKg', () => {
  it('koma atau titik sebagai desimal', () => {
    expect(parseKg('12,5')).toBe(12.5)
    expect(parseKg('12.5')).toBe(12.5)
    expect(parseKg('0,5')).toBe(0.5)
    expect(parseKg('245,5 kg')).toBe(245.5)
  })
  it('titik ribuan', () => {
    expect(parseKg('1.250')).toBe(1250)
    expect(parseKg('1.250,5')).toBe(1250.5)
    expect(parseKg('1250')).toBe(1250)
  })
  it('dibulatkan 1 desimal', () => {
    expect(parseKg('12,55')).toBe(12.6)
    expect(parseKg('12,54')).toBe(12.5)
    expect(bulatKg(0.05)).toBe(0.1)
  })
  it('tidak valid → null', () => {
    expect(parseKg('')).toBeNull()
    expect(parseKg('abc')).toBeNull()
    expect(parseKg('1,2,3')).toBeNull()
    expect(parseKg('-5')).toBeNull()
  })
})

describe('angka bertanda (selisih audit, untung langsung)', () => {
  it('plus, minus, dan nol', () => {
    expect(angkaKgBertanda(2.5)).toBe('+2,5')
    expect(angkaKgBertanda(-4.5)).toBe('−4,5')
    expect(angkaKgBertanda(0)).toBe('0,0')
    expect(rupiahBertanda(-350233)).toBe('−Rp 350.233')
    expect(rupiahBertanda(240000)).toBe('+Rp 240.000')
    expect(rupiahBertanda(0)).toBe('Rp 0')
    expect(angkaBertanda(240000)).toBe('+240.000')
  })
})
