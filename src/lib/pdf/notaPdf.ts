/**
 * PDF nota A4 (SPEC 9, papan NotaPDF), dibuat di browser dengan jsPDF + jspdf-autotable.
 * Modul ini dimuat hanya saat dibutuhkan (import dinamis) supaya aplikasi tetap ringan.
 * Font Plus Jakarta Sans di-embed; bila gagal, memakai Helvetica.
 */
import { GState, jsPDF } from 'jspdf'
import { autoTable } from 'jspdf-autotable'
import fontBold from '../../assets/fonts/PlusJakartaSans-Bold.ttf?url'
import fontExtraBold from '../../assets/fonts/PlusJakartaSans-ExtraBold.ttf?url'
import fontItalic from '../../assets/fonts/PlusJakartaSans-Italic.ttf?url'
import fontRegular from '../../assets/fonts/PlusJakartaSans-Regular.ttf?url'
import type { DokumenNota } from '../dokumenNota'
import { angka, angkaKg, rupiah } from '../format'
import { tanggalJamNota } from '../tanggal'
import { tanpaContoh } from '../teks'
import { terbilang } from '../terbilang'

export interface DataUsaha {
  nama: string
  alamat: string
  wa: string
  logoUrl: string | null
  catatan: string
}

type RGB = [number, number, number]
// Warna dari SPEC 9 / token 8.2
const HITAM: RGB = [11, 11, 11]
const TEKS: RGB = [26, 29, 33]
const ABU: RGB = [94, 102, 112]
const EMAS_TUA: RGB = [140, 106, 28]
const EMAS: RGB = [184, 137, 43]
const LATAR: RGB = [245, 244, 241]
const GARIS_TABEL: RGB = [201, 196, 186]
const GARIS: RGB = [227, 224, 218]
const MERAH: RGB = [161, 27, 27]

const M = 16 // margin (mm)
const LEBAR = 210
const TINGGI = 297
const ISI = LEBAR - 2 * M

// ---------------------------------------------------------------- aset

async function keBase64(url: string): Promise<string> {
  const buf = new Uint8Array(await (await fetch(url)).arrayBuffer())
  let s = ''
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000))
  return btoa(s)
}

const FONT = [
  ['PJS-Regular.ttf', fontRegular, 'PJS', 'normal'],
  ['PJS-Bold.ttf', fontBold, 'PJS', 'bold'],
  ['PJS-Italic.ttf', fontItalic, 'PJS', 'italic'],
  ['PJS-ExtraBold.ttf', fontExtraBold, 'PJSXB', 'normal'],
] as const

// Font diunduh sekali, lalu dipakai ulang untuk PDF berikutnya.
let fontSiap: Promise<string[] | null> | null = null
function muatFont(): Promise<string[] | null> {
  fontSiap ??= Promise.all(FONT.map(([, url]) => keBase64(url))).catch(() => null)
  return fontSiap
}

