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
  /** Uang yang benar-benar dibayar saat nota (0012): DP bila diisi, total bila lunas */
  uang_jual: number
  uang_beli: number
  /** Transaksi langsung: uang masuk dari pembeli − uang keluar ke penjual (= untung bila keduanya lunas) */
  uang_langsung: number
  /** Pelunasan sisa DP dengan uang: dari pembeli (masuk) dan ke penjual (keluar) */
  pelunasan_masuk: number
  pelunasan_keluar: number
  /** Pelunasan sisa DP yang dipotong dari saldo customer (0013, kas tidak berubah) */
  pelunasan_saldo_masuk: number
  pelunasan_saldo_keluar: number
  /** Saldo customer bulan ini (0013): titipan pembeli masuk/dikembalikan, saldo ke penjual keluar/dikembalikan */
  saldo_pembeli_masuk: number
  saldo_pembeli_kembali: number
  saldo_penjual_keluar: number
  saldo_penjual_kembali: number
  tambah_modal: number
  ambil_uang: number
  kas_akhir: number
  nilai_stok_awal: number
  nilai_stok_akhir: number
  /** Sisa yang belum dibayar pembeli (uang akan masuk) */
  piutang_awal: number
  piutang_akhir: number
  /** Sisa yang belum dibayar ke penjual (uang akan keluar) */
  hutang_awal: number
  hutang_akhir: number
  /** Saldo pembeli = uang titipan pembeli di usaha (kewajiban) */
  saldo_pembeli_awal: number
  saldo_pembeli_akhir: number
  /** Saldo saya di penjual = uang usaha yang sudah di penjual (harta) */
  saldo_penjual_awal: number
  saldo_penjual_akhir: number
  /**
   * Hutang/piutang uang tanpa nota (0015). Kosong di data lama (sebelum 0015) = 0.
   * Kas: uang dipinjamkan (keluar) / dipinjam (masuk) saat dicatat, lalu pembayarannya.
   */
  piutang_lain_keluar?: number
  hutang_lain_masuk?: number
  bayar_piutang_lain?: number
  bayar_hutang_lain?: number
  /** Posisi piutang tanpa nota (harta) dan hutang tanpa nota (kewajiban); hutang lama termasuk */
  piutang_lain_awal?: number
  piutang_lain_akhir?: number
  hutang_lain_awal?: number
  hutang_lain_akhir?: number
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
    case 'ubah_nota':
      // 0016: isi lama nota yang diubah ditarik dulu ("Ubah NB-0004 (isi lama)")
      return m.keterangan ?? `Ubah ${m.nota?.nomor ?? 'nota'} (isi lama)`
    default: {
      const pihak = m.sumber === 'nota_beli' ? m.nota?.penjual?.nama : m.nota?.pembeli?.nama
      const teks = [m.nota?.nomor ?? 'Nota', pihak].filter(Boolean).join(' · ')
      // 0016: baris isi baru setelah nota diubah diberi keterangan "isi baru"
      const ket = m.keterangan ? ` (${m.keterangan})` : ''
      return m.nota?.status === 'batal' ? `${teks}${ket} (dibatalkan)` : `${teks}${ket}`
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

/** Angka opsional dari ringkasan (kunci baru 0015 tidak ada di data lama) */
const nol = (x: number | undefined) => x ?? 0

/**
 * Kas bulan ini (SPEC 7.3, 0012, 0013, 0015): uang yang benar-benar masuk/keluar. Nota belum lunas
 * hanya menghitung uang yang dibayar saat nota; sisanya masuk kas saat dilunasi. Bagian nota yang
 * dipotong saldo tidak masuk kas lagi (uangnya sudah dihitung saat saldo dicatat). Baris pelunasan,
 * saldo customer, hutang/piutang tanpa nota, tambah modal, dan ambil uang hanya tampil bila ada.
 */
export function barisKas(r: RingkasanBulan): BarisAngka[] {
  const ada = (nilai: number | undefined, b: BarisAngka) => (nilai ? [b] : [])
  return [
    { label: 'Kas awal bulan', nilai: r.kas_awal },
    { label: '+ Uang masuk dari nota jual', nilai: r.uang_jual, arah: 'plus' },
    { label: '− Uang keluar untuk nota beli', nilai: r.uang_beli, arah: 'minus' },
    {
      label: r.uang_langsung === r.untung_langsung ? '+ Untung transaksi langsung' : '+ Transaksi langsung (masuk − keluar)',
      nilai: r.uang_langsung,
      arah: 'plus',
    },
    ...ada(r.pelunasan_masuk, { label: '+ Pelunasan dari pembeli', nilai: r.pelunasan_masuk, arah: 'plus' }),
    ...ada(r.pelunasan_keluar, { label: '− Pelunasan ke penjual', nilai: r.pelunasan_keluar, arah: 'minus' }),
    ...ada(r.saldo_pembeli_masuk, { label: '+ Saldo dititip pembeli', nilai: r.saldo_pembeli_masuk, arah: 'plus' }),
    ...ada(r.saldo_pembeli_kembali, { label: '− Saldo dikembalikan ke pembeli', nilai: r.saldo_pembeli_kembali, arah: 'minus' }),
    ...ada(r.saldo_penjual_keluar, { label: '− Saldo diberikan ke penjual', nilai: r.saldo_penjual_keluar, arah: 'minus' }),
    ...ada(r.saldo_penjual_kembali, { label: '+ Saldo dikembalikan penjual', nilai: r.saldo_penjual_kembali, arah: 'plus' }),
    ...ada(r.piutang_lain_keluar, { label: '− Uang dipinjamkan (piutang)', nilai: nol(r.piutang_lain_keluar), arah: 'minus' }),
    ...ada(r.bayar_piutang_lain, { label: '+ Piutang dibayar', nilai: nol(r.bayar_piutang_lain), arah: 'plus' }),
    ...ada(r.hutang_lain_masuk, { label: '+ Uang dipinjam (hutang)', nilai: nol(r.hutang_lain_masuk), arah: 'plus' }),
    ...ada(r.bayar_hutang_lain, { label: '− Hutang dibayar', nilai: nol(r.bayar_hutang_lain), arah: 'minus' }),
    ...ada(r.tambah_modal, { label: '+ Tambah modal', nilai: r.tambah_modal, arah: 'plus' }),
    ...ada(r.ambil_uang, { label: '− Ambil uang', nilai: r.ambil_uang, arah: 'minus' }),
    { label: 'Kas akhir', nilai: r.kas_akhir, jumlah: true },
  ]
}

/** Ada sisa DP (belum lunas) di awal atau akhir bulan */
export function adaSisaDp(r: Pick<RingkasanBulan, 'piutang_awal' | 'piutang_akhir' | 'hutang_awal' | 'hutang_akhir'>): boolean {
  return r.piutang_awal !== 0 || r.piutang_akhir !== 0 || r.hutang_awal !== 0 || r.hutang_akhir !== 0
}

/** Ada hutang/piutang tanpa nota di awal atau akhir bulan, atau bergerak bulan ini (0015) */
export function adaHutangLain(
  r: Pick<
    RingkasanBulan,
    'piutang_lain_awal' | 'piutang_lain_akhir' | 'hutang_lain_awal' | 'hutang_lain_akhir' | 'piutang_lain_keluar' | 'hutang_lain_masuk'
  >,
): boolean {
  return [r.piutang_lain_awal, r.piutang_lain_akhir, r.hutang_lain_awal, r.hutang_lain_akhir, r.piutang_lain_keluar, r.hutang_lain_masuk].some(
    (x) => nol(x) !== 0,
  )
}

/** Ada saldo customer (pembeli atau di penjual) di awal atau akhir bulan, atau bergerak bulan ini */
export function adaSaldo(
  r: Pick<
    RingkasanBulan,
    'saldo_pembeli_awal' | 'saldo_pembeli_akhir' | 'saldo_penjual_awal' | 'saldo_penjual_akhir' | 'saldo_pembeli_masuk' | 'saldo_penjual_keluar'
  >,
): boolean {
  return [r.saldo_pembeli_awal, r.saldo_pembeli_akhir, r.saldo_penjual_awal, r.saldo_penjual_akhir, r.saldo_pembeli_masuk, r.saldo_penjual_keluar].some(
    (x) => x !== 0,
  )
}

type Kewajiban = Pick<RingkasanBulan, 'hutang_akhir' | 'saldo_pembeli_akhir' | 'hutang_lain_akhir'>

/** Ada kewajiban di neraca: sisa ke penjual, saldo titipan pembeli, atau hutang tanpa nota */
function adaKewajiban(r: Kewajiban): boolean {
  return r.hutang_akhir !== 0 || r.saldo_pembeli_akhir !== 0 || nol(r.hutang_lain_akhir) !== 0
}

/** Judul bagian kanan neraca: "MODAL & LABA", atau "MODAL, LABA & HUTANG" bila ada hutang / titipan pembeli. */
export function judulModalNeraca(r: Kewajiban): string {
  return adaKewajiban(r) ? 'MODAL, LABA & HUTANG' : 'MODAL & LABA'
}

/**
 * Neraca (SPEC 7.3, 0012, 0013, 0015):
 * Kas + Nilai stok + Piutang + Saldo di penjual + Piutang tanpa nota
 *   = Modal awal + tambah − ambil + Laba + Hutang + Saldo pembeli + Hutang tanpa nota.
 * Piutang, hutang, dan saldo customer hanya tampil bila ada.
 */
export function barisNeraca(r: RingkasanBulan): { harta: BarisAngka[]; modal: BarisAngka[] } {
  return {
    harta: [
      { label: 'Kas', nilai: r.kas_akhir },
      { label: 'Nilai stok (HPP rata-rata)', nilai: r.nilai_stok_akhir },
      ...(r.piutang_akhir ? [{ label: 'Sisa belum dibayar pembeli', nilai: r.piutang_akhir }] : []),
      ...(r.saldo_penjual_akhir ? [{ label: 'Saldo saya di penjual', nilai: r.saldo_penjual_akhir }] : []),
      ...(r.piutang_lain_akhir ? [{ label: 'Piutang tanpa nota', nilai: r.piutang_lain_akhir }] : []),
      { label: 'Total harta', nilai: r.total_harta, jumlah: true },
    ],
    modal: [
      { label: 'Modal awal bulan', nilai: r.modal_awal },
      ...(r.tambah_modal ? [{ label: 'Tambah modal', nilai: r.tambah_modal }] : []),
      ...(r.ambil_uang ? [{ label: 'Ambil uang', nilai: -r.ambil_uang }] : []),
      { label: 'Laba bulan ini', nilai: r.laba },
      ...(r.hutang_akhir ? [{ label: 'Sisa belum dibayar ke penjual', nilai: r.hutang_akhir }] : []),
      ...(r.saldo_pembeli_akhir ? [{ label: 'Saldo titipan pembeli', nilai: r.saldo_pembeli_akhir }] : []),
      ...(r.hutang_lain_akhir ? [{ label: 'Hutang tanpa nota', nilai: r.hutang_lain_akhir }] : []),
      { label: adaKewajiban(r) ? 'Total modal, laba & hutang' : 'Total modal & laba', nilai: r.total_modal_laba, jumlah: true },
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
