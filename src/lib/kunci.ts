/**
 * `true` bila kunci adalah kunci rahasia Supabase (service_role / secret).
 * Kunci seperti ini tidak boleh sampai ke browser (AGENTS.md, SPEC 2).
 */
export function kunciRahasia(k: string): boolean {
  if (k.startsWith('sb_secret_')) return true
  const bagian = k.split('.')
  if (bagian.length !== 3) return false
  try {
    const isi = JSON.parse(atob(bagian[1].replace(/-/g, '+').replace(/_/g, '/')))
    return isi?.role === 'service_role'
  } catch {
    return false
  }
}
