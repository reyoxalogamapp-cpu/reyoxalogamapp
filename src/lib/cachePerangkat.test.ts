import { MutationObserver, QueryClient, dehydrate, onlineManager } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { UMUR_CACHE_MS, aturCachePerangkat, disimpanDiPerangkat, simpanQuery } from './cachePerangkat'
import { queryClient } from './queryClient'

afterEach(() => onlineManager.setOnline(true))

describe('cache di perangkat (RENCANA-TABLET 3.3)', () => {
  it('hanya akun, barang, customer, pengaturan, saldo, dan nota terakhir yang disimpan', () => {
    for (const k of [
      ['akun-saya', 'owner@contoh.com'],
      ['barang'],
      ['customer'],
      ['customer-terakhir'],
      ['pengaturan'],
      ['saldo', 'customer'],
      ['nota', 'terakhir', 5],
    ])
      expect(disimpanDiPerangkat(k), JSON.stringify(k)).toBe(true)
    for (const k of [['nota', 'daftar', {}], ['nota', 12], ['saldo', 'riwayat', 1, 'pembeli'], ['ringkasan', '2026-12'], ['buku', '2026-12'], ['foto'], ['sisa', 'belum-lunas']])
      expect(disimpanDiPerangkat(k), JSON.stringify(k)).toBe(false)
  })

  it('yang ditulis ke perangkat: hanya data yang berhasil dimuat', () => {
    const qc = new QueryClient()
    qc.setQueryData(['barang'], [{ id: 1 }])
    qc.setQueryData(['nota', 'daftar', {}], { pages: [] })
    qc.setQueryData(['saldo', 'customer'], [])
    const kunci = dehydrate(qc, { shouldDehydrateQuery: simpanQuery }).queries.map((q) => q.queryKey)
    expect(kunci).toEqual([['barang'], ['saldo', 'customer']])
  })

  it('query yang disimpan: offlineFirst dan tidak dibuang dari memori selama umur cache', () => {
    const qc = new QueryClient()
    aturCachePerangkat(qc)
    expect(qc.getQueryDefaults(['barang'])).toMatchObject({ networkMode: 'offlineFirst', gcTime: UMUR_CACHE_MS })
    expect(qc.getQueryDefaults(['nota', 'terakhir', 5])).toMatchObject({ networkMode: 'offlineFirst' })
    expect(qc.getQueryDefaults(['nota', 'daftar']).networkMode).toBeUndefined()
  })

  it('Wi-Fi mati (browser offline): simpan tetap dijalankan, tidak ditahan TanStack', async () => {
    onlineManager.setOnline(false)
    const jalan = vi.fn(async () => 'masuk antrean')
    const m = new MutationObserver(queryClient, { mutationFn: jalan })
    await expect(m.mutate()).resolves.toBe('masuk antrean')
    expect(jalan).toHaveBeenCalledOnce()
  })
})
