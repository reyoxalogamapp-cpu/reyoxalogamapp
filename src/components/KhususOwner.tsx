import { Navigate, Outlet } from 'react-router'
import { usePeran } from '../hooks/usePeran'

/**
 * Halaman khusus owner (/buku, /laporan). Admin yang membuka alamatnya langsung
 * dialihkan ke Beranda (SPEC 6). Data tetap dijaga RLS di database.
 */
export function KhususOwner() {
  return usePeran() === 'owner' ? <Outlet /> : <Navigate to="/" replace />
}
