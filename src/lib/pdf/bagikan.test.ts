import { describe, expect, it } from 'vitest'
import { nomorWa, urlWa } from './bagikan'

describe('nomorWa', () => {
  it('nomor HP Indonesia jadi format internasional', () => {
    expect(nomorWa('0812-3456-7890')).toBe('6281234567890')
    expect(nomorWa('+62 813 1111 2222')).toBe('6281311112222')
    expect(nomorWa('81311112222')).toBe('6281311112222')
  })
  it('kosong / tidak valid → tanpa nomor', () => {
    expect(nomorWa(null)).toBe('')
    expect(nomorWa('123')).toBe('')
  })
})

describe('urlWa', () => {
  it('teks pesan di-encode', () => {
    expect(urlWa('Nota NB-0001 dari Reyoxa Logam', '0813-1111-2222')).toBe(
      'https://wa.me/6281311112222?text=Nota%20NB-0001%20dari%20Reyoxa%20Logam',
    )
    expect(urlWa('Nota NB-0001')).toBe('https://wa.me/?text=Nota%20NB-0001')
  })
})
