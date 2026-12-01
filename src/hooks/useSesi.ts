import type { Session } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import { queryClient } from '../lib/queryClient'
import { supabase } from '../lib/supabase'

/**
 * Status login dari Supabase Auth. Sesi disimpan supabase-js di perangkat,
 * jadi tidak perlu login ulang setiap hari (SPEC 6).
 *
 * `pemulihan` = pengguna datang dari link "atur password" di email.
 */
export type Sesi =
  | { status: 'memuat' }
  | { status: 'keluar' }
  | { status: 'masuk'; sesi: Session; email: string; pemulihan: boolean }

let sekarang: Sesi = { status: 'memuat' }
let pemulihan = false
const pendengar = new Set<() => void>()

function umumkan() {
  for (const f of pendengar) f()
}

supabase.auth.onAuthStateChange((event, session) => {
  if (event === 'PASSWORD_RECOVERY') pemulihan = true
  if (event === 'SIGNED_OUT') {
    pemulihan = false
    // Data pengguna sebelumnya tidak boleh terlihat oleh akun berikutnya.
    queryClient.clear()
  }
  sekarang = session
    ? { status: 'masuk', sesi: session, email: (session.user.email ?? '').toLowerCase(), pemulihan }
    : { status: 'keluar' }
  umumkan()
})

/** Dipanggil setelah password baru tersimpan. */
export function selesaiPemulihan() {
  pemulihan = false
  if (sekarang.status === 'masuk') {
    sekarang = { ...sekarang, pemulihan: false }
    umumkan()
  }
}

function langganan(f: () => void) {
  pendengar.add(f)
  return () => pendengar.delete(f)
}

export function useSesi(): Sesi {
  return useSyncExternalStore(langganan, () => sekarang)
}
