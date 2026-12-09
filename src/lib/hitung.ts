/**
 * Rumus SPEC Bagian 4, meniru fungsi database (simpan_nota, batal_nota, simpan_audit,
 * ringkasan_bulan) untuk PRATINJAU di layar. Database tetap sumber kebenaran:
 * setelah simpan, tampilkan angka dari hasil query (SPEC 10).
 *
 * Aturan angka (AGENTS.md): uang = integer Rupiah, berat = 1 desimal.
 * Di dalam, berat dihitung dalam satuan 0,1 kg (bilangan bulat) dan pembagian memakai
 * BigInt dengan pembulatan setengah-menjauhi-nol, sama seperti `round()` numeric Postgres.
 */

export type JenisNota = 'beli' | 'jual' | 'langsung'

// ---------------------------------------------------------------- dasar

/** round(a / b) setengah menjauhi nol (Postgres `round(numeric)`), tepat untuk bilangan besar. */
export function bagiBulat(a: bigint, b: bigint): bigint {
  if (b === 0n) throw new RangeError('Pembagi nol')
  const negatif = a < 0n !== b < 0n
  const aa = a < 0n ? -a : a
  const bb = b < 0n ? -b : b
  const q = (2n * aa + bb) / (2n * bb)
  return negatif ? -q : q
}

/** 12,5 kg → 125n (satuan 0,1 kg) */
export function persepuluh(kg: number): bigint {
  return BigInt(Math.round(kg * 10))
}

function keKg(sepersepuluh: bigint): number {
  return Number(sepersepuluh) / 10
}

/** Jumlah satu baris: round(bersih × harga). 12,0 × 122.000 = 1.464.000. */
export function kaliKgHarga(kg: number, harga: number): number {
  return Number(bagiBulat(persepuluh(kg) * BigInt(Math.round(harga)), 10n))
}

/** Berat bersih = timbang − potongan (1 desimal). 12,5 − 0,5 = 12,0. */
export function beratBersih(kotor: number, potongan: number): number {
  return keKg(persepuluh(kotor) - persepuluh(potongan))
}

// ---------------------------------------------------------------- stok per logam

/** Keadaan stok satu logam: berat (kg, 1 desimal) dan nilai stok (Rp bulat). */
export interface Stok {
  kg: number
  nilai: number
}

/** HPP rata-rata = nilai ÷ stok, 2 desimal (hanya tampilan). Stok 0 → null. */
export function hppRata(s: Stok): number | null {
  const kg10 = persepuluh(s.kg)
  if (kg10 === 0n) return null
  // nilai / (kg10/10) dibulatkan 2 desimal = round(nilai × 1000 / kg10) / 100
  return Number(bagiBulat(BigInt(s.nilai) * 1000n, kg10)) / 100
}

/** Nota beli: stok += bersih, nilai += jumlah. */
export function setelahBeli(s: Stok, bersih: number, jumlah: number): Stok {
  return { kg: keKg(persepuluh(s.kg) + persepuluh(bersih)), nilai: s.nilai + jumlah }
}

/** Pesan sama persis dengan simpan_nota: "Stok Tembaga tidak cukup (sisa 257,5 kg)". */
export function pesanStokKurang(nama: string, s: Stok): string {
  return `Stok ${nama} tidak cukup (sisa ${s.kg.toFixed(1).replace('.', ',')} kg)`
}

/** HPP yang keluar saat dijual: semua nilai bila stok habis, selain itu round(bersih × nilai ÷ stok). */
export function hppKeluar(s: Stok, bersih: number): number {
  const kg10 = persepuluh(s.kg)
  const b10 = persepuluh(bersih)
  if (b10 === kg10) return s.nilai
  if (kg10 === 0n) return 0
  return Number(bagiBulat(b10 * BigInt(s.nilai), kg10))
}

export type HasilJual = { ok: true; stok: Stok; hppKeluar: number } | { ok: false; galat: string }

/** Nota jual: ditolak bila stok kurang; stok −= bersih, nilai −= HPP keluar. */
export function setelahJual(nama: string, s: Stok, bersih: number): HasilJual {
  if (persepuluh(bersih) > persepuluh(s.kg)) return { ok: false, galat: pesanStokKurang(nama, s) }
  const hk = hppKeluar(s, bersih)
  return { ok: true, hppKeluar: hk, stok: { kg: keKg(persepuluh(s.kg) - persepuluh(bersih)), nilai: s.nilai - hk } }
}

