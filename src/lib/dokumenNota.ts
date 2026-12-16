/**
 * Isi satu dokumen nota (SPEC 9) dari data nota tersimpan. Dipakai bersama oleh
 * pratinjau KertasA4, cetak A4, dan PDF supaya ketiganya selalu sama.
 *
 * Transaksi langsung menghasilkan dua dokumen dengan nomor yang sama:
 * NOTA JUAL untuk pembeli (harga jual) dan NOTA BELI untuk penjual (harga beli).
 * Untung tidak pernah ada di dokumen mana pun.
 */
import type { JenisNota } from './hitung'
import { bayarTunai, dpCetak } from './sisa'
import { hariIniJakarta } from './tanggal'

interface Pihak {
  nama: string
  no_hp: string | null
  alamat: string | null
}

export interface NotaTersimpan {
  nomor: string
  jenis: string
  tanggal: string
  pembayaran: string
  status: string
  total_berat: number
  total: number
  total_beli: number
  /** DP (uang muka): beli → ke penjual; jual & langsung → dari pembeli */
  dp: number
  /** Khusus langsung: DP ke penjual */
  dp_beli: number
  /** Dipotong dari saldo customer (0013); di kertas tampil sebagai DP */
  potong_saldo: number
  potong_saldo_beli: number
  /** 0015: dipilih "Belum lunas" saat nota (kosong di data lama = false) */
  belum_lunas?: boolean
  belum_lunas_beli?: boolean
  penjual: Pihak | null
  pembeli: Pihak | null
  /** Pelunasan sisa yang dibayar belakangan (0012); tanggal "YYYY-MM-DD" */
  pelunasan?: { pihak: string; jumlah: number; tanggal: string }[]
  nota_item: {
    urut: number
    kotor_kg: number
    potongan_kg: number
    bersih_kg: number | null
    harga: number
    harga_beli: number | null
    jumlah: number
    jumlah_beli: number
    barang: { nama: string } | null
  }[]
}

/** Untuk transaksi langsung: dokumen untuk pembeli (`jual`) atau untuk penjual (`beli`). */
export type SisiNota = 'jual' | 'beli'

export interface BarisDokumen {
  nama: string
  kotor: number
  potongan: number
  bersih: number
  harga: number
  jumlah: number
}

export interface DokumenNota {
  judul: 'NOTA BELI' | 'NOTA JUAL'
  nomor: string
  waktu: string
  pihak: { label: 'Penjual' | 'Pembeli'; nama: string | null; detail: string | null }
  pembayaran: 'tunai' | 'transfer'
  dicatatOleh: string
  baris: BarisDokumen[]
  totalBerat: number
  total: number
  /** DP (uang muka) untuk pihak penerima dokumen ini; 0 = tanpa DP. Sisa = total − DP. */
  dp: number
  /** Tidak lunas saat nota dibuat: baris DP & SISA tetap dicetak walau DP 0 (hutang penuh) */
  belumLunas: boolean
  batal: boolean
  /**
   * Tanggal lunas "YYYY-MM-DD" untuk cap LUNAS: tanggal nota bila dibayar penuh saat nota,
   * atau tanggal pelunasan terakhir bila sisanya dilunasi belakangan. null = belum lunas / batal.
   */
  lunas: string | null
  /** "NB-0012_Pak-Slamet.pdf" (SPEC 9) */
  namaFile: string
  /** Teks pesan saat dibagikan: "Nota NB-0012 dari Reyoxa Logam" */
  teksBagikan: string
  /** No HP pihak penerima (untuk WhatsApp), bila ada */
  noHp: string | null
}

/** "Pak Slamet" → "Pak-Slamet"; "CV. Logam (Jaya)" → "CV-Logam-Jaya" */
export function namaUntukFile(nama: string): string {
  return nama.normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'customer'
}

export function dokumenNota(n: NotaTersimpan, dicatatOleh: string, sisi: SisiNota = 'jual'): DokumenNota {
  const jenis = n.jenis as JenisNota
  const untukPenjual = jenis === 'beli' || (jenis === 'langsung' && sisi === 'beli')
  const pakaiHargaBeli = jenis === 'langsung' && sisi === 'beli'
  const pihak = untukPenjual ? n.penjual : n.pembeli
  const nama = pihak?.nama ?? null
  const tagihan = pakaiHargaBeli ? n.total_beli : n.total
  const potong = pakaiHargaBeli ? n.potong_saldo_beli : n.potong_saldo
  const dp = pakaiHargaBeli ? n.dp_beli : n.dp
  const belum = (pakaiHargaBeli ? n.belum_lunas_beli : n.belum_lunas) ?? false
  const sisaSaatNota = tagihan - potong - bayarTunai(tagihan, potong, dp, belum)
  const pelunasan = (n.pelunasan ?? []).filter((p) => p.pihak === (untukPenjual ? 'penjual' : 'pembeli'))
  const dilunasi = pelunasan.reduce((s, p) => s + p.jumlah, 0)
  const batal = n.status === 'batal'
  let lunas: string | null = null
  if (!batal && sisaSaatNota - dilunasi <= 0)
    lunas = sisaSaatNota > 0 && pelunasan.length > 0 ? pelunasan.map((p) => p.tanggal).sort().at(-1)! : hariIniJakarta(new Date(n.tanggal))

  const baris = [...n.nota_item]
    .sort((a, b) => a.urut - b.urut)
    .map((i) => ({
      nama: i.barang?.nama ?? 'Logam',
      kotor: i.kotor_kg,
      potongan: i.potongan_kg,
      bersih: i.bersih_kg ?? 0,
      harga: pakaiHargaBeli ? (i.harga_beli ?? 0) : i.harga,
      jumlah: pakaiHargaBeli ? i.jumlah_beli : i.jumlah,
    }))

  return {
    judul: untukPenjual ? 'NOTA BELI' : 'NOTA JUAL',
    nomor: n.nomor,
    waktu: n.tanggal,
    pihak: {
      label: untukPenjual ? 'Penjual' : 'Pembeli',
      nama,
      detail: [pihak?.alamat, pihak?.no_hp].filter(Boolean).join(' · ') || null,
    },
    pembayaran: n.pembayaran === 'transfer' ? 'transfer' : 'tunai',
    dicatatOleh,
    baris,
    totalBerat: n.total_berat,
    total: tagihan,
    // Potongan saldo tampil sebagai DP (keputusan owner 2026-12-09)
    dp: dpCetak(tagihan, potong, dp),
    belumLunas: sisaSaatNota > 0,
    batal,
    lunas,
    namaFile: `${n.nomor}_${namaUntukFile(nama ?? 'customer')}.pdf`,
    teksBagikan: `Nota ${n.nomor} dari Reyoxa Logam`,
    noHp: pihak?.no_hp ?? null,
  }
}
