/**
 * Pengirim antrean (docs/RENCANA-TABLET.md 3.3).
 *
 * - Mengirim satu per satu sesuai urutan, di bawah kunci `navigator.locks` (satu pengirim untuk
 *   semua tab). Server tetap menghitung stok, HPP, nomor, saldo, dan sisa.
 * - Galat jaringan → item tetap 'menunggu', dicoba lagi dengan jeda 2 → 5 → 15 → 30 → 60 detik.
 *   Item sesudahnya menunggu juga supaya urutan nota tidak berubah.
 * - Ditolak database (raise exception: stok tidak cukup, saldo kurang, …) → 'perlu_dicek',
 *   tidak dicoba ulang otomatis.
 * - Sesi habis → `refreshSession()` sekali lalu coba lagi.
 * - Kiriman ulang selalu membawa client_id yang sama, jadi server mengembalikan nota lama
 *   (`sudah_ada: true`) dan tidak pernah membuat dobel.
 * - Foto stok: path dibuat dari client_id. Unggah ulang berkas yang sudah ada dan catatan
 *   foto_stok yang sudah ada (path unik) dianggap berhasil, jadi tidak pernah dobel.
 */
import { antrean as antreanAplikasi, type Antrean, type ItemAntrean, type ItemBaru, type JenisAntrean } from './antrean'
import { pathKecil, pesanGalatFoto } from './foto'
import { pesanGalatData } from './galatData'
import { PESAN_KONEKSI } from './pesanAuth'
import { queryClient } from './queryClient'
import { aturSinyal, dengarSinyal, statusSinyal } from './sinyal'
import { supabase } from './supabase'
import { bulanIni } from './tanggal'
import type { Json } from '../types/database'

/** Galat dari PostgREST (`{ message, code, details, hint }`). */
export interface GalatRpc {
  message?: string
  code?: string
  details?: string | null
  hint?: string | null
  /** Galat Storage (foto), mis. '409', '413' */
  statusCode?: string
}
export interface JawabanRpc {
  data: unknown
  error: GalatRpc | null
  /** Status HTTP; 0 = tidak sampai ke server (sinyal putus / batas waktu) */
  status: number
}

/**
 * - jaringan: tidak sampai ke server → coba lagi
 * - sesi: token login habis → segarkan sesi lalu coba lagi
 * - bentrok: client_id sama sedang dicatat permintaan lain (23505) → coba lagi, nanti dapat sudah_ada
 * - server: server sedang bermasalah (5xx) → coba lagi, dibatasi
 * - ditolak: database menolak isinya → perlu dicek
 */
export type Golongan = 'jaringan' | 'sesi' | 'bentrok' | 'server' | 'ditolak'

const POLA_JARINGAN = /failed to fetch|networkerror|load failed|network request failed|aborterror|timeouterror|aborted/i

export function golongkanGalat(error: GalatRpc, status: number): Golongan {
  const kode = error.code ?? ''
  if (status === 0 || (!kode && POLA_JARINGAN.test(error.message ?? ''))) return 'jaringan'
  if (kode === '23505') return 'bentrok'
  if (status === 401 || kode === '42501' || kode.startsWith('PGRST3') || /\bjwt\b/i.test(error.message ?? '')) return 'sesi'
  if (status >= 500 || status === 408 || status === 429 || kode.startsWith('PGRST0')) return 'server'
  return 'ditolak'
}