/** batal_nota untuk nota beli: kembalikan berat & jumlah. */
export function batalBeli(s: Stok, bersih: number, jumlah: number): Stok {
  return { kg: keKg(persepuluh(s.kg) - persepuluh(bersih)), nilai: s.nilai - jumlah }
}

/** batal_nota untuk nota jual: kembalikan berat & HPP keluar. */
export function batalJual(s: Stok, bersih: number, hppKeluarBaris: number): Stok {
  return { kg: keKg(persepuluh(s.kg) + persepuluh(bersih)), nilai: s.nilai + hppKeluarBaris }
}

/**
 * Audit stok (simpan_audit): selisih = fisik − sistem; nilai selisih = (fisik − sistem) × HPP,
 * dihitung round(selisih × nilai ÷ stok). Fisik 0 = seluruh nilai hilang.
 * `hppCadangan` (Rp/kg, 2 desimal) dipakai bila stok sistem 0.
 */
export function hitungAudit(
  s: Stok,
  fisik: number,
  hppCadangan = 0,
): { selisihKg: number; nilaiSelisih: number; stok: Stok } {
  const kg10 = persepuluh(s.kg)
  const f10 = persepuluh(fisik)
  const sel10 = f10 - kg10
  let nilaiSelisih: number
  if (f10 === 0n) nilaiSelisih = -s.nilai
  else if (kg10 > 0n) nilaiSelisih = Number(bagiBulat(sel10 * BigInt(s.nilai), kg10))
  else nilaiSelisih = Number(bagiBulat(sel10 * BigInt(Math.round(hppCadangan * 100)), 1000n))
  return {
    selisihKg: keKg(sel10),
    nilaiSelisih: nilaiSelisih === 0 ? 0 : nilaiSelisih,
    stok: sel10 === 0n ? s : { kg: keKg(f10), nilai: s.nilai + nilaiSelisih },
  }
}

export interface BarisAudit {
  stok: Stok
  /** Hasil timbang (kg). null = tidak ditimbang, tidak dikirim ke simpan_audit. */
  fisik: number | null
  /** barang.hpp, dipakai bila stok sistem 0 */
  hpp: number
}

/**
 * Ringkasan layar Audit: hasil per baris dan total selisih (kg & Rp) untuk baris yang
 * ditimbang saja. Sama dengan audit.total_selisih_kg / total_selisih_rp dari simpan_audit.
 */
export function ringkasAudit(baris: BarisAudit[]): {
  hasil: (ReturnType<typeof hitungAudit> | null)[]
  ditimbang: number
  selisihKg: number
  nilaiSelisih: number
} {
  let kg10 = 0n
  let rp = 0
  let ditimbang = 0
  const hasil = baris.map((b) => {
    if (b.fisik == null) return null
    const h = hitungAudit(b.stok, b.fisik, b.hpp)
    ditimbang++
    kg10 += persepuluh(h.selisihKg)
    rp += h.nilaiSelisih
    return h
  })
  return { hasil, ditimbang, selisihKg: keKg(kg10), nilaiSelisih: rp }
}

// ---------------------------------------------------------------- nota

export interface BarisMasukan {
  barangId: number
  /** Nama logam, untuk pesan stok kurang */
  nama: string
  kotor: number
  potongan: number
  /** Beli: harga beli. Jual & langsung: harga jual. Rp/kg */
  harga: number
  /** Khusus langsung: harga beli Rp/kg */
  hargaBeli?: number
}

export interface BarisHasil {
  bersih: number
  jumlah: number
  /** Khusus langsung: round(bersih × harga beli) */
  jumlahBeli: number
  /** Khusus jual: HPP yang keluar (null bila stok tidak diketahui) */
  hppKeluar: number | null
  /** Pesan galat baris (sama dengan simpan_nota), atau null */
  galat: string | null
}

export interface HasilNota {
  baris: BarisHasil[]
  totalBerat: number
  /** Beli: dibayar ke penjual. Jual & langsung: ditagih ke pembeli */
  total: number
  /** Langsung: dibayar ke penjual */
  totalBeli: number
  totalHppKeluar: number
  /** Jual: total − HPP keluar. Langsung: total − total beli. Beli: 0. Null bila HPP belum diketahui. */
  untung: number | null
  /** Galat pertama (baris pertama yang salah), atau null bila nota siap disimpan */
  galat: string | null
}

