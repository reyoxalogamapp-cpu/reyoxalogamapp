/**
 * Buku besar & neraca (SPEC 7.3).
 * - Buku stok dibaca dari `mutasi_stok` (SPEC 5.2): saldo awal bulan = sisa baris terakhir
 *   sebelum tanggal 1 (atau 0), lalu semua baris bulan itu urut id.
 * - Kas & neraca dari RPC `ringkasan_bulan` (angka dari database, tidak dihitung ulang).
 */
import { angka, angkaDuaDesimal, angkaKg } from './format'
import { hppRata, persepuluh, type Stok } from './hitung'
import { geserHari, hariIniJakarta, rentangBulan } from './tanggal'

/** Hasil `ringkasan_bulan(p_bulan)` (SPEC 5.2). Uang Rupiah bulat, berat kg. */
export interface RingkasanBulan {
  pembelian: number
  kg_masuk: number
  penjualan: number
  kg_keluar: number
  untung_penjualan: number
  untung_langsung: number
  jumlah_langsung: number
  selisih_audit_kg: number
  selisih_audit_rp: number
  laba: number
  kas_awal: number
  tambah_modal: number
  ambil_uang: number
  kas_akhir: number
  nilai_stok_awal: number
  nilai_stok_akhir: number
  modal_awal: number
  total_harta: number
  total_modal_laba: number
  seimbang: boolean
}

/** Satu baris `mutasi_stok` beserta nota-nya (bila ada). */
export interface MutasiMentah {
  id: number
  barang_id: number
  tanggal: string
  sumber: string
  masuk_kg: number
  keluar_kg: number
  sisa_kg: number
  sisa_nilai: number
  keterangan: string | null
  nota: {
    id: number
    nomor: string
    status: string
    penjual: { nama: string } | null
    pembeli: { nama: string } | null
  } | null
}

export interface BarisBuku {
  kunci: string
  /** Waktu (timestamptz); saldo awal = awal bulan jam 00.00 WIB */
  tanggal: string
  keterangan: string
  masuk: number
  keluar: number
  sisa: number
}

export interface BukuLogam {
  barangId: number
  nama: string
  warna: string
  awal: Stok
  baris: BarisBuku[]
  /** Stok & nilai stok di akhir bulan (atau sekarang, untuk bulan berjalan) */
  akhir: Stok
}

/** Keterangan baris buku stok: "NB-0004 · Pak Slamet", "Batal NB-0004", "Audit stok", "Stok awal". */
export function keteranganMutasi(m: MutasiMentah): string {
  switch (m.sumber) {
    case 'saldo_awal':
      return 'Stok awal'
    case 'audit':
      return 'Audit stok'
    case 'batal_nota':
      return m.keterangan ?? `Batal ${m.nota?.nomor ?? 'nota'}`
    default: {
      const pihak = m.sumber === 'nota_beli' ? m.nota?.penjual?.nama : m.nota?.pembeli?.nama
      const teks = [m.nota?.nomor ?? 'Nota', pihak].filter(Boolean).join(' · ')
      return m.nota?.status === 'batal' ? `${teks} (dibatalkan)` : teks
    }
  }
}

/**
 * Susun buku stok per logam untuk satu bulan.
 * Logam nonaktif hanya ditampilkan bila masih punya stok atau ada keluar-masuk bulan itu.
 * Baris "Saldo awal" dilewati di bulan pertama (stok 0 lalu langsung "Stok awal").
 */
export function susunBukuStok(
  barang: { id: number; nama: string; warna: string; aktif: boolean }[],
  awal: Map<number, Stok>,
  mutasi: MutasiMentah[],
  bulan: string,
): BukuLogam[] {
  const awalBulan = rentangBulan(bulan).awal
  return barang.flatMap((b) => {
    const rows = mutasi.filter((m) => m.barang_id === b.id).sort((x, y) => x.id - y.id)
    const s0 = awal.get(b.id) ?? { kg: 0, nilai: 0 }
    if (!b.aktif && rows.length === 0 && persepuluh(s0.kg) === 0n) return []
    const baris: BarisBuku[] = []
    const bulanPertama = persepuluh(s0.kg) === 0n && s0.nilai === 0 && rows[0]?.sumber === 'saldo_awal'
    if (!bulanPertama) baris.push({ kunci: 'awal', tanggal: awalBulan, keterangan: 'Saldo awal', masuk: 0, keluar: 0, sisa: s0.kg })
    for (const m of rows)
      baris.push({
        kunci: String(m.id),
        tanggal: m.tanggal,
        keterangan: keteranganMutasi(m),
        masuk: m.masuk_kg,
        keluar: m.keluar_kg,
        sisa: m.sisa_kg,
      })
    const terakhir = rows.at(-1)
    const akhir = terakhir ? { kg: terakhir.sisa_kg, nilai: terakhir.sisa_nilai } : s0
    return [{ barangId: b.id, nama: b.nama, warna: b.warna, awal: s0, baris, akhir }]
  })
}

/** Jumlah berat tanpa galat pecahan (0,1 + 0,2 = 0,3). */
export function jumlahKg(daftar: number[]): number {
  return Number(daftar.reduce((s, x) => s + persepuluh(x), 0n)) / 10
}

/** Rekap satu logam sebulan untuk pilihan "Semua logam": awal + masuk − keluar = sisa. */
export interface RekapLogam {
  barangId: number
  nama: string
  warna: string
  awal: number
  masuk: number
  keluar: number
  sisa: number
  nilai: number
}