/** Jeda setelah percobaan gagal ke-n (1, 2, 3, …): 2 → 5 → 15 → 30 → 60 detik. */
export const JEDA_MS = [2_000, 5_000, 15_000, 30_000, 60_000]
export function jedaSetelah(percobaan: number): number {
  return JEDA_MS[Math.min(Math.max(percobaan, 1), JEDA_MS.length) - 1]
}
/** Server 5xx berulang sebanyak ini → perlu dicek (galat jaringan dicoba terus tanpa batas). */
export const MAKS_PERCOBAAN_SERVER = 10
/** Nota yang terkirim kurang dari ini setelah dibuat memakai jam server, bukan jam perangkat. */
export const BATAS_SEGERA_MS = 60_000
/** Batas waktu satu kiriman. Lewat dari ini dianggap sinyal putus (aman: kiriman ulang tidak dobel). */
export const BATAS_WAKTU_MS = 15_000
const BATAS_WAKTU_PING_MS = 5_000
/** Batas waktu unggah satu berkas foto (≤ 400 KB) di sinyal lemah */
export const BATAS_WAKTU_FOTO_MS = 45_000

/** Kunci cache yang disegarkan setelah terkirim (sama seperti useSimpanNota / useSimpanAudit). */
export const KUNCI_SEGAR: Record<JenisAntrean, string[]> = {
  nota: ['barang', 'ada-transaksi', 'customer', 'customer-terakhir', 'nota', 'ringkasan', 'buku', 'sisa', 'saldo'],
  audit: ['barang', 'ada-transaksi', 'audit', 'ringkasan', 'buku'],
  foto: ['foto', 'penyimpanan'],
}

/**
 * Isi yang dikirim ke server. client_id selalu ikut. Jam perangkat (`tanggal`) hanya untuk nota
 * yang memang tertahan (lebih dari 1 menit) dan masih di bulan yang sama (Asia/Jakarta) dengan
 * saat dikirim: nota yang langsung terkirim memakai jam server (jam tablet bisa salah), dan nota
 * yang melewati pergantian bulan tidak mundur ke bulan lalu (stok awal bulan di Buku stok tetap
 * benar). Audit selalu memakai tanggal server.
 */
export function isiKirim(item: ItemAntrean, sekarang: number): Record<string, unknown> {
  const { tanggal: _abaikan, ...isi } = item.payload
  const p: Record<string, unknown> = { ...isi, client_id: item.client_id }
  if (item.jenis === 'nota') {
    const dibuat = Date.parse(item.dibuat)
    if (sekarang - dibuat > BATAS_SEGERA_MS && bulanIni(new Date(dibuat)) === bulanIni(new Date(sekarang))) {
      p.tanggal = item.dibuat
    }
  }
  return p
}

/** Jalur ke server. Diganti tiruan di tes. */
export interface Kurir {
  rpc(nama: 'simpan_nota' | 'simpan_audit', p: Record<string, unknown>): Promise<JawabanRpc>
  /** Unggah foto stok (payload: path, barang_id, besar, kecil) lalu catat di foto_stok */
  unggahFoto(p: Record<string, unknown>): Promise<JawabanRpc>
  ping(): Promise<boolean>
  segarkanSesi(): Promise<boolean>
}

/** Galat dari Supabase Storage (StorageApiError / StorageUnknownError) */
interface GalatStorage {
  message?: string
  status?: number
  statusCode?: string
}

/** Berkas dengan path itu sudah ada (unggahan sebelumnya sampai, jawabannya hilang). */
export function sudahAdaDiStorage(e: GalatStorage): boolean {
  return e.status === 409 || e.statusCode === '409' || /already exists|duplicate/i.test(e.message ?? '')
}

/** Galat Storage → bentuk jawaban RPC. Tanpa status HTTP = tidak sampai ke server. */
export function jawabanStorage(e: GalatStorage): JawabanRpc {
  return {
    data: null,
    error: { message: e.message ?? 'Galat penyimpanan foto', code: '', statusCode: e.statusCode },
    status: typeof e.status === 'number' ? e.status : 0,
  }
}

/** Janji yang dibatasi waktunya; lewat batas = galat jaringan (unggah ulang aman, path sama). */
async function denganBatas<T>(janji: Promise<T>, ms: number): Promise<T | { data: null; error: GalatStorage }> {
  let t: ReturnType<typeof setTimeout> | undefined
  const habis = new Promise<{ data: null; error: GalatStorage }>((ok) => {
    t = setTimeout(() => ok({ data: null, error: { message: 'TimeoutError: batas waktu unggah habis' } }), ms)
  })
  try {
    return await Promise.race([janji, habis])
  } finally {
    clearTimeout(t)
  }
}