/**
 * Pratinjau satu nota, urutan & aturan sama dengan simpan_nota.
 * Untuk jual, `stok` (per barangId) dipakai untuk HPP keluar dan cek stok;
 * baris berurutan mengurangi stok yang sama seperti di database.
 */
export function hitungNota(jenis: JenisNota, masukan: BarisMasukan[], stok?: Map<number, Stok>): HasilNota {
  const sisa = new Map(stok)
  // Urutan pemeriksaan sama dengan simpan_nota: isi nota dulu, lalu tiap baris.
  let galat: string | null =
    masukan.length === 0 ? 'Nota belum berisi barang' : masukan.length > 30 ? 'Maksimal 30 baris per nota' : null
  let berat10 = 0n
  let total = 0
  let totalBeli = 0
  let totalHpp = 0
  let hppLengkap = true

  const baris = masukan.map((m, i): BarisHasil => {
    const no = i + 1
    const bersih = beratBersih(m.kotor, m.potongan)
    const hasil: BarisHasil = { bersih, jumlah: 0, jumlahBeli: 0, hppKeluar: null, galat: null }

    if (!(m.kotor > 0) || m.potongan < 0 || persepuluh(bersih) <= 0n) hasil.galat = `Baris ${no}: berat bersih harus lebih dari 0`
    else if (!(m.harga > 0)) hasil.galat = `Baris ${no}: harga belum diisi`
    else if (jenis === 'langsung' && !((m.hargaBeli ?? 0) > 0)) hasil.galat = `Baris ${no}: harga beli belum diisi`

    if (!hasil.galat) {
      hasil.jumlah = kaliKgHarga(bersih, m.harga)
      if (jenis === 'langsung') hasil.jumlahBeli = kaliKgHarga(bersih, m.hargaBeli!)
      if (jenis === 'jual') {
        const s = sisa.get(m.barangId)
        if (!s) hppLengkap = false
        else {
          const j = setelahJual(m.nama, s, bersih)
          if (j.ok) {
            hasil.hppKeluar = j.hppKeluar
            sisa.set(m.barangId, j.stok)
          } else hasil.galat = j.galat
        }
      }
    }

    if (hasil.galat) galat ??= hasil.galat
    else {
      berat10 += persepuluh(bersih)
      total += hasil.jumlah
      totalBeli += hasil.jumlahBeli
      totalHpp += hasil.hppKeluar ?? 0
    }
    return hasil
  })

  let untung: number | null = 0
  if (jenis === 'jual') untung = hppLengkap ? total - totalHpp : null
  if (jenis === 'langsung') untung = total - totalBeli

  return { baris, totalBerat: keKg(berat10), total, totalBeli, totalHppKeluar: totalHpp, untung, galat }
}

/**
 * Stok tiap logam setelah baris-baris nota diterapkan (beli menambah, jual mengurangi,
 * langsung tidak mengubah stok). Baris yang galat dilewati. Peta asli tidak diubah.
 */
export function terapkanNota(jenis: JenisNota, masukan: BarisMasukan[], stok: Map<number, Stok>): Map<number, Stok> {
  const hasil = new Map(stok)
  if (jenis === 'langsung') return hasil
  const h = hitungNota(jenis, masukan, stok)
  masukan.forEach((m, i) => {
    const b = h.baris[i]
    const s = hasil.get(m.barangId)
    if (b.galat || !s) return
    if (jenis === 'beli') hasil.set(m.barangId, setelahBeli(s, b.bersih, b.jumlah))
    else {
      const j = setelahJual(m.nama, s, b.bersih)
      if (j.ok) hasil.set(m.barangId, j.stok)
    }
  })
  return hasil
}

// ---------------------------------------------------------------- laporan bulanan

