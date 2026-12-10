/**
 * Cache data di perangkat (docs/RENCANA-TABLET.md 3.3): sebagian cache TanStack Query disimpan di
 * IndexedDB supaya aplikasi tetap bisa dibuka dan dipakai menulis nota saat sinyal putus,
 * walau aplikasi sempat ditutup.
 *
 * Yang disimpan hanya: akun yang masuk, jenis logam (stok, HPP, harga terakhir), customer,
 * pengaturan usaha, saldo customer, dan nota terakhir. Semua dihapus saat keluar akun.
 */
import type { Query, QueryClient, QueryKey } from '@tanstack/react-query'
import type { PersistedClient, Persister } from '@tanstack/react-query-persist-client'

/** Cache yang lebih tua dari ini dibuang (tablet yang lama tidak dipakai memuat data baru dari server). */
export const UMUR_CACHE_MS = 7 * 24 * 60 * 60_000
/** Ganti nilai ini bila bentuk data berubah supaya cache lama di perangkat dibuang. */
export const PENANDA_CACHE = 'reyoxa-0014'

/** Awalan kunci query yang disimpan di perangkat */
export const KUNCI_CACHE: QueryKey[] = [
  ['akun-saya'],
  ['barang'],
  ['customer'],
  ['customer-terakhir'],
  ['pengaturan'],
  ['saldo', 'customer'],
  ['nota', 'terakhir'],
]

const cocokAwalan = (kunci: QueryKey, awalan: QueryKey) => awalan.every((x, i) => kunci[i] === x)

export function disimpanDiPerangkat(kunci: QueryKey): boolean {
  return KUNCI_CACHE.some((a) => cocokAwalan(kunci, a))
}

/** Hanya data yang berhasil dimuat dan termasuk daftar di atas. */
export function simpanQuery(q: Pick<Query, 'queryKey' | 'state'>): boolean {
  return q.state.status === 'success' && disimpanDiPerangkat(q.queryKey)
}

/**
 * Query yang disimpan: dicoba sekali walau offline lalu menunggu sinyal (offlineFirst), dan tidak
 * dibuang dari memori selama umur cache (bawaan 5 menit akan membuangnya dari simpanan juga).
 */
export function aturCachePerangkat(qc: QueryClient) {
  for (const k of KUNCI_CACHE) qc.setQueryDefaults(k, { networkMode: 'offlineFirst', gcTime: UMUR_CACHE_MS })
}

const NAMA_DB = 'reyoxa-cache'
const TOKO = 'kv'
const KUNCI_SIMPAN = 'query'
/** Tulisan dikumpulkan sebentar: cache berubah berkali-kali saat halaman dimuat. */
const JEDA_TULIS_MS = 1_000

/** Persister IndexedDB bawaan browser. Galat penyimpanan perangkat tidak mengganggu aplikasi. */
export function persisterIndexedDB(nama = NAMA_DB): Persister & { hapus(): Promise<void> } {
  let db: Promise<IDBDatabase> | null = null
  const buka = () =>
    (db ??= new Promise<IDBDatabase>((ok, gagal) => {
      const r = indexedDB.open(nama, 1)
      r.onupgradeneeded = () => r.result.createObjectStore(TOKO)
      r.onsuccess = () => {
        const d = r.result
        d.onclose = () => (db = null)
        d.onversionchange = () => {
          d.close()
          db = null
        }
        ok(d)
      }
      r.onerror = () => {
        db = null
        gagal(r.error)
      }
    }))
  const tx = async <T>(mode: IDBTransactionMode, f: (t: IDBObjectStore) => IDBRequest<T>) => {
    const t = (await buka()).transaction(TOKO, mode)
    const r = f(t.objectStore(TOKO))
    return new Promise<T>((ok, gagal) => {
      t.oncomplete = () => ok(r.result)
      t.onerror = () => gagal(t.error)
      t.onabort = () => gagal(t.error)
    })
  }

  let tunda: ReturnType<typeof setTimeout> | undefined
  let terakhir: PersistedClient | null = null
  const tulis = async () => {
    tunda = undefined
    const isi = terakhir
    terakhir = null
    if (isi) await tx('readwrite', (t) => t.put(isi, KUNCI_SIMPAN)).catch(() => undefined)
  }

  const hapus = async () => {
    clearTimeout(tunda)
    tunda = undefined
    terakhir = null
    await tx('readwrite', (t) => t.delete(KUNCI_SIMPAN)).catch(() => undefined)
  }

  return {
    persistClient(c) {
      terakhir = c
      tunda ??= setTimeout(() => void tulis(), JEDA_TULIS_MS)
    },
    restoreClient: () => tx<PersistedClient | undefined>('readonly', (t) => t.get(KUNCI_SIMPAN)).catch(() => undefined),
    removeClient: hapus,
    hapus,
  }
}

/** Persister aplikasi (tanpa IndexedDB: tidak menyimpan apa pun). */
export const persisterPerangkat: Persister & { hapus(): Promise<void> } =
  typeof indexedDB !== 'undefined'
    ? persisterIndexedDB()
    : { persistClient: () => undefined, restoreClient: async () => undefined, removeClient: async () => undefined, hapus: async () => undefined }

export const opsiPersist = {
  persister: persisterPerangkat,
  maxAge: UMUR_CACHE_MS,
  buster: PENANDA_CACHE,
  dehydrateOptions: { shouldDehydrateQuery: simpanQuery },
}

/** Dipanggil saat keluar akun: data akun ini tidak boleh terlihat oleh akun berikutnya. */
export function hapusCachePerangkat(): Promise<void> {
  return persisterPerangkat.hapus()
}