export function batasWaktu(ms: number): AbortSignal {
  if (typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(ms)
  const c = new AbortController()
  setTimeout(() => c.abort(new DOMException('Batas waktu habis', 'TimeoutError')), ms)
  return c.signal
}

export const kurirSupabase: Kurir = {
  async rpc(nama, p) {
    const args = { p: p as Json }
    const r =
      nama === 'simpan_nota'
        ? await supabase.rpc('simpan_nota', args).abortSignal(batasWaktu(BATAS_WAKTU_MS))
        : await supabase.rpc('simpan_audit', args).abortSignal(batasWaktu(BATAS_WAKTU_MS))
    return { data: r.data, error: r.error, status: r.status }
  },
  async unggahFoto(p) {
    const path = String(p.path)
    const st = supabase.storage.from('foto-stok')
    const opsi = { contentType: 'image/jpeg', cacheControl: '31536000' }
    const b = await denganBatas(st.upload(path, p.besar as Blob, opsi), BATAS_WAKTU_FOTO_MS)
    if (b.error && !sudahAdaDiStorage(b.error)) return jawabanStorage(b.error)
    if (p.kecil instanceof Blob) {
      // Foto kecil hanya pelengkap (grid memakai foto besar bila tidak ada); hanya sinyal putus yang diulang.
      const k = await denganBatas(st.upload(pathKecil(path), p.kecil, opsi), BATAS_WAKTU_FOTO_MS)
      if (k.error && !sudahAdaDiStorage(k.error) && typeof k.error.status !== 'number') return jawabanStorage(k.error)
    }
    const barang_id = typeof p.barang_id === 'number' ? p.barang_id : null
    const r = await supabase.from('foto_stok').insert({ path, barang_id }).abortSignal(batasWaktu(BATAS_WAKTU_MS))
    // 23505 = catatan dengan path ini sudah ada (kiriman sebelumnya sampai): berhasil.
    if (r.error && r.error.code !== '23505') {
      const j: JawabanRpc = { data: null, error: r.error, status: r.status }
      // Ditolak database: berkas yang sudah terunggah dibuang lagi (seperti unggah biasa).
      if (golongkanGalat(r.error, r.status) === 'ditolak') await st.remove([path, pathKecil(path)]).catch(() => undefined)
      return j
    }
    return { data: { path }, error: null, status: 201 }
  },
  async ping() {
    try {
      const { error } = await supabase.rpc('ping').abortSignal(batasWaktu(BATAS_WAKTU_PING_MS))
      return !error
    } catch {
      return false
    }
  },
  async segarkanSesi() {
    try {
      const { error } = await supabase.auth.refreshSession()
      return !error
    } catch {
      return false
    }
  },
}

type HasilKirim = { golongan: 'terkirim'; data: unknown } | { golongan: Golongan; galat: GalatRpc }

async function kirimSatu(item: ItemAntrean, kurir: Kurir, sekarang: number): Promise<HasilKirim> {
  const nama = item.jenis === 'nota' ? 'simpan_nota' : 'simpan_audit'
  const kirim = async (): Promise<HasilKirim> => {
    let j: JawabanRpc
    try {
      j = item.jenis === 'foto' ? await kurir.unggahFoto(item.payload) : await kurir.rpc(nama, isiKirim(item, sekarang))
    } catch (e) {
      j = { data: null, error: { message: e instanceof Error ? `${e.name}: ${e.message}` : String(e) }, status: 0 }
    }
    return j.error ? { golongan: golongkanGalat(j.error, j.status), galat: j.error } : { golongan: 'terkirim', data: j.data }
  }
  const r = await kirim()
  if (r.golongan !== 'sesi') return r
  // Token habis: segarkan sekali. Gagal disegarkan (offline / belum masuk lagi) → tetap menunggu.
  if (!(await kurir.segarkanSesi())) return r
  const ulang = await kirim()
  return ulang.golongan === 'sesi' ? { golongan: 'ditolak', galat: (ulang as { galat: GalatRpc }).galat } : ulang
}

export type HasilItem =
  | { status: 'terkirim'; data: unknown }
  | { status: 'antre'; galat: GalatRpc }
  | { status: 'ditolak'; galat: GalatRpc }

export interface OpsiJalan {
  /** Abaikan jeda tunggu (mis. tombol Simpan / Kirim sekarang, atau ping baru saja berhasil) */
  paksa?: boolean
  /** Bila pengirim lain sedang jalan: true = lewati putaran ini, false = tunggu giliran */
  lewatiBilaSibuk?: boolean
  sekarang?: () => number
  setelahTerkirim?: (item: ItemAntrean, data: unknown) => unknown
}

const NAMA_KUNCI = 'reyoxa-kirim-antrean'
let rantaiCadangan: Promise<unknown> = Promise.resolve()

/** Satu pengirim untuk semua tab (Web Locks). Cadangan: rantai promise di tab ini. */
async function denganKunci<T>(lewatiBilaSibuk: boolean, f: () => Promise<T>): Promise<T | null> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined
  if (locks?.request) {
    return locks.request(NAMA_KUNCI, { ifAvailable: lewatiBilaSibuk }, async (kunci) => (kunci ? f() : null))
  }
  const jalan = rantaiCadangan.then(f, f)
  rantaiCadangan = jalan.catch(() => undefined)
  return jalan
}

