/**
 * PDF Buku besar & neraca A4 (SPEC 9): kop yang sama dengan nota, judul
 * "BUKU BESAR & NERACA" + bulan, lalu isi kartu dalam bentuk tabel:
 * Kas bulan ini, Neraca, rumus laba, ringkasan stok, dan buku stok per logam.
 * Dimuat dinamis (seperti notaPdf).
 */
import { autoTable, type CellInput, type RowInput } from 'jspdf-autotable'
import {
  barisKas,
  barisNeraca,
  nadaAngka,
  rumusNilaiStok,
  teksHpp,
  teksRumusLaba,
  type BarisAngka,
  type BukuLogam,
  type RingkasanBulan,
} from '../buku'
import { angka, angkaKg } from '../format'
import { hppRata } from '../hitung'
import { tanggalHariBulan, tanggalJamNota, tanggalPanjangDari } from '../tanggal'
import {
  ABU,
  EMAS_TUA,
  GARIS_TABEL,
  HIJAU,
  HITAM,
  ISI,
  KANAN,
  LATAR,
  M,
  MERAH,
  PUTIH,
  TEKS,
  TINGGI,
  Y_GARIS_KOP,
  gambarFooter,
  gambarKop,
  keFile,
  mulaiPdf,
  yAkhirTabel,
  type DataUsaha,
  type RGB,
} from './dasarPdf'

export { siapkanPdf } from './dasarPdf'

export interface DokumenBuku {
  /** "November 2026" */
  namaBulan: string
  /** "YYYY-MM-DD" */
  tanggalNeraca: string
  ringkasan: RingkasanBulan
  buku: BukuLogam[]
  namaFile: string
}

const BATAS_BAWAH = M + 6 // ruang footer

function rgbDariHex(hex: string): RGB {
  const h = /^#?([0-9a-f]{6})$/i.exec(hex.trim())?.[1]
  if (!h) return ABU
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}