async function muatLogo(url: string): Promise<string | null> {
  try {
    const blob = await (await fetch(url)).blob()
    return await new Promise((ok, gagal) => {
      const r = new FileReader()
      r.onload = () => ok(String(r.result))
      r.onerror = gagal
      r.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

/** Panggil lebih awal (mis. saat halaman nota dibuka) supaya PDF cepat jadi saat tombol diketuk. */
export function siapkanPdf() {
  void muatFont()
}

// ---------------------------------------------------------------- PDF

export async function buatPdfNota(dok: DokumenNota, usaha: DataUsaha): Promise<File> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' })
  const [isiFont, logo] = await Promise.all([muatFont(), muatLogo(usaha.logoUrl ?? '/logo-reyoxa.png')])

  let biasa = 'helvetica'
  let tebal = 'helvetica'
  let gayaTebal: 'bold' | 'normal' = 'bold'
  if (isiFont) {
    try {
      FONT.forEach(([nama, , keluarga, gaya], i) => {
        doc.addFileToVFS(nama, isiFont[i])
        doc.addFont(nama, keluarga, gaya)
      })
      biasa = 'PJS'
      tebal = 'PJSXB'
      gayaTebal = 'normal'
    } catch {
      /* Helvetica */
    }
  }
  const huruf = (ukuran: number, gaya: 'normal' | 'bold' | 'italic' | 'xb' = 'normal', warna: RGB = TEKS) => {
    if (gaya === 'xb') doc.setFont(tebal, gayaTebal)
    else doc.setFont(biasa, gaya)
    doc.setFontSize(ukuran)
    doc.setTextColor(...warna)
  }

  // ---------- Kop ----------
  if (logo) {
    try {
      doc.addImage(logo, 'PNG', M, M, 26, 26, undefined, 'FAST')
    } catch {
      /* logo rusak/tidak terbaca: nota tetap dibuat tanpa logo */
    }
  }
  const xNama = M + 26 + 4.5
  const alamat = tanpaContoh(usaha.alamat).trim()
  const wa = tanpaContoh(usaha.wa).trim()
  huruf(18, 'xb')
  doc.text(usaha.nama, xNama, M + 9.5)
  huruf(9.5, 'normal', ABU)
  let y = M + 15
  for (const baris of doc.splitTextToSize(alamat, 80) as string[]) {
    if (!alamat) break
    doc.text(baris, xNama, y)
    y += 4.4
  }
  if (wa) doc.text(`WA ${wa}`, xNama, y)

  const kanan = LEBAR - M
  huruf(22, 'xb', EMAS_TUA)
  doc.text(dok.judul, kanan, M + 9.5, { align: 'right' })
  // "No. " lalu nomor tebal, rata kanan (digambar berurutan agar teks PDF terbaca "No. NB-0012")
  huruf(10, 'bold')
  const lebarNomor = doc.getTextWidth(dok.nomor)
  huruf(10)
  doc.text('No. ', kanan - lebarNomor - doc.getTextWidth('No. '), M + 16)
  huruf(10, 'bold')
  doc.text(dok.nomor, kanan, M + 16, { align: 'right' })
  huruf(10)
  doc.text(tanggalJamNota(dok.waktu), kanan, M + 21.5, { align: 'right' })

  doc.setFillColor(...EMAS)
  doc.rect(M, M + 33, ISI, 1, 'F') // garis emas 1 mm

  // ---------- Kotak penjual/pembeli & pembayaran ----------
  const yKotak = M + 41
  const lebarKotak = (ISI - 5) / 2
  const kotak = (x: number, label: string, isi: string, ket: string | null) => {
    doc.setFillColor(...LATAR)
    doc.roundedRect(x, yKotak, lebarKotak, 25, 2, 2, 'F')
    huruf(8, 'bold', ABU)
    doc.text(label.toUpperCase(), x + 5, yKotak + 7)
    huruf(12, 'xb')
    doc.text(doc.splitTextToSize(isi, lebarKotak - 10)[0] as string, x + 5, yKotak + 13.5)
    if (ket) {
      huruf(9.5, 'normal', ABU)
      doc.text(doc.splitTextToSize(ket, lebarKotak - 10)[0] as string, x + 5, yKotak + 19.5)
    }
  }
  kotak(M, dok.pihak.label, dok.pihak.nama ?? '—', dok.pihak.detail)
  kotak(M + lebarKotak + 5, 'Pembayaran', dok.pembayaran === 'transfer' ? 'Transfer' : 'Tunai', `Dicatat oleh: ${dok.dicatatOleh}`)

  // ---------- Tabel ----------
  const kosong = Math.max(0, 4 - dok.baris.length)
  autoTable(doc, {
    startY: yKotak + 33,
    margin: { left: M, right: M },
    theme: 'plain',
    head: [['No', 'Jenis logam', 'Timbang\n(kg)', 'Potongan\n(kg)', 'Bersih\n(kg)', 'Harga/kg\n(Rp)', 'Jumlah\n(Rp)']],
    body: [
      ...dok.baris.map((b, i) => [
        String(i + 1),
        b.nama,
        angkaKg(b.kotor),
        angkaKg(b.potongan),
        angkaKg(b.bersih),
        angka(b.harga),
        angka(b.jumlah),
      ]),
      ...Array.from({ length: kosong }, () => ['', '', '', '', '', '', '']),
    ],
    styles: {
      font: biasa,
      fontSize: 10,
      textColor: TEKS,
      cellPadding: { top: 2.6, bottom: 2.6, left: 2.4, right: 2.4 },
      lineColor: GARIS_TABEL,
      minCellHeight: 8.5,
      valign: 'middle',
    },
    headStyles: { fillColor: HITAM, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9.5, lineWidth: 0 },
    bodyStyles: { lineWidth: { bottom: 0.3 } },
    columnStyles: {
      0: { cellWidth: ISI * 0.06 },
      1: { cellWidth: ISI * 0.19, fontStyle: 'bold' },
      2: { cellWidth: ISI * 0.13, halign: 'right' },
      3: { cellWidth: ISI * 0.14, halign: 'right' },
      4: { cellWidth: ISI * 0.12, halign: 'right' },
      5: { cellWidth: ISI * 0.17, halign: 'right' },
      6: { cellWidth: ISI * 0.19, halign: 'right' },
    },
    didParseCell: (d) => {
      if (d.section === 'head' && d.column.index >= 2) d.cell.styles.halign = 'right'
      if (d.section === 'body' && d.column.index === 6) {
        d.cell.styles.font = tebal
        d.cell.styles.fontStyle = gayaTebal
      }
    },
  })
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10

  // Ruang untuk terbilang, total, tanda tangan (± 75 mm); bila kurang, pindah halaman.
  if (y > TINGGI - M - 78) {
    doc.addPage()
    y = M
  }

  // ---------- Terbilang & total ----------
  const lebarKiri = ISI * 0.53
  huruf(8, 'bold', ABU)
  doc.text('TERBILANG', M, y)
  huruf(11, 'italic')
  const kataTerbilang = doc.splitTextToSize(terbilang(dok.total), lebarKiri) as string[]
  doc.text(kataTerbilang, M, y + 6)
  let yKiri = y + 6 + kataTerbilang.length * 4.8
  if (usaha.catatan) {
    huruf(8.5, 'normal', ABU)
    const catatan = doc.splitTextToSize(usaha.catatan, lebarKiri) as string[]
    doc.text(catatan, M, yKiri + 2)
    yKiri += 2 + catatan.length * 3.8
  }

  const xTotal = M + ISI * 0.58
  huruf(10)
  doc.text('Total berat bersih', xTotal, y)
  huruf(10, 'xb')
  doc.text(`${angkaKg(dok.totalBerat)} kg`, kanan, y, { align: 'right' })
  doc.setFillColor(...HITAM)
  doc.rect(xTotal, y + 3, kanan - xTotal, 0.8, 'F')
  huruf(14, 'xb')
  doc.text('TOTAL', xTotal, y + 11)
  huruf(16, 'xb')
  doc.text(rupiah(dok.total), kanan, y + 11, { align: 'right' })

  // ---------- Tanda tangan ----------
  const yTtd = Math.max(yKiri, y + 16) + 22
  const lebarTtd = (ISI - 22) / 2
  ;[
    { judul: `${dok.pihak.label},`, nama: dok.pihak.nama ?? '', x: M },
    { judul: 'Hormat kami,', nama: usaha.nama, x: M + lebarTtd + 22 },
  ].forEach((t) => {
    const tengah = t.x + lebarTtd / 2
    huruf(10, 'bold')
    doc.text(t.judul, tengah, yTtd, { align: 'center' })
    doc.setDrawColor(...TEKS)
    doc.setLineWidth(0.3)
    doc.line(t.x, yTtd + 24, t.x + lebarTtd, yTtd + 24)
    huruf(10)
    doc.text(t.nama, tengah, yTtd + 29, { align: 'center' })
  })

  // ---------- Footer (tiap halaman) & cap batal ----------
  const halaman = doc.getNumberOfPages()
  for (let i = 1; i <= halaman; i++) {
    doc.setPage(i)
    doc.setDrawColor(...GARIS)
    doc.setLineWidth(0.3)
    doc.line(M, TINGGI - M + 2, kanan, TINGGI - M + 2)
    huruf(8, 'normal', ABU)
    doc.text('Dicetak dari aplikasi Reyoxa Logam', M, TINGGI - M + 6.5)
    doc.text(halaman > 1 ? `${dok.nomor} · hal. ${i}/${halaman}` : dok.nomor, kanan, TINGGI - M + 6.5, { align: 'right' })
    if (dok.batal) {
      // Cap miring 30°, berpusat di tengah halaman (titik awal dihitung manual)
      doc.setGState(new GState({ opacity: 0.22 }))
      huruf(64, 'xb', MERAH)
      const w = doc.getTextWidth('DIBATALKAN')
      const sudut = (30 * Math.PI) / 180
      doc.text('DIBATALKAN', LEBAR / 2 - (w / 2) * Math.cos(sudut), TINGGI / 2 + (w / 2) * Math.sin(sudut), { angle: 30 })
      doc.setGState(new GState({ opacity: 1 }))
    }
  }

  doc.setProperties({ title: `${dok.judul} ${dok.nomor}`, creator: 'Reyoxa Logam' })
  return new File([doc.output('blob')], dok.namaFile, { type: 'application/pdf' })
}
