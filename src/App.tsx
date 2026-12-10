import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { RouterProvider } from 'react-router/dom'
import { PembaruanAplikasi } from './components/PembaruanAplikasi'
import { opsiPersist } from './lib/cachePerangkat'
import { queryClient } from './lib/queryClient'
import { router } from './routes'

/**
 * Cache data dipulihkan dari perangkat sebelum halaman memuat data (RENCANA-TABLET 3.3), jadi
 * aplikasi tetap bisa dibuka saat sinyal putus. Setelah dipulihkan, semua data tetap dimuat ulang
 * dari server (stok bisa sudah berubah dari HP lain); data perangkat tampil sambil menunggu.
 */
export default function App() {
  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={opsiPersist} onSuccess={() => void queryClient.invalidateQueries()}>
      <RouterProvider router={router} />
      <PembaruanAplikasi />
    </PersistQueryClientProvider>
  )
}
