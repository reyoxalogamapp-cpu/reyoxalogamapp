import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router/dom'
import { PeranContext } from './hooks/usePeran'
import type { Peran } from './lib/menu'
import { router } from './routes'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
})

// Hanya saat `npm run dev`: buka /?peran=admin untuk melihat menu versi admin.
// Fase 2 menggantinya dengan peran asli dari tabel `pengguna`.
const peranSementara: Peran =
  import.meta.env.DEV && new URLSearchParams(window.location.search).get('peran') === 'admin' ? 'admin' : 'owner'

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <PeranContext value={peranSementara}>
        <RouterProvider router={router} />
      </PeranContext>
    </QueryClientProvider>
  )
}
