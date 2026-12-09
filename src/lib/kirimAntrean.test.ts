import { beforeEach, describe, expect, it, vi } from 'vitest'
import { buatAntrean, penyimpanMemori, type ItemAntrean } from './antrean'
import {
  MAKS_PERCOBAAN_SERVER,
  golongkanGalat,
  isiKirim,
  jalankanAntrean,
  kurirSupabase,
  simpanLewatAntrean,
  type JawabanRpc,
} from './kirimAntrean'
import { PESAN_KONEKSI } from './pesanAuth'
import { queryClient } from './queryClient'
import { aturSinyal, statusSinyal } from './sinyal'

// ---------- Supabase tiruan ----------
type Penjawab = (nama: string, p: Record<string, unknown>) => JawabanRpc
const palsu = vi.hoisted(() => ({
  jawab: null as null | ((nama: string, p: Record<string, unknown>) => unknown),
  panggilan: [] as { nama: string; p: Record<string, unknown> }[],
  segarkan: { error: null as unknown },
  jumlahSegarkan: 0,
}))
vi.mock('./supabase', () => ({
  supabase: {
    rpc: (nama: string, args: { p: Record<string, unknown> }) => ({
      abortSignal: async () => {
        palsu.panggilan.push({ nama, p: args.p })
        return palsu.jawab!(nama, args.p)
      },
    }),
    auth: {
      refreshSession: async () => {
        palsu.jumlahSegarkan++
        return palsu.segarkan
      },
    },
  },
}))
const jawab = (f: Penjawab) => (palsu.jawab = f)

/** Server tiruan simpan_nota 0014: client_id yang sama mengembalikan nota lama (sudah_ada). */
function buatServer() {
  const nota = new Map<string, { id: number; nomor: string }>()
  return {
    nota,
    simpan(p: Record<string, unknown>): JawabanRpc {
      const id = p.client_id as string
      const ada = nota.get(id)
      if (ada) return { data: { ...ada, sudah_ada: true }, error: null, status: 200 }
      const n = { id: nota.size + 1, nomor: `NB-${String(nota.size + 1).padStart(4, '0')}` }
      nota.set(id, n)
      return { data: n, error: null, status: 200 }
    },
  }
}
const PUTUS: JawabanRpc = { data: null, error: { message: 'TypeError: Failed to fetch', code: '', details: '', hint: '' }, status: 0 }
const tolak = (message: string): JawabanRpc => ({ data: null, error: { message, code: 'P0001', details: null, hint: null }, status: 400 })
const notaBaru = (id: string) => ({ client_id: id, jenis: 'nota' as const, payload: { jenis: 'beli', items: [{ barang_id: 1, kotor_kg: 10, harga: 5000 }] } })
const tanpaSegar = { setelahTerkirim: () => undefined }
const idTerkirim = () => palsu.panggilan.map((x) => x.p.client_id)

beforeEach(() => {
  palsu.jawab = null
  palsu.panggilan = []
  palsu.segarkan = { error: null }
  palsu.jumlahSegarkan = 0
  aturSinyal('online')
})

describe('golongan galat', () => {
  it('tidak sampai ke server (sinyal putus / batas waktu) = jaringan', () => {
    expect(golongkanGalat(PUTUS.error!, 0)).toBe('jaringan')
    expect(golongkanGalat({ message: 'AbortError: signal timed out', code: '' }, 0)).toBe('jaringan')
  })
  it('ditolak database (raise exception, aturan tabel) = ditolak', () => {
    expect(golongkanGalat(tolak('Stok Tembaga tidak cukup (sisa 5 kg)').error!, 400)).toBe('ditolak')
    expect(golongkanGalat({ message: 'melanggar aturan', code: '23514' }, 400)).toBe('ditolak')
  })
  it('client_id sama sedang dicatat = bentrok; token habis = sesi; server bermasalah = server', () => {
    expect(golongkanGalat({ message: 'duplicate key', code: '23505' }, 409)).toBe('bentrok')
    expect(golongkanGalat({ message: 'JWT expired', code: 'PGRST301' }, 401)).toBe('sesi')
    expect(golongkanGalat({ message: 'permission denied for function simpan_nota', code: '42501' }, 401)).toBe('sesi')
    expect(golongkanGalat({ message: 'Service Unavailable', code: '' }, 503)).toBe('server')
    expect(golongkanGalat({ message: 'Could not connect', code: 'PGRST000' }, 503)).toBe('server')
  })
})

