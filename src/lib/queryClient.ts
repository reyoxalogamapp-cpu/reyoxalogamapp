import { QueryClient, onlineManager } from '@tanstack/react-query'
import { aturCachePerangkat } from './cachePerangkat'
import { dengarSinyal, statusSinyal } from './sinyal'

/**
 * Satu cache data untuk seluruh aplikasi. Dikosongkan saat keluar (lihat hooks/useSesi.ts).
 * Sebagian disimpan di perangkat (lib/cachePerangkat.ts, RENCANA-TABLET 3.3).
 *
 * Mutasi `networkMode: 'always'`: bawaan TanStack ('online') MENAHAN mutasi selama browser
 * offline (Wi-Fi mati). Simpan nota/audit/foto harus tetap berjalan supaya masuk antrean
 * perangkat; simpan lain langsung gagal dengan pesan "Tidak bisa terhubung" (bukan menggantung).
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
    mutations: {
      networkMode: 'always',
    },
  },
})

aturCachePerangkat(queryClient)

/**
 * Status online untuk TanStack Query. Bawaannya selalu menganggap online saat aplikasi dibuka, jadi
 * tablet yang dibuka tanpa internet terus "Memuat…" lalu gagal, bukan menunggu sinyal. Di sini:
 * - awal: offline bila `navigator.onLine === false`;
 * - event `online` / `offline` dari browser (sama seperti bawaan);
 * - ada jawaban dari server (lib/sinyal.ts) → online, untuk browser yang keliru melapor offline.
 * Query yang tertunda saat offline jalan lagi sendiri begitu online.
 */
export function pantauOnline(setOnline: (online: boolean) => void): () => void {
  if (typeof window === 'undefined' || !window.addEventListener) return () => undefined
  if (typeof navigator !== 'undefined' && navigator.onLine === false) setOnline(false)
  const naik = () => setOnline(true)
  const turun = () => setOnline(false)
  window.addEventListener('online', naik)
  window.addEventListener('offline', turun)
  const lepasSinyal = dengarSinyal(() => {
    if (statusSinyal() === 'online') setOnline(true)
  })
  return () => {
    window.removeEventListener('online', naik)
    window.removeEventListener('offline', turun)
    lepasSinyal()
  }
}

onlineManager.setEventListener(pantauOnline)