export function rekapStok(buku: BukuLogam[]): RekapLogam[] {
  return buku.map((b) => ({
    barangId: b.barangId,
    nama: b.nama,
    warna: b.warna,
    awal: b.awal.kg,
    masuk: jumlahKg(b.baris.map((x) => x.masuk)),
    keluar: jumlahKg(b.baris.map((x) => x.keluar)),
    sisa: b.akhir.kg,
    nilai: b.akhir.nilai,
  }))
}

export interface BarisGabungan extends BarisBuku {
  barangId: number
  nama: string
  warna: string
}

/** Keluar-masuk gudang semua logam dalam satu daftar, urut seperti tercatat (id mutasi). Tanpa baris "Saldo awal". */
export function gabungMutasi(buku: BukuLogam[]): BarisGabungan[] {
  return buku
    .flatMap((b) =>
      b.baris.filter((x) => x.kunci !== 'awal').map((x) => ({ ...x, barangId: b.barangId, nama: b.nama, warna: b.warna })),
    )
    .sort((a, b) => Number(a.kunci) - Number(b.kunci))
}

/** HPP untuk teks: 120000 → "120.000"; 120093.21 → "120.093,21" */
export function teksHpp(hpp: number): string {
  return Number.isInteger(hpp) ? angka(hpp) : angkaDuaDesimal(hpp)
}

/** "245,5 kg × HPP Rp 120.000" (SPEC 7.3); stok 0 → "Stok kosong" */
export function rumusNilaiStok(s: Stok): string {
  const h = hppRata(s)
  return h == null ? 'Stok kosong' : `${angkaKg(s.kg)} kg × HPP Rp ${teksHpp(h)}`
}

/** "Laba = untung penjualan 339.641 + untung langsung 240.000 − selisih audit 350.233 = 229.408." */
export function teksRumusLaba(r: Pick<RingkasanBulan, 'untung_penjualan' | 'untung_langsung' | 'selisih_audit_rp' | 'laba'>): string {
  const tanda = (n: number) => (n < 0 ? '−' : '+')
  return (
    `Laba = untung penjualan ${angka(r.untung_penjualan)} ` +
    `${tanda(r.untung_langsung)} untung langsung ${angka(Math.abs(r.untung_langsung))} ` +
    `${tanda(r.selisih_audit_rp)} selisih audit ${angka(Math.abs(r.selisih_audit_rp))} = ${angka(r.laba)}.`
  )
}

/** Tanggal neraca: hari ini untuk bulan berjalan, selain itu hari terakhir bulan. "YYYY-MM-DD" */
export function tanggalNeraca(bulan: string, kini: Date = new Date()): string {
  const hariIni = hariIniJakarta(kini)
  return hariIni.startsWith(bulan) ? hariIni : geserHari(rentangBulan(bulan).tglAkhir, -1)
}

/** Satu baris angka di kartu Kas / Neraca (layar dan PDF memakai daftar yang sama). */
export interface BarisAngka {
  label: string
  nilai: number
  /** plus = menambah (hijau), minus = mengurangi (merah) */
  arah?: 'plus' | 'minus'
  /** Baris jumlah (tebal, bergaris atas) */
  jumlah?: boolean
}

/** Kas bulan ini (SPEC 7.3). Tambah modal / ambil uang hanya tampil bila ada. */
export function barisKas(r: RingkasanBulan): BarisAngka[] {
  return [
    { label: 'Kas awal bulan', nilai: r.kas_awal },
    { label: '+ Uang masuk dari nota jual', nilai: r.penjualan, arah: 'plus' },
    { label: '− Uang keluar untuk nota beli', nilai: r.pembelian, arah: 'minus' },
    { label: '+ Untung transaksi langsung', nilai: r.untung_langsung, arah: 'plus' },
    ...(r.tambah_modal ? [{ label: '+ Tambah modal', nilai: r.tambah_modal, arah: 'plus' as const }] : []),
    ...(r.ambil_uang ? [{ label: '− Ambil uang', nilai: r.ambil_uang, arah: 'minus' as const }] : []),
    { label: 'Kas akhir', nilai: r.kas_akhir, jumlah: true },
  ]
}

/** Neraca: HARTA dan MODAL & LABA (SPEC 7.3). */
export function barisNeraca(r: RingkasanBulan): { harta: BarisAngka[]; modal: BarisAngka[] } {
  return {
    harta: [
      { label: 'Kas', nilai: r.kas_akhir },
      { label: 'Nilai stok (HPP rata-rata)', nilai: r.nilai_stok_akhir },
      { label: 'Total harta', nilai: r.total_harta, jumlah: true },
    ],
    modal: [
      { label: 'Modal awal bulan', nilai: r.modal_awal },
      ...(r.tambah_modal ? [{ label: 'Tambah modal', nilai: r.tambah_modal }] : []),
      ...(r.ambil_uang ? [{ label: 'Ambil uang', nilai: -r.ambil_uang }] : []),
      { label: 'Laba bulan ini', nilai: r.laba },
      { label: 'Total modal & laba', nilai: r.total_modal_laba, jumlah: true },
    ],
  }
}

/** Warna angka: menambah → hijau (atau merah bila negatif), mengurangi → merah. */
export function nadaAngka(b: BarisAngka): 'hijau' | 'merah' | null {
  if (b.arah === 'plus') return b.nilai < 0 ? 'merah' : 'hijau'
  if (b.arah === 'minus') return 'merah'
  return null
}

/** "Buku-Besar-Neraca_November-2026.pdf" */
export function namaFileBuku(namaBulanTeks: string): string {
  return `Buku-Besar-Neraca_${namaBulanTeks.replace(/\s+/g, '-')}.pdf`
}