describe('isi kiriman: client_id selalu ikut, jam perangkat hanya untuk nota yang tertahan', () => {
  const item = (jenis: 'nota' | 'audit', dibuat: string): ItemAntrean => ({
    client_id: 'c1',
    jenis,
    payload: { jenis: 'beli', tanggal: 'diabaikan' },
    dibuat,
    urut: 1,
    status: 'menunggu',
    percobaan: 0,
  })
  it('terkirim kurang dari 1 menit → jam server (tanpa tanggal)', () => {
    const p = isiKirim(item('nota', '2026-12-09T03:00:00.000Z'), Date.parse('2026-12-09T03:00:30Z'))
    expect(p).toEqual({ jenis: 'beli', client_id: 'c1' })
  })
  it('tertahan 10 menit di bulan yang sama → jam tablet dipakai', () => {
    const p = isiKirim(item('nota', '2026-12-09T03:00:00.000Z'), Date.parse('2026-12-09T03:10:00Z'))
    expect(p).toEqual({ jenis: 'beli', client_id: 'c1', tanggal: '2026-12-09T03:00:00.000Z' })
  })
  it('melewati pergantian bulan Jakarta (30 Nov 23.50 → 1 Des 00.10 WIB) → jam server', () => {
    const p = isiKirim(item('nota', '2026-11-30T16:50:00.000Z'), Date.parse('2026-11-30T17:10:00Z'))
    expect(p).not.toHaveProperty('tanggal')
  })
  it('audit selalu memakai tanggal server', () => {
    const p = isiKirim(item('audit', '2026-12-09T03:00:00.000Z'), Date.parse('2026-12-09T05:00:00Z'))
    expect(p).toEqual({ jenis: 'beli', client_id: 'c1' })
  })
})

