import { afterEach, describe, expect, it, vi } from 'vitest'
import { aturSinyal, statusSinyal } from './sinyal'
import { fetchDenganSinyal } from './supabase'

afterEach(() => {
  vi.unstubAllGlobals()
  aturSinyal('online')
})

const galat = (name: string, message = name) => Object.assign(new Error(message), { name })

describe('status sinyal dari permintaan ke Supabase', () => {
  it('gagal karena jaringan → offline; jawaban apa pun (juga 4xx/5xx) → online lagi', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(fetchDenganSinyal('http://x/rest/v1/barang')).rejects.toThrow('Failed to fetch')
    expect(statusSinyal()).toBe('offline')

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 500 })))
    await fetchDenganSinyal('http://x/rest/v1/barang')
    expect(statusSinyal()).toBe('online')
  })

  it('batas waktu habis → offline', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(galat('TimeoutError')))
    await expect(fetchDenganSinyal('http://x/rest/v1/rpc/simpan_nota')).rejects.toThrow()
    expect(statusSinyal()).toBe('offline')
  })

  it('dibatalkan aplikasi sendiri (AbortError) → status tidak berubah; AbortError karena batas waktu → offline', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(galat('AbortError')))
    const c = new AbortController()
    c.abort()
    await expect(fetchDenganSinyal('http://x', { signal: c.signal })).rejects.toThrow()
    expect(statusSinyal()).toBe('online')

    const t = new AbortController()
    t.abort(galat('TimeoutError'))
    await expect(fetchDenganSinyal('http://x', { signal: t.signal })).rejects.toThrow()
    expect(statusSinyal()).toBe('offline')
  })
})