/** Pesan untuk pengguna dari galat kiriman. */
export function pesanKiriman(galat: GalatRpc, golongan: Golongan, jenis: JenisAntrean = 'nota'): string {
  if (golongan === 'jaringan') return PESAN_KONEKSI
  if (golongan === 'sesi') return `Sesi masuk berakhir. Masuk lagi supaya ${jenis} terkirim.`
  if (golongan === 'server' || golongan === 'bentrok') return 'Server sedang sibuk. Dicoba lagi otomatis.'
  return jenis === 'foto' ? pesanGalatFoto(galat) : pesanGalatData(galat)
}

/**
 * Kirim isi antrean sesuai urutan. Mengembalikan hasil per client_id untuk item yang dicoba.
 * Berhenti pada galat jaringan pertama supaya urutan tetap.
 */
export async function jalankanAntrean(a: Antrean, kurir: Kurir, opsi: OpsiJalan = {}): Promise<Map<string, HasilItem>> {
  const hasil = new Map<string, HasilItem>()
  const jam = opsi.sekarang ?? Date.now
  await denganKunci(opsi.lewatiBilaSibuk ?? false, async () => {
    for (const item of await a.daftar()) {
      // 'mengirim' di sini pasti sisa kiriman yang terputus (aplikasi ditutup): kunci sedang kita pegang.
      if (item.status === 'perlu_dicek') continue
      const kini = jam()
      if (!opsi.paksa && (item.coba_lagi_pada ?? 0) > kini) break
      await a.ubah(item.client_id, { status: 'mengirim' })
      const r = await kirimSatu(item, kurir, kini)
      const percobaan = item.percobaan + 1

      if (r.golongan === 'terkirim') {
        await a.hapus(item.client_id)
        aturSinyal('online')
        hasil.set(item.client_id, { status: 'terkirim', data: r.data })
        await opsi.setelahTerkirim?.(item, r.data)
        continue
      }
      const { galat } = r as { galat: GalatRpc }
      if (r.golongan === 'ditolak' || (r.golongan === 'server' && percobaan >= MAKS_PERCOBAAN_SERVER)) {
        await a.ubah(item.client_id, {
          status: 'perlu_dicek',
          percobaan,
          pesan_error: pesanKiriman(galat, r.golongan, item.jenis),
          coba_lagi_pada: undefined,
        })
        hasil.set(item.client_id, { status: 'ditolak', galat })
        continue
      }
      await a.ubah(item.client_id, {
        status: 'menunggu',
        percobaan,
        pesan_error: pesanKiriman(galat, r.golongan, item.jenis),
        coba_lagi_pada: kini + jedaSetelah(percobaan),
      })
      if (r.golongan === 'jaringan') aturSinyal('offline')
      hasil.set(item.client_id, { status: 'antre', galat })
      break
    }
  })
  return hasil
}

