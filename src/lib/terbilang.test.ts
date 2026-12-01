import { describe, expect, it } from 'vitest'
import { terbilang } from './terbilang'

describe('terbilang (SPEC 9 & 12)', () => {
  it('contoh SPEC', () => {
    expect(terbilang(2189000)).toBe('Dua juta seratus delapan puluh sembilan ribu rupiah')
  })

  it('angka di skenario SPEC 12', () => {
    expect(terbilang(1464000)).toBe('Satu juta empat ratus enam puluh empat ribu rupiah')
    expect(terbilang(7245000)).toBe('Tujuh juta dua ratus empat puluh lima ribu rupiah')
    expect(terbilang(5040000)).toBe('Lima juta empat puluh ribu rupiah')
    expect(terbilang(4800000)).toBe('Empat juta delapan ratus ribu rupiah')
    expect(terbilang(110939408)).toBe('Seratus sepuluh juta sembilan ratus tiga puluh sembilan ribu empat ratus delapan rupiah')
  })

  it('se- untuk satu: sepuluh, sebelas, seratus, seribu', () => {
    expect(terbilang(10)).toBe('Sepuluh rupiah')
    expect(terbilang(11)).toBe('Sebelas rupiah')
    expect(terbilang(100)).toBe('Seratus rupiah')
    expect(terbilang(1000)).toBe('Seribu rupiah')
    expect(terbilang(1100)).toBe('Seribu seratus rupiah')
    expect(terbilang(11000)).toBe('Sebelas ribu rupiah')
    expect(terbilang(100000)).toBe('Seratus ribu rupiah')
    expect(terbilang(110)).toBe('Seratus sepuluh rupiah')
    expect(terbilang(111)).toBe('Seratus sebelas rupiah')
  })

  it('belas, puluh, ratus', () => {
    expect(terbilang(1)).toBe('Satu rupiah')
    expect(terbilang(12)).toBe('Dua belas rupiah')
    expect(terbilang(19)).toBe('Sembilan belas rupiah')
    expect(terbilang(20)).toBe('Dua puluh rupiah')
    expect(terbilang(21)).toBe('Dua puluh satu rupiah')
    expect(terbilang(101)).toBe('Seratus satu rupiah')
    expect(terbilang(999)).toBe('Sembilan ratus sembilan puluh sembilan rupiah')
    expect(terbilang(1001)).toBe('Seribu satu rupiah')
    expect(terbilang(2000)).toBe('Dua ribu rupiah')
  })

  it('juta, miliar, triliun ("satu juta", bukan "sejuta")', () => {
    expect(terbilang(1000000)).toBe('Satu juta rupiah')
    expect(terbilang(1001000)).toBe('Satu juta seribu rupiah')
    expect(terbilang(1000000000)).toBe('Satu miliar rupiah')
    expect(terbilang(2500000000)).toBe('Dua miliar lima ratus juta rupiah')
    expect(terbilang(1000000000000)).toBe('Satu triliun rupiah')
  })

  it('nol & negatif', () => {
    expect(terbilang(0)).toBe('Nol rupiah')
    expect(terbilang(-350233)).toBe('Minus tiga ratus lima puluh ribu dua ratus tiga puluh tiga rupiah')
  })
})
