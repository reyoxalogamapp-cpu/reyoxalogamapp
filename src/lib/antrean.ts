/**
 * Antrean kiriman di perangkat (docs/RENCANA-TABLET.md 3.3).
 *
 * Nota dan audit yang belum sampai ke server disimpan di IndexedDB bawaan browser (tanpa
 * dependency baru). Item ditulis SEBELUM dikirim, jadi tidak hilang walau sinyal putus atau
 * aplikasi ditutup di tengah pengiriman. Pengirimnya: lib/kirimAntrean.ts.
 */

export type JenisAntrean = 'nota' | 'audit' | 'foto'
export type StatusAntrean = 'menunggu' | 'mengirim' | 'perlu_dicek'

export interface ItemAntrean {
  /** UUID dari perangkat; ikut dikirim supaya server tidak mencatat dua kali. */
  client_id: string
  jenis: JenisAntrean
  /** Isi RPC (mis. IsiSimpanNota tanpa client_id) */
  payload: Record<string, unknown>
  /** Waktu dibuat di perangkat (ISO) */
  dibuat: string
  /** Urutan kirim (naik terus di perangkat ini) */
  urut: number
  status: StatusAntrean
  /** Jumlah percobaan yang gagal */
  percobaan: number
  /** Pesan untuk pengguna: alasan ditolak server atau galat terakhir */
  pesan_error?: string
  /** Jangan dicoba otomatis sebelum waktu ini (ms) — jeda setelah galat jaringan */
  coba_lagi_pada?: number
  /** Ringkasan untuk Daftar nota selama belum terkirim (nama customer & logam saat disimpan) */
  tampil?: TampilAntrean
}

/** Yang ditampilkan di bagian "Belum terkirim" / "Perlu dicek" (RENCANA-TABLET 3.4). */
export interface TampilAntrean {
  penjual?: string | null
  pembeli?: string | null
  /** Nama logam, mis. "Tembaga, Kuningan" */
  logam: string
  /** kg, 1 desimal */
  berat: number
  /** Rupiah; audit = 0 */
  total: number
}

export type ItemBaru = Pick<ItemAntrean, 'client_id' | 'jenis' | 'payload' | 'tampil'> & { dibuat?: string }

/** Tempat penyimpanan item. IndexedDB di browser; memori untuk tes. */
export interface Penyimpan {
  semua(): Promise<ItemAntrean[]>
  ambil(id: string): Promise<ItemAntrean | undefined>
  simpan(item: ItemAntrean): Promise<void>
  hapus(id: string): Promise<void>
}

export function penyimpanMemori(): Penyimpan {
  const isi = new Map<string, ItemAntrean>()
  const salin = <T>(x: T): T => structuredClone(x)
  return {
    semua: async () => [...isi.values()].map(salin),
    ambil: async (id) => (isi.has(id) ? salin(isi.get(id)!) : undefined),
    simpan: async (item) => void isi.set(item.client_id, salin(item)),
    hapus: async (id) => void isi.delete(id),
  }
}

const NAMA_DB = 'reyoxa-antrean'
const TOKO = 'item'

