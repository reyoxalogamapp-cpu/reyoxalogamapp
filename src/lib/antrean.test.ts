import { describe, expect, it, vi } from 'vitest'
import { buatAntrean, buatClientId, penyimpanMemori } from './antrean'

const baru = (id: string, jenis: 'nota' | 'audit' = 'nota') => ({ client_id: id, jenis, payload: { isi: id } })

describe('antrean perangkat (RENCANA-TABLET 3.3)', () => {
  it('item baru berstatus menunggu, belum pernah dicoba, dan diurutkan sesuai urutan simpan', async () => {
    const a = buatAntrean(penyimpanMemori(), null)
    // client_id acak: urutan tidak boleh mengikuti abjad id
    await a.tambah(baru('zzz'))
    await a.tambah(baru('aaa'))
    await a.tambah(baru('mmm', 'audit'))
    const d = await a.daftar()
    expect(d.map((i) => i.client_id)).toEqual(['zzz', 'aaa', 'mmm'])
    expect(d[0]).toMatchObject({ status: 'menunggu', percobaan: 0, jenis: 'nota', payload: { isi: 'zzz' } })
    expect(d[0].urut).toBeLessThan(d[1].urut)
    expect(Date.parse(d[0].dibuat)).not.toBeNaN()
  })

  it('ubah menyimpan perubahan; nilai undefined menghapus kolom', async () => {
    const a = buatAntrean(penyimpanMemori(), null)
    await a.tambah(baru('x'))
    await a.ubah('x', { status: 'menunggu', percobaan: 2, coba_lagi_pada: 123, pesan_error: 'putus' })
    expect(await a.ambil('x')).toMatchObject({ percobaan: 2, coba_lagi_pada: 123, pesan_error: 'putus' })
    const u = await a.ubah('x', { coba_lagi_pada: undefined })
    expect(u && 'coba_lagi_pada' in u).toBe(false)
    expect(await a.ubah('tidak-ada', { percobaan: 1 })).toBeUndefined()
  })

  it('hapus mengeluarkan item; pendengar dikabari setiap isi berubah', async () => {
    const a = buatAntrean(penyimpanMemori(), null)
    const kabar = vi.fn()
    const lepas = a.dengar(kabar)
    await a.tambah(baru('x'))
    await a.ubah('x', { percobaan: 1 })
    await a.hapus('x')
    expect(await a.daftar()).toEqual([])
    expect(kabar).toHaveBeenCalledTimes(3)
    lepas()
    await a.tambah(baru('y'))
    expect(kabar).toHaveBeenCalledTimes(3)
  })

  it('isi yang dikembalikan adalah salinan (mengubahnya tidak mengubah antrean)', async () => {
    const a = buatAntrean(penyimpanMemori(), null)
    await a.tambah(baru('x'))
    const [i] = await a.daftar()
    i.status = 'perlu_dicek'
    ;(i.payload as { isi: string }).isi = 'diubah'
    expect(await a.ambil('x')).toMatchObject({ status: 'menunggu', payload: { isi: 'x' } })
  })

  it('client_id berbentuk UUID v4 dan selalu berbeda', () => {
    const a = buatClientId()
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(buatClientId()).not.toBe(a)
  })
})