describe('pengirim antrean (mock supabase)', () => {
  it('online: nota langsung terkirim dengan client_id, antrean kosong lagi', async () => {
    const a = buatAntrean(penyimpanMemori(), null)
    const server = buatServer()
    jawab((_, p) => server.simpan(p))
    const r = await simpanLewatAntrean(notaBaru('n1'), a, kurirSupabase, tanpaSegar)
    expect(r).toEqual({ antre: false, data: { id: 1, nomor: 'NB-0001' } })
    expect(palsu.panggilan).toEqual([{ nama: 'simpan_nota', p: expect.objectContaining({ client_id: 'n1' }) }])
    expect(palsu.panggilan[0].p).not.toHaveProperty('tanggal')
    expect(await a.daftar()).toEqual([])
  })

  it('galat jaringan → masuk antrean, lalu dicoba lagi dengan jeda 2 → 5 detik sampai terkirim', async () => {
    const a = buatAntrean(penyimpanMemori(), null)
    const server = buatServer()
    const t0 = Date.parse('2026-12-09T03:00:00Z')
    jawab(() => PUTUS)
    expect(await simpanLewatAntrean(notaBaru('n1'), a, kurirSupabase, { ...tanpaSegar, sekarang: () => t0 })).toEqual({
      antre: true,
      client_id: 'n1',
    })
    expect(await a.ambil('n1')).toMatchObject({ status: 'menunggu', percobaan: 1, coba_lagi_pada: t0 + 2_000, pesan_error: PESAN_KONEKSI })
    expect(statusSinyal()).toBe('offline')

    // Sebelum jeda habis: tidak dikirim.
    await jalankanAntrean(a, kurirSupabase, { sekarang: () => t0 + 1_000 })
    expect(palsu.panggilan).toHaveLength(1)
    // Jeda 2 detik habis: dicoba, masih putus → jeda berikutnya 5 detik.
    await jalankanAntrean(a, kurirSupabase, { sekarang: () => t0 + 2_000 })
    expect(palsu.panggilan).toHaveLength(2)
    expect(await a.ambil('n1')).toMatchObject({ status: 'menunggu', percobaan: 2, coba_lagi_pada: t0 + 7_000 })
    // Sinyal kembali.
    jawab((_, p) => server.simpan(p))
    const h = await jalankanAntrean(a, kurirSupabase, { sekarang: () => t0 + 7_000 })
    expect(h.get('n1')).toEqual({ status: 'terkirim', data: { id: 1, nomor: 'NB-0001' } })
    expect(await a.daftar()).toEqual([])
    expect(statusSinyal()).toBe('online')
  })

  it('ditolak database → perlu_dicek dengan pesan server, tidak dicoba ulang otomatis', async () => {
    const a = buatAntrean(penyimpanMemori(), null)
    jawab(() => PUTUS)
    await simpanLewatAntrean(notaBaru('n1'), a, kurirSupabase, tanpaSegar) // tertahan saat offline
    jawab(() => tolak('Stok Tembaga tidak cukup (sisa 5 kg)')) // stok sudah terjual di perangkat lain
    const h = await jalankanAntrean(a, kurirSupabase, { paksa: true })
    expect(h.get('n1')?.status).toBe('ditolak')
    expect(await a.ambil('n1')).toMatchObject({ status: 'perlu_dicek', pesan_error: 'Stok Tembaga tidak cukup (sisa 5 kg)' })
    expect(await a.ambil('n1')).not.toHaveProperty('coba_lagi_pada')
    const sebelum = palsu.panggilan.length
    await jalankanAntrean(a, kurirSupabase, { paksa: true })
    expect(palsu.panggilan).toHaveLength(sebelum)
  })

  it('ditolak saat tombol Simpan ditekan → galat untuk form, tidak tertinggal di antrean', async () => {
    const a = buatAntrean(penyimpanMemori(), null)
    jawab(() => tolak('Saldo pembeli tidak cukup'))
    await expect(simpanLewatAntrean(notaBaru('n1'), a, kurirSupabase, tanpaSegar)).rejects.toMatchObject({
      code: 'P0001',
      message: 'Saldo pembeli tidak cukup',
    })
    expect(await a.daftar()).toEqual([])
  })

  it('kirim ulang → tetap satu nota (server sempat mencatat tapi jawabannya hilang)', async () => {
    const a = buatAntrean(penyimpanMemori(), null)
    const server = buatServer()
    jawab((_, p) => {
      server.simpan(p) // tercatat di server…
      return PUTUS // …tapi sinyal putus sebelum jawaban sampai
    })
    expect((await simpanLewatAntrean(notaBaru('n1'), a, kurirSupabase, tanpaSegar)).antre).toBe(true)
    jawab((_, p) => server.simpan(p))
    const h = await jalankanAntrean(a, kurirSupabase, { paksa: true })
    expect(h.get('n1')).toEqual({ status: 'terkirim', data: { id: 1, nomor: 'NB-0001', sudah_ada: true } })
    expect(server.nota.size).toBe(1)
    expect(await a.daftar()).toEqual([])
  })

  it('Simpan dua kali dengan client_id yang sama → tetap satu nota', async () => {
    const a = buatAntrean(penyimpanMemori(), null)
    const server = buatServer()
    jawab((_, p) => server.simpan(p))
    await simpanLewatAntrean(notaBaru('n1'), a, kurirSupabase, tanpaSegar)
    const r = await simpanLewatAntrean(notaBaru('n1'), a, kurirSupabase, tanpaSegar)
    expect(r).toEqual({ antre: false, data: { id: 1, nomor: 'NB-0001', sudah_ada: true } })
    expect(server.nota.size).toBe(1)
  })

  it('urutan tetap: nota kedua menunggu sampai nota pertama terkirim', async () => {
    const a = buatAntrean(penyimpanMemori(), null)
    const server = buatServer()
    await a.tambah(notaBaru('pertama'))
    await a.tambah(notaBaru('kedua'))
    jawab(() => PUTUS)
    await jalankanAntrean(a, kurirSupabase, { paksa: true })
    expect(idTerkirim()).toEqual(['pertama'])
    jawab((_, p) => server.simpan(p))
    await jalankanAntrean(a, kurirSupabase, { paksa: true })
    expect(idTerkirim()).toEqual(['pertama', 'pertama', 'kedua'])
    expect([...server.nota.entries()]).toEqual([
      ['pertama', { id: 1, nomor: 'NB-0001' }],
      ['kedua', { id: 2, nomor: 'NB-0002' }],
    ])
  })

  it('item perlu_dicek dilewati; item sesudahnya tetap terkirim', async () => {
    const a = buatAntrean(penyimpanMemori(), null)
    const server = buatServer()
    await a.tambah(notaBaru('ditolak'))
    await a.tambah(notaBaru('baik'))
    jawab((_, p) => (p.client_id === 'ditolak' ? tolak('Saldo di penjual tidak cukup') : server.simpan(p)))
    await jalankanAntrean(a, kurirSupabase, { paksa: true })
    expect((await a.daftar()).map((i) => [i.client_id, i.status])).toEqual([['ditolak', 'perlu_dicek']])
    expect(server.nota.has('baik')).toBe(true)
  })

  it('sesi habis → refreshSession sekali lalu terkirim', async () => {
    const a = buatAntrean(penyimpanMemori(), null)
    const server = buatServer()
    let ke = 0
    jawab((_, p) => (ke++ === 0 ? { data: null, error: { message: 'JWT expired', code: 'PGRST301' }, status: 401 } : server.simpan(p)))
    const r = await simpanLewatAntrean(notaBaru('n1'), a, kurirSupabase, tanpaSegar)
    expect(r.antre).toBe(false)
    expect(palsu.jumlahSegarkan).toBe(1)
    expect(server.nota.size).toBe(1)
  })

  it('sesi tidak bisa disegarkan (belum masuk lagi) → tetap menunggu, bukan perlu_dicek', async () => {
    const a = buatAntrean(penyimpanMemori(), null)
    palsu.segarkan = { error: { message: 'Invalid Refresh Token' } }
    jawab(() => ({ data: null, error: { message: 'JWT expired', code: 'PGRST301' }, status: 401 }))
    expect((await simpanLewatAntrean(notaBaru('n1'), a, kurirSupabase, tanpaSegar)).antre).toBe(true)
    expect(await a.ambil('n1')).toMatchObject({ status: 'menunggu', percobaan: 1 })
  })

  it('bentrok client_id (23505) → dicoba lagi, lalu server mengembalikan nota yang sudah ada', async () => {
    const a = buatAntrean(penyimpanMemori(), null)
    const server = buatServer()
    let ke = 0
    jawab((_, p) => {
      if (ke++ > 0) return server.simpan(p)
      server.simpan(p) // kiriman lain dengan client_id sama sedang tercatat
      return { data: null, error: { message: 'duplicate key value violates unique constraint "nota_client_id_key"', code: '23505' }, status: 409 }
    })
    expect((await simpanLewatAntrean(notaBaru('n1'), a, kurirSupabase, tanpaSegar)).antre).toBe(true)
    expect(await a.ambil('n1')).toMatchObject({ status: 'menunggu' })
    await jalankanAntrean(a, kurirSupabase, { paksa: true })
    expect(await a.daftar()).toEqual([])
    expect(server.nota.size).toBe(1)
  })

  it(`server bermasalah (5xx) berulang ${MAKS_PERCOBAAN_SERVER} kali → perlu_dicek`, async () => {
    const a = buatAntrean(penyimpanMemori(), null)
    await a.tambah(notaBaru('n1'))
    jawab(() => ({ data: null, error: { message: 'Service Unavailable', code: '' }, status: 503 }))
    for (let i = 1; i < MAKS_PERCOBAAN_SERVER; i++) {
      await jalankanAntrean(a, kurirSupabase, { paksa: true })
      expect(await a.ambil('n1')).toMatchObject({ status: 'menunggu', percobaan: i })
    }
    await jalankanAntrean(a, kurirSupabase, { paksa: true })
    expect(await a.ambil('n1')).toMatchObject({ status: 'perlu_dicek', percobaan: MAKS_PERCOBAAN_SERVER })
  })

  it('kiriman yang terputus karena aplikasi ditutup (status mengirim tersisa) dikirim ulang', async () => {
    const a = buatAntrean(penyimpanMemori(), null)
    const server = buatServer()
    await a.tambah(notaBaru('n1'))
    await a.ubah('n1', { status: 'mengirim' })
    jawab((_, p) => server.simpan(p))
    await jalankanAntrean(a, kurirSupabase)
    expect(server.nota.size).toBe(1)
    expect(await a.daftar()).toEqual([])
  })

  it('audit dikirim lewat simpan_audit dengan client_id', async () => {
    const a = buatAntrean(penyimpanMemori(), null)
    jawab(() => ({ data: 7, error: null, status: 200 }))
    const r = await simpanLewatAntrean(
      { client_id: 'au1', jenis: 'audit', payload: { items: [{ barang_id: 1, fisik_kg: 80 }] } },
      a,
      kurirSupabase,
      tanpaSegar,
    )
    expect(r).toEqual({ antre: false, data: 7 })
    expect(palsu.panggilan).toEqual([{ nama: 'simpan_audit', p: { items: [{ barang_id: 1, fisik_kg: 80 }], client_id: 'au1' } }])
  })

  it('sudah diketahui offline → tombol Simpan langsung masuk antrean tanpa menunggu kiriman', async () => {
    const a = buatAntrean(penyimpanMemori(), null)
    jawab(() => PUTUS)
    aturSinyal('offline')
    expect(await simpanLewatAntrean(notaBaru('n1'), a, kurirSupabase, tanpaSegar)).toEqual({ antre: true, client_id: 'n1' })
    expect(palsu.panggilan).toEqual([])
    expect(await a.ambil('n1')).toMatchObject({ status: 'menunggu', percobaan: 0 })
  })

  it('setelah terkirim → cache disegarkan dengan kunci yang sama seperti useSimpanNota', async () => {
    const a = buatAntrean(penyimpanMemori(), null)
    const server = buatServer()
    jawab((_, p) => server.simpan(p))
    const segarkan = vi.spyOn(queryClient, 'invalidateQueries')
    await simpanLewatAntrean(notaBaru('n1'), a, kurirSupabase)
    const kunci = segarkan.mock.calls.map((c) => (c[0] as { queryKey: string[] }).queryKey[0])
    expect(kunci).toEqual(expect.arrayContaining(['barang', 'nota', 'saldo', 'sisa', 'ringkasan', 'buku', 'customer']))
    segarkan.mockRestore()
  })
})