/** Segarkan cache halaman setelah item terkirim. */
export function segarkanSetelahKirim(item: ItemAntrean) {
  return Promise.all(KUNCI_SEGAR[item.jenis].map((k) => queryClient.invalidateQueries({ queryKey: [k] })))
}

export type HasilSimpan = { antre: false; data: unknown } | { antre: true; client_id: string }

export interface OpsiSimpan extends OpsiJalan {
  /**
   * Draft "Perlu dicek" yang dibuka lagi (Ubah & kirim ulang): bila ditolak lagi, item tetap di
   * antrean sebagai 'perlu_dicek' dengan isi terbaru, supaya tidak hilang saat halaman ditinggal.
   */
  pertahankanBilaDitolak?: boolean
}

/**
 * Dipakai tombol Simpan: item ditulis ke antrean dulu, lalu antrean dijalankan (item lama lebih
 * dulu). Terkirim → data dari server. Sinyal putus → `{ antre: true }` dan item tetap di antrean.
 * Ditolak database → item dibuang (kecuali `pertahankanBilaDitolak`) dan galatnya dilempar,
 * supaya form yang masih terbuka bisa menampilkannya seperti biasa.
 */
export async function simpanLewatAntrean(
  baru: ItemBaru,
  a: Antrean = antreanAplikasi,
  kurir: Kurir = kurirSupabase,
  opsi: OpsiSimpan = { setelahTerkirim: segarkanSetelahKirim },
): Promise<HasilSimpan> {
  await a.tambah(baru)
  // Sudah diketahui putus: jangan membuat kasir menunggu batas waktu. Pengirim di latar
  // mengecek sinyal (ping) dan mengirimnya begitu tersambung.
  if (statusSinyal() === 'offline') {
    void kirimSekarang()
    return { antre: true, client_id: baru.client_id }
  }
  const hasil = await jalankanAntrean(a, kurir, { ...opsi, paksa: true, lewatiBilaSibuk: false })
  const h = hasil.get(baru.client_id)
  if (h?.status === 'terkirim') return { antre: false, data: h.data }
  if (h?.status === 'ditolak') {
    if (!opsi.pertahankanBilaDitolak) await a.hapus(baru.client_id)
    throw h.galat
  }
  return { antre: true, client_id: baru.client_id }
}

/**
 * Hapus draft (tombol "Hapus draft" di Daftar nota). Memegang kunci yang sama dengan pengirim,
 * jadi tidak pernah menghapus item yang sedang dikirim. 'sudah_terkirim' = item sudah tidak ada
 * (baru saja terkirim atau dihapus dari tab lain).
 */
export async function hapusDraft(id: string, a: Antrean = antreanAplikasi): Promise<'dihapus' | 'sudah_terkirim'> {
  const r = await denganKunci(false, async () => {
    if (!(await a.ambil(id))) return 'sudah_terkirim' as const
    await a.hapus(id)
    return 'dihapus' as const
  })
  return r ?? 'sudah_terkirim'
}

/** Ada item yang masih bisa dikirim otomatis (bukan 'perlu_dicek')? */
async function adaYangMenunggu(a: Antrean): Promise<boolean> {
  return (await a.daftar()).some((i) => i.status !== 'perlu_dicek')
}

/** Selang pemeriksaan selama antrean tidak kosong. */
export const SELANG_MS = 15_000
let putaranAktif: ((paksa: boolean) => Promise<void>) | null = null