export interface MasukanRingkasan {
  /** Kas awal bulan (kas awal usaha + transaksi sebelum bulan ini) */
  kasAwal: number
  pembelian: number
  penjualan: number
  untungPenjualan: number
  untungLangsung: number
  selisihAudit: number
  tambahModal: number
  ambilUang: number
  nilaiStokAwal: number
  nilaiStokAkhir: number
  /** Uang dibayar saat nota (0012). Kosong = lunas penuh: sama dengan penjualan / pembelian / untung langsung. */
  uangJual?: number
  uangBeli?: number
  uangLangsung?: number
  pelunasanMasuk?: number
  pelunasanKeluar?: number
  /** Sisa DP belum dibayar pembeli (piutang) dan ke penjual (hutang), awal & akhir bulan */
  piutangAwal?: number
  piutangAkhir?: number
  hutangAwal?: number
  hutangAkhir?: number
  /** Saldo customer (0013): titipan pembeli & saldo saya di penjual, arus kas bulan ini dan posisi awal/akhir */
  saldoPembeliMasuk?: number
  saldoPembeliKembali?: number
  saldoPenjualKeluar?: number
  saldoPenjualKembali?: number
  saldoPembeliAwal?: number
  saldoPembeliAkhir?: number
  saldoPenjualAwal?: number
  saldoPenjualAkhir?: number
}

export interface Ringkasan {
  laba: number
  kasAkhir: number
  modalAwal: number
  totalHarta: number
  totalModalLaba: number
  seimbang: boolean
}

/**
 * Laba, kas, dan neraca (SPEC 4 + 0012 + 0013, sama dengan ringkasan_bulan):
 * Laba = untung jual + untung langsung + selisih audit (tidak dipengaruhi DP atau saldo);
 * Kas = kas awal + uang jual − uang beli + uang langsung + pelunasan masuk − pelunasan keluar
 *       + saldo pembeli masuk − dikembalikan − saldo ke penjual + dikembalikan penjual + tambah modal − ambil uang;
 * Kas + nilai stok + piutang + saldo di penjual = modal awal + tambah − ambil + laba + hutang + saldo pembeli,
 * dengan modal awal = kas awal + nilai stok awal + piutang awal + saldo di penjual awal − hutang awal − saldo pembeli awal.
 */
export function hitungRingkasan(m: MasukanRingkasan): Ringkasan {
  const laba = m.untungPenjualan + m.untungLangsung + m.selisihAudit
  const kasAkhir =
    m.kasAwal +
    (m.uangJual ?? m.penjualan) -
    (m.uangBeli ?? m.pembelian) +
    (m.uangLangsung ?? m.untungLangsung) +
    (m.pelunasanMasuk ?? 0) -
    (m.pelunasanKeluar ?? 0) +
    (m.saldoPembeliMasuk ?? 0) -
    (m.saldoPembeliKembali ?? 0) -
    (m.saldoPenjualKeluar ?? 0) +
    (m.saldoPenjualKembali ?? 0) +
    m.tambahModal -
    m.ambilUang
  const modalAwal =
    m.kasAwal + m.nilaiStokAwal + (m.piutangAwal ?? 0) + (m.saldoPenjualAwal ?? 0) - (m.hutangAwal ?? 0) - (m.saldoPembeliAwal ?? 0)
  const totalHarta = kasAkhir + m.nilaiStokAkhir + (m.piutangAkhir ?? 0) + (m.saldoPenjualAkhir ?? 0)
  const totalModalLaba = modalAwal + m.tambahModal - m.ambilUang + laba + (m.hutangAkhir ?? 0) + (m.saldoPembeliAkhir ?? 0)
  return { laba, kasAkhir, modalAwal, totalHarta, totalModalLaba, seimbang: totalHarta === totalModalLaba }
}

// ---------------------------------------------------------------- DP (uang muka)

/**
 * DP (uang muka): kas hanya menghitung DP; sisa (total − DP) tercatat belum lunas sampai
 * dilunasi (0012, lihat lib/sisa.ts). DP kosong = lunas.
 * Aturan & pesan sama dengan simpan_nota (0008): DP tidak boleh lebih dari total.
 * `dpBeli` khusus transaksi langsung (DP ke penjual, dibanding total nota beli).
 */
export function cekDp(jenis: JenisNota, dp: number, total: number, dpBeli = 0, totalBeli = 0): string | null {
  if (dp < 0 || dpBeli < 0) return 'DP tidak boleh minus'
  if (dp > total) return jenis === 'beli' ? 'DP ke penjual tidak boleh lebih dari total nota' : 'DP dari pembeli tidak boleh lebih dari total nota'
  if (jenis === 'langsung' && dpBeli > totalBeli) return 'DP ke penjual tidak boleh lebih dari total nota beli'
  return null
}
