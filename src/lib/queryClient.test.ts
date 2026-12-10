import { afterEach, describe, expect, it, vi } from 'vitest'
import { pantauOnline } from './queryClient'
import { aturSinyal } from './sinyal'

afterEach(() => {
  vi.unstubAllGlobals()
  aturSinyal('online')
})

function pasang(onLine: boolean) {
  const jendela = new EventTarget()
  vi.stubGlobal('window', jendela)
  vi.stubGlobal('navigator', { onLine })
  const setOnline = vi.fn()
  const lepas = pantauOnline(setOnline)
  return { jendela, setOnline, lepas }
}

describe('status online TanStack Query (RENCANA-TABLET 3.3)', () => {
  it('aplikasi dibuka tanpa internet: langsung offline, bukan dianggap online', () => {
    expect(pasang(false).setOnline.mock.calls).toEqual([[false]])
  })

  it('dibuka dengan internet: tidak mengubah apa-apa (bawaan sudah online)', () => {
    expect(pasang(true).setOnline).not.toHaveBeenCalled()
  })

  it('mengikuti event online/offline dari browser', () => {
    const { jendela, setOnline } = pasang(true)
    jendela.dispatchEvent(new Event('offline'))
    jendela.dispatchEvent(new Event('online'))
    expect(setOnline.mock.calls).toEqual([[false], [true]])
  })

  it('server menjawab (sinyal online) → online, walau browser keliru melapor offline', () => {
    const { setOnline } = pasang(false)
    aturSinyal('offline')
    aturSinyal('online')
    expect(setOnline.mock.calls).toEqual([[false], [true]])
  })

  it('setelah dilepas tidak lagi mendengar', () => {
    const { jendela, setOnline, lepas } = pasang(true)
    lepas()
    jendela.dispatchEvent(new Event('offline'))
    aturSinyal('offline')
    aturSinyal('online')
    expect(setOnline).not.toHaveBeenCalled()
  })
})