/** Tombol "Kirim sekarang": cek sinyal lalu kirim tanpa menunggu jeda. */
export function kirimSekarang(): Promise<void> {
  return putaranAktif ? putaranAktif(true) : Promise.resolve()
}

/**
 * Jalankan pengirim di latar: saat aplikasi dibuka, saat event `online`, saat aplikasi terlihat
 * lagi, saat isi antrean berubah, saat sinyal kembali (permintaan apa pun sampai ke server), dan
 * paling lama tiap 15 detik selama antrean tidak kosong. Selama offline, sinyal dicek (ping) tiap
 * 15 detik walau antrean kosong, supaya status tidak tertahan "offline".
 * Mengembalikan fungsi untuk menghentikannya.
 */
export function mulaiPengirim(a: Antrean = antreanAplikasi, kurir: Kurir = kurirSupabase): () => void {
  let berhenti = false
  let timer: ReturnType<typeof setTimeout> | undefined
  /** Putaran yang sedang berjalan; permintaan selama itu dijalankan sesudahnya (paksa tidak hilang). */
  let berjalan: Promise<void> | null = null
  let susulan: boolean | null = null

  async function jadwalkan() {
    clearTimeout(timer)
    if (berhenti || berjalan) return
    if (statusSinyal() === 'offline') {
      timer = setTimeout(() => void putaran(false), SELANG_MS)
      return
    }
    const tunggu = (await a.daftar()).filter((i) => i.status !== 'perlu_dicek')
    if (berhenti || berjalan || tunggu.length === 0) return
    const berikut = Math.min(...tunggu.map((i) => i.coba_lagi_pada ?? 0))
    timer = setTimeout(() => void putaran(false), Math.min(Math.max(berikut - Date.now(), 1_000), SELANG_MS))
  }

  async function satuPutaran(paksa: boolean) {
    // Offline: kirim hanya setelah ping berhasil (Wi-Fi tersambung belum tentu ada internet).
    if (statusSinyal() === 'offline') {
      if (!(await kurir.ping())) return
      aturSinyal('online')
      paksa = true
    }
    if (!(await adaYangMenunggu(a))) return
    await jalankanAntrean(a, kurir, { paksa, lewatiBilaSibuk: true, setelahTerkirim: segarkanSetelahKirim })
  }

  function putaran(paksa: boolean): Promise<void> {
    if (berhenti) return Promise.resolve()
    if (berjalan) {
      susulan = (susulan ?? false) || paksa
      return berjalan
    }
    clearTimeout(timer)
    berjalan = satuPutaran(paksa)
      .catch(() => undefined) // dicoba lagi di putaran berikutnya
      .finally(() => {
        berjalan = null
        if (susulan !== null) {
          const p = susulan
          susulan = null
          void putaran(p)
        } else void jadwalkan()
      })
    return berjalan
  }

  const saatOnline = () => void putaran(true)
  const saatOffline = () => aturSinyal('offline')
  const saatTerlihat = () => document.visibilityState === 'visible' && void putaran(false)
  window.addEventListener('online', saatOnline)
  window.addEventListener('offline', saatOffline)
  document.addEventListener('visibilitychange', saatTerlihat)
  const lepas = a.dengar(() => void jadwalkan())
  // Sinyal kembali (mis. halaman lain berhasil memuat data) → kirim tanpa menunggu jeda.
  // Sinyal putus → mulai cek ping tiap 15 detik.
  const lepasSinyal = dengarSinyal(() => (statusSinyal() === 'online' ? void putaran(true) : void jadwalkan()))
  putaranAktif = putaran
  void putaran(false)

  return () => {
    berhenti = true
    clearTimeout(timer)
    window.removeEventListener('online', saatOnline)
    window.removeEventListener('offline', saatOffline)
    document.removeEventListener('visibilitychange', saatTerlihat)
    lepas()
    lepasSinyal()
    if (putaranAktif === putaran) putaranAktif = null
  }
}
