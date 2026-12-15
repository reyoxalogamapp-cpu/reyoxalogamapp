import { describe, expect, it } from 'vitest'
import { hariNota, kelompokPerHari, labelPihak, logamNota, namaCustomer, teksCariAman } from './notaRingkas'

describe('logamNota', () => {
  it('dijumlah per logam, urut kemunculan, tanpa galat pembulatan', () => {
    const n = {
      nota_item: [
        { bersih_kg: 0.1, barang: { nama: 'Tembaga', warna: '#B4632F' } },
        { bersih_kg: 3, barang: { nama: 'Kuningan', warna: '#C9A227' } },
        { bersih_kg: 0.2, barang: { nama: 'Tembaga', warna: '#B4632F' } },
      ],
    }
    expect(logamNota(n)).toEqual([
      { nama: 'Tembaga', warna: '#B4632F', kg: 0.3 },
      { nama: 'Kuningan', warna: '#C9A227', kg: 3 },
    ])
  })
  it('data cache lama tanpa berat/warna', () => {
    expect(logamNota({ nota_item: [{ barang: { nama: 'Besi' } }, { barang: null }] })).toEqual([{ nama: 'Besi', warna: null, kg: null }])
  })
})

describe('label pihak', () => {
  it('beli → Penjual, jual → Pembeli, langsung → keduanya', () => {
    expect(labelPihak('beli')).toBe('Penjual')
    expect(labelPihak('jual')).toBe('Pembeli')
    expect(labelPihak('langsung')).toBe('Penjual → Pembeli')
    expect(namaCustomer({ jenis: 'langsung', penjual: { nama: 'Pak Darto' }, pembeli: { nama: 'Pabrik C' } })).toBe('Pak Darto → Pabrik C')
  })
})

describe('kelompokPerHari', () => {
  const sekarang = new Date('2026-12-16T03:00:00Z') // 10.00 WIB
  const n = (tanggal: string, jenis: string, total: number, status = 'aktif') => ({ tanggal, jenis, total, status })
  it('hari kalender Jakarta; Hari ini / Kemarin; total beli & jual aktif', () => {
    const h = kelompokPerHari(
      [
        n('2026-12-16T02:00:00Z', 'beli', 1464000),
        n('2026-12-15T18:00:00Z', 'jual', 1260000), // 16 Des 01.00 WIB
        n('2026-12-15T16:00:00Z', 'jual', 500000, 'batal'), // 15 Des 23.00 WIB
        n('2026-12-15T05:00:00Z', 'langsung', 130000),
        n('2026-12-10T05:00:00Z', 'beli', 400000),
      ],
      sekarang,
    )
    expect(h.map((x) => [x.judul, x.nota.length, x.beli, x.jual])).toEqual([
      ['Hari ini · Rabu, 16 Des 2026', 2, 1464000, 1260000],
      ['Kemarin · Selasa, 15 Des 2026', 2, 0, 0],
      ['Kamis, 10 Des 2026', 1, 400000, 0],
    ])
  })
})

describe('teksCariAman & hariNota', () => {
  it('karakter khusus PostgREST dibuang, spasi dirapikan', () => {
    expect(teksCariAman('  NB-0012, ')).toBe('NB-0012')
    expect(teksCariAman('Pak (Slamet)*')).toBe('Pak Slamet')
    expect(teksCariAman('a%b:c"d\\e')).toBe('a b c d e')
  })
  it('hari kalender Jakarta: lewat tengah malam WIB sudah hari berikutnya', () => {
    expect(hariNota('2026-12-15T16:59:00Z')).toBe('2026-12-15')
    expect(hariNota('2026-12-15T17:00:00Z')).toBe('2026-12-16')
  })
})
