import { describe, expect, it } from 'vitest'
import { KUNCI_SESI } from '../lib/supabase'
import { sesiTersimpan } from './useSesi'

const simpanan = (isi: Record<string, string>) => ({ getItem: (k: string) => isi[k] ?? null })
const sesi = { access_token: 'a', refresh_token: 'r', expires_at: 1, user: { id: 'u', email: 'owner@contoh.com' } }

describe('aplikasi dibuka saat sinyal putus dengan token login yang sudah habis', () => {
  it('sesi yang masih tersimpan di perangkat tetap dipakai', () => {
    expect(sesiTersimpan(simpanan({ [KUNCI_SESI]: JSON.stringify(sesi) }))).toMatchObject({ refresh_token: 'r' })
  })

  it('tanpa sesi tersimpan (belum masuk / sudah keluar / ditolak server) → tetap keluar', () => {
    expect(sesiTersimpan(simpanan({}))).toBeNull()
    expect(sesiTersimpan(simpanan({ [KUNCI_SESI]: 'bukan json' }))).toBeNull()
    expect(sesiTersimpan(simpanan({ [KUNCI_SESI]: JSON.stringify({ ...sesi, refresh_token: '' }) }))).toBeNull()
    expect(sesiTersimpan(undefined)).toBeNull()
  })
})
