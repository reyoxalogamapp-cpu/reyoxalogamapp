import { describe, expect, it } from 'vitest'
import { kunciRahasia } from './kunci'

const jwt = (role: string) => `xx.${btoa(JSON.stringify({ role })).replace(/=+$/, '')}.yy`

describe('kunciRahasia: service_role tidak boleh di frontend', () => {
  it('menolak service_role dan secret key', () => {
    expect(kunciRahasia(jwt('service_role'))).toBe(true)
    expect(kunciRahasia('sb_secret_abc123')).toBe(true)
  })

  it('menerima anon dan publishable key', () => {
    expect(kunciRahasia(jwt('anon'))).toBe(false)
    expect(kunciRahasia('sb_publishable_abc123')).toBe(false)
    expect(kunciRahasia('')).toBe(false)
  })
})