export async function buatPdfBuku(dok: DokumenBuku, usaha: DataUsaha): Promise<File> {
  const k = await mulaiPdf(usaha)
  const { doc, huruf, biasa, tebal, gayaTebal } = k
  const sel = (teks: string, opsi: { tebal?: boolean; warna?: RGB; kanan?: boolean; latar?: RGB } = {}): CellInput => ({
    content: teks,
    styles: {
      ...(opsi.tebal ? { font: tebal, fontStyle: gayaTebal } : {}),
      ...(opsi.warna ? { textColor: opsi.warna } : {}),
      ...(opsi.kanan ? { halign: 'right' as const } : {}),
      ...(opsi.latar ? { fillColor: opsi.latar } : {}),
    },
  })
  const gayaTabel = {
    theme: 'plain' as const,
    styles: {
      font: biasa,
      fontSize: 9.5,
      textColor: TEKS,
      cellPadding: { top: 2.2, bottom: 2.2, left: 2.4, right: 2.4 },
      lineColor: GARIS_TABEL,
      valign: 'middle' as const,
    },
    headStyles: { fillColor: HITAM, textColor: PUTIH, font: biasa, fontStyle: 'bold' as const, fontSize: 9.5, lineWidth: 0 },
    bodyStyles: { lineWidth: { bottom: 0.3 } },
    margin: { left: M, right: M, top: M, bottom: BATAS_BAWAH },
  }

  // ---------- Kop ----------
  gambarKop(k, usaha)
  huruf(16, 'xb', EMAS_TUA)
  doc.text('BUKU BESAR & NERACA', KANAN, M + 9, { align: 'right' })
  huruf(11, 'bold')
  doc.text(dok.namaBulan.toUpperCase(), KANAN, M + 16, { align: 'right' })
  huruf(9, 'normal', ABU)
  doc.text(`Dicetak ${tanggalJamNota(new Date())}`, KANAN, M + 21.5, { align: 'right' })

  // ---------- Kas & neraca berdampingan ----------
  const r = dok.ringkasan
  const lebarKolom = (ISI - 6) / 2
  const yMulai = Y_GARIS_KOP + 8
  const barisTabel = (daftar: BarisAngka[]): RowInput[] =>
    daftar.map((b) => {
      const nada = nadaAngka(b)
      const warna = nada === 'hijau' ? HIJAU : nada === 'merah' ? MERAH : undefined
      return [sel(b.label, { tebal: b.jumlah, latar: b.jumlah ? LATAR : undefined }), sel(angka(b.nilai), { tebal: true, warna, kanan: true, latar: b.jumlah ? LATAR : undefined })]
    })

  autoTable(doc, {
    ...gayaTabel,
    startY: yMulai,
    margin: { ...gayaTabel.margin, right: M + lebarKolom + 6 },
    head: [[`Kas ${dok.namaBulan}`, sel('Rp', { kanan: true })]],
    body: barisTabel(barisKas(r)),
  })
  const yKas = yAkhirTabel(k)

  const n = barisNeraca(r)
  const judulBagian = (t: string): RowInput => [{ content: t, colSpan: 2, styles: { fontSize: 8, textColor: ABU, font: biasa, fontStyle: 'bold', lineWidth: 0 } }]
  autoTable(doc, {
    ...gayaTabel,
    startY: yMulai,
    margin: { ...gayaTabel.margin, left: M + lebarKolom + 6 },
    head: [[`Neraca per ${tanggalPanjangDari(dok.tanggalNeraca)}`, sel('Rp', { kanan: true })]],
    body: [judulBagian('HARTA'), ...barisTabel(n.harta), judulBagian('MODAL & LABA'), ...barisTabel(n.modal)],
  })
  let y = Math.max(yKas, yAkhirTabel(k)) + 6

  // Status neraca + rumus laba
  huruf(10, 'xb', r.seimbang ? HIJAU : MERAH)
  doc.text(r.seimbang ? 'Neraca seimbang' : 'Neraca TIDAK seimbang', M, y)
  y += 5
  huruf(9, 'normal', ABU)
  const rumus = doc.splitTextToSize(teksRumusLaba(r), ISI) as string[]
  doc.text(rumus, M, y)
  y += rumus.length * 4 + 7

  // ---------- Ringkasan stok akhir bulan ----------
  const judul = (t: string) => {
    if (y > TINGGI - BATAS_BAWAH - 30) {
      doc.addPage()
      y = M
    }
    huruf(12, 'xb')
    doc.text(t, M, y)
    y += 3
  }
  judul(`Stok akhir ${dok.namaBulan}`)
  const totalNilai = dok.buku.reduce((s, b) => s + b.akhir.nilai, 0)
  autoTable(doc, {
    ...gayaTabel,
    startY: y,
    head: [['Logam', sel('Sisa (kg)', { kanan: true }), sel('HPP (Rp/kg)', { kanan: true }), sel('Nilai stok (Rp)', { kanan: true })]],
    body: [
      ...dok.buku.map((b) => {
        const h = hppRata(b.akhir)
        return [sel(b.nama, { tebal: true }), sel(angkaKg(b.akhir.kg), { kanan: true }), sel(h == null ? '—' : teksHpp(h), { kanan: true }), sel(angka(b.akhir.nilai), { kanan: true })]
      }),
      [sel('Total nilai stok', { tebal: true, latar: LATAR }), sel('', { latar: LATAR }), sel('', { latar: LATAR }), sel(angka(totalNilai), { tebal: true, kanan: true, latar: LATAR })],
    ],
  })
  y = yAkhirTabel(k) + 9

  // ---------- Buku stok per logam ----------
  const judulBuku = () => {
    huruf(12, 'xb')
    doc.text(`Buku stok ${dok.namaBulan}`, M, y)
    huruf(8.5, 'normal', ABU)
    doc.text('Transaksi langsung tidak masuk buku stok karena barang tidak lewat gudang.', M, y + 4.5)
    y += 12
  }
  // Logam yang kosong dan tidak bergerak bulan ini cukup tampil di tabel stok akhir.
  const adaIsi = dok.buku.filter((b) => b.baris.some((x) => x.masuk || x.keluar) || b.akhir.kg !== 0 || b.awal.kg !== 0)
  if (adaIsi.length === 0) {
    judul(`Buku stok ${dok.namaBulan}`)
    huruf(9.5, 'normal', ABU)
    doc.text('Belum ada barang masuk atau keluar gudang bulan ini.', M, y + 2)
  }
  for (const [i, b] of adaIsi.entries()) {
    // Judul + tabel satu logam dipindah utuh ke halaman berikutnya bila tidak muat (± 8 mm per baris).
    // Judul bagian "Buku stok …" ikut bersama logam pertama supaya tidak tertinggal sendirian.
    const perkiraan = (i === 0 ? 12 : 0) + 3 + 9 + b.baris.length * 8 + 8
    const ruangHalaman = TINGGI - BATAS_BAWAH - M
    if (y + perkiraan > TINGGI - BATAS_BAWAH && (perkiraan < ruangHalaman || y > TINGGI - BATAS_BAWAH - 40)) {
      doc.addPage()
      y = M + 2
    }
    if (i === 0) judulBuku()
    doc.setFillColor(...rgbDariHex(b.warna))
    doc.circle(M + 1.6, y - 1.2, 1.6, 'F')
    huruf(11, 'xb')
    doc.text(b.nama, M + 5, y)
    y += 2.5
    autoTable(doc, {
      ...gayaTabel,
      startY: y,
      head: [['Tanggal', 'Keterangan', sel('Masuk (kg)', { kanan: true }), sel('Keluar (kg)', { kanan: true }), sel('Sisa (kg)', { kanan: true })]],
      body: b.baris.map((x) => [
        tanggalHariBulan(x.tanggal),
        x.keterangan,
        sel(x.masuk ? `+${angkaKg(x.masuk)}` : '—', { kanan: true, warna: x.masuk ? HIJAU : ABU }),
        sel(x.keluar ? `−${angkaKg(x.keluar)}` : '—', { kanan: true, warna: x.keluar ? MERAH : ABU }),
        sel(angkaKg(x.sisa), { kanan: true, tebal: true }),
      ]),
      columnStyles: {
        0: { cellWidth: ISI * 0.13 },
        1: { cellWidth: ISI * 0.42 },
        2: { cellWidth: ISI * 0.15 },
        3: { cellWidth: ISI * 0.15 },
        4: { cellWidth: ISI * 0.15 },
      },
    })
    y = yAkhirTabel(k) + 5
    huruf(9.5, 'normal', TEKS)
    const nilaiTeks =
      hppRata(b.akhir) == null
        ? `Nilai stok ${b.nama}: stok kosong`
        : `Nilai stok ${b.nama}: ${rumusNilaiStok(b.akhir)} = Rp ${angka(b.akhir.nilai)}`
    doc.text(nilaiTeks, M, y)
    y += 9
  }

  gambarFooter(k, (i, jml) => `Buku besar & neraca · ${dok.namaBulan}${jml > 1 ? ` · hal. ${i}/${jml}` : ''}`)
  return keFile(k, `Buku besar & neraca ${dok.namaBulan}`, dok.namaFile)
}
