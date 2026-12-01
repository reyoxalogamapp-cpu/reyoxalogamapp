import { describe, expect, it } from 'vitest'
import { tanpaContoh } from './teks'

describe('tanpaContoh', () => {
  it('teks contoh dari seed dianggap kosong', () => {
    expect(tanpaContoh('[Alamat lengkap usaha]')).toBe('')
    expect(tanpaContoh(' [Nomor WA] ')).toBe('')
  })
  it('isian asli tidak berubah', () => {
    expect(tanpaContoh('Jl. Raya [dekat pasar] No. 1')).toBe('Jl. Raya [dekat pasar] No. 1')
    expect(tanpaContoh('0812-3456-7890')).toBe('0812-3456-7890')
    expect(tanpaContoh('')).toBe('')
  })
})