/** IndexedDB bawaan: satu object store dengan kunci client_id. Tulisan dianggap selesai saat transaksi complete. */
export function penyimpanIndexedDB(nama = NAMA_DB): Penyimpan {
  let db: Promise<IDBDatabase> | null = null
  const buka = () =>
    (db ??= new Promise<IDBDatabase>((ok, gagal) => {
      const r = indexedDB.open(nama, 1)
      r.onupgradeneeded = () => r.result.createObjectStore(TOKO, { keyPath: 'client_id' })
      r.onsuccess = () => {
        const d = r.result
        // Ditutup browser (mis. versi baru di tab lain) → buka lagi pada pemakaian berikutnya.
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
  const baca = async <T>(f: (t: IDBObjectStore) => IDBRequest<T>) => {
    const t = (await buka()).transaction(TOKO, 'readonly').objectStore(TOKO)
    return new Promise<T>((ok, gagal) => {
      const r = f(t)
      r.onsuccess = () => ok(r.result)
      r.onerror = () => gagal(r.error)
    })
  }
  const tulis = async (f: (t: IDBObjectStore) => void) => {
    const tx = (await buka()).transaction(TOKO, 'readwrite')
    f(tx.objectStore(TOKO))
    await new Promise<void>((ok, gagal) => {
      tx.oncomplete = () => ok()
      tx.onerror = () => gagal(tx.error)
      tx.onabort = () => gagal(tx.error ?? new Error('Penyimpanan perangkat dibatalkan'))
    })
  }
  return {
    semua: () => baca((t) => t.getAll() as IDBRequest<ItemAntrean[]>),
    ambil: (id) => baca((t) => t.get(id) as IDBRequest<ItemAntrean | undefined>),
    simpan: (item) => tulis((t) => t.put(item)),
    hapus: (id) => tulis((t) => t.delete(id)),
  }
}

export interface Antrean {
  /** Semua item, urut kirim (lama dulu) */
  daftar(): Promise<ItemAntrean[]>
  ambil(id: string): Promise<ItemAntrean | undefined>
  /** Tambah item baru berstatus 'menunggu' (client_id sama → ditimpa) */
  tambah(baru: ItemBaru): Promise<ItemAntrean>
  ubah(id: string, ubahan: Partial<Omit<ItemAntrean, 'client_id'>>): Promise<ItemAntrean | undefined>
  hapus(id: string): Promise<void>
  /** Dipanggil setiap isi antrean berubah (juga dari tab lain). */
  dengar(fn: () => void): () => void
}

/** @param saluran nama BroadcastChannel untuk mengabari tab lain; null = tanpa kabar antar-tab */
export function buatAntrean(p: Penyimpan, saluran: string | null = 'reyoxa-antrean'): Antrean {
  const pendengar = new Set<() => void>()
  const bc =
    saluran && typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(saluran) : null
  if (bc) bc.onmessage = () => pendengar.forEach((f) => f())
  const kabari = () => {
    pendengar.forEach((f) => f())
    bc?.postMessage('berubah')
  }
  let urutTerakhir = 0

  return {
    async daftar() {
      return (await p.semua()).sort((a, b) => a.urut - b.urut || a.client_id.localeCompare(b.client_id))
    },
    ambil: (id) => p.ambil(id),
    async tambah(baru) {
      urutTerakhir = Math.max(Date.now(), urutTerakhir + 1)
      const item: ItemAntrean = {
        client_id: baru.client_id,
        jenis: baru.jenis,
        payload: baru.payload,
        dibuat: baru.dibuat ?? new Date().toISOString(),
        urut: urutTerakhir,
        status: 'menunggu',
        percobaan: 0,
        ...(baru.tampil ? { tampil: baru.tampil } : {}),
      }
      await p.simpan(item)
      kabari()
      return item
    },
    async ubah(id, ubahan) {
      const lama = await p.ambil(id)
      if (!lama) return undefined
      const baru: ItemAntrean = { ...lama, ...ubahan, client_id: id }
      // undefined berarti "hapus kolom ini" (mis. coba_lagi_pada setelah terkirim)
      for (const k of Object.keys(baru) as (keyof ItemAntrean)[]) if (baru[k] === undefined) delete baru[k]
      await p.simpan(baru)
      kabari()
      return baru
    },
    async hapus(id) {
      await p.hapus(id)
      kabari()
    },
    dengar(fn) {
      pendengar.add(fn)
      return () => pendengar.delete(fn)
    },
  }
}

/** UUID untuk client_id. crypto.randomUUID butuh HTTPS/localhost; cadangan dari getRandomValues. */
export function buatClientId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

/** Antrean aplikasi: IndexedDB di browser, memori bila tidak tersedia (tes / browser lama). */
export const antrean: Antrean = buatAntrean(typeof indexedDB !== 'undefined' ? penyimpanIndexedDB() : penyimpanMemori())
