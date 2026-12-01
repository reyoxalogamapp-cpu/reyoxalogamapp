import { QueryClient } from '@tanstack/react-query'

/** Satu cache data untuk seluruh aplikasi. Dikosongkan saat keluar (lihat hooks/useSesi.ts). */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
})
