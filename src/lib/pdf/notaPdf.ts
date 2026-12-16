/**
 * PDF nota A4 (SPEC 9, papan NotaPDF), dibuat di browser dengan jsPDF + jspdf-autotable.
 * Modul ini dimuat hanya saat dibutuhkan (import dinamis) supaya aplikasi tetap ringan.
 * Kop, font, dan footer dari dasarPdf.
 */
import { GState } from 'jspdf'
import { autoTable } from 'jspdf-autotable'
import { CAP, ISI_CAP as I, TURUN_CAP } from '../capLunas'
import type { DokumenNota } from '../dokumenNota'
import { angka, angkaKg, rupiah } from '../format'
import { tanggalCap, tanggalJamNota } from '../tanggal'
import { terbilang } from '../terbilang'
import {
  ABU,
  EMAS_TUA,
  GARIS_TABEL,
  HIJAU,
  HITAM,
  ISI,
  KANAN,
  LATAR,
  LEBAR,
  M,
  MERAH,
  TEKS,
  TINGGI,
  gambarFooter,
  gambarKop,
  keFile,
  mulaiPdf,
  yAkhirTabel,
  type DataUsaha,
  type Gaya,
  type Kanvas,
} from './dasarPdf'

export type { DataUsaha } from './dasarPdf'
export { siapkanPdf } from './dasarPdf'

export async function buatPdfNota(dok: DokumenNota, usaha: DataUsaha): Promise<File> {
  const k = await mulaiPdf(usaha)
  const { doc, huruf, biasa, tebal, gayaTebal } = k

  // ---------- Kop ----------
  gambarKop(k, usaha)
  huruf(22, 'xb', EMAS_TUA)
  doc.text(dok.judul, KANAN, M + 9.5, { align: 'right' })
  // "No. " lalu nomor tebal, rata kanan (digambar berurutan agar teks PDF terbaca "No. NB-0012")
  huruf(10, 'bold')
  const lebarNomor = doc.getTextWidth(dok.nomor)
  huruf(10)
  doc.text('No. ', KANAN - lebarNomor - doc.getTextWidth('No. '), M + 16)
  huruf(10, 'bold')
  doc.text(dok.nomor, KANAN, M + 16, { align: 'right' })
  huruf(10)
  doc.text(tanggalJamNota(dok.waktu), KANAN, M + 21.5, { align: 'right' })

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
  let y = yAkhirTabel(k) + 10

  // Ruang untuk terbilang, total (+ DP & sisa), tanda tangan (± 75–90 mm); bila kurang, pindah halaman.
  if (y > TINGGI - M - 78 - (dok.dp > 0 || dok.belumLunas ? 15 : 0)) {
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
  doc.text(`${angkaKg(dok.totalBerat)} kg`, KANAN, y, { align: 'right' })
  doc.setFillColor(...HITAM)
  doc.rect(xTotal, y + 3, KANAN - xTotal, 0.8, 'F')
  huruf(14, 'xb')
  doc.text('TOTAL', xTotal, y + 11)
  huruf(16, 'xb')
  doc.text(rupiah(dok.total), KANAN, y + 11, { align: 'right' })
  let yKanan = y + 16
  if (dok.dp > 0 || dok.belumLunas) {
    // DP hanya keterangan di nota: total − DP = sisa (belum lunas tanpa DP: DP Rp 0, SISA = total)
    huruf(10)
    doc.text('DP (uang muka)', xTotal, y + 18)
    huruf(10, 'bold')
    doc.text(`−${rupiah(dok.dp)}`, KANAN, y + 18, { align: 'right' })
    doc.setDrawColor(...GARIS_TABEL)
    doc.setLineWidth(0.3)
    doc.line(xTotal, y + 20.5, KANAN, y + 20.5)
    huruf(11, 'xb')
    doc.text('SISA', xTotal, y + 26)
    huruf(13, 'xb')
    doc.text(rupiah(dok.total - dok.dp), KANAN, y + 26, { align: 'right' })
    yKanan = y + 31
  }

  // ---------- Tanda tangan ----------
  const yTtd = Math.max(yKiri, yKanan) + 22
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
  // Cap LUNAS di atas tanda tangan "Hormat kami" (sama dengan pratinjau KertasA4)
  if (dok.lunas && !dok.batal) gambarCapLunas(k, M + lebarTtd + 22 + lebarTtd / 2, yTtd + TURUN_CAP, dok.lunas)

  // ---------- Footer (tiap halaman) & cap batal ----------
  gambarFooter(k, (i, n) => (n > 1 ? `${dok.nomor} · hal. ${i}/${n}` : dok.nomor))
  if (dok.batal) {
    for (let i = 1; i <= doc.getNumberOfPages(); i++) {
      doc.setPage(i)
      // Cap miring 30°, berpusat di tengah halaman (titik awal dihitung manual)
      doc.setGState(new GState({ opacity: 0.22 }))
      huruf(64, 'xb', MERAH)
      const w = doc.getTextWidth('DIBATALKAN')
      const sudut = (30 * Math.PI) / 180
      doc.text('DIBATALKAN', LEBAR / 2 - (w / 2) * Math.cos(sudut), TINGGI / 2 + (w / 2) * Math.sin(sudut), { angle: 30 })
      doc.setGState(new GState({ opacity: 1 }))
    }
  }

  return keFile(k, `${dok.judul} ${dok.nomor}`, dok.namaFile)
}

/**
 * Cap LUNAS, bentuknya sama dengan CapLunas di layar: bingkai ganda membulat, "LUNAS",
 * tanggal di antara dua garis, hijau 90 %, miring CAP.miring derajat. (cx, cy) = pusat cap.
 * Koordinat di bawah mengikuti viewBox SVG CapLunas (0..lebar, 0..tinggi), lalu diputar.
 */
function gambarCapLunas(k: Kanvas, cx: number, cy: number, tanggal: string) {
  const { doc, huruf } = k
  const { lebar: w, tinggi: h, miring } = CAP
  const sudut = (miring * Math.PI) / 180
  const cos = Math.cos(sudut)
  const sin = Math.sin(sudut)
  // titik di viewBox cap → titik halaman (diputar berlawanan arah jarum jam di sekitar pusat)
  const p = (x: number, y: number): [number, number] => {
    const lx = x - w / 2
    const ly = y - h / 2
    return [cx + lx * cos + ly * sin, cy - lx * sin + ly * cos]
  }
  const bingkai = (x0: number, y0: number, x1: number, y1: number, r: number, tebal: number) => {
    const q = r * 0.5523 // titik kendali busur seperempat lingkaran
    doc.setLineWidth(tebal)
    doc.moveTo(...p(x0 + r, y0))
    doc.lineTo(...p(x1 - r, y0))
    doc.curveTo(...p(x1 - r + q, y0), ...p(x1, y0 + r - q), ...p(x1, y0 + r))
    doc.lineTo(...p(x1, y1 - r))
    doc.curveTo(...p(x1, y1 - r + q), ...p(x1 - r + q, y1), ...p(x1 - r, y1))
    doc.lineTo(...p(x0 + r, y1))
    doc.curveTo(...p(x0 + r - q, y1), ...p(x0, y1 - r + q), ...p(x0, y1 - r))
    doc.lineTo(...p(x0, y0 + r))
    doc.curveTo(...p(x0, y0 + r - q), ...p(x0 + r - q, y0), ...p(x0 + r, y0))
    doc.close()
    doc.stroke()
  }
  const tulis = (isi: string, ukuranMm: number, gaya: Gaya, jarak: number, yGaris: number) => {
    huruf(ukuranMm / 0.3528, gaya, HIJAU)
    const lebar = doc.getTextWidth(isi) + jarak * (isi.length - 1)
    doc.text(isi, ...p(w / 2 - lebar / 2, yGaris), { angle: miring, charSpace: jarak })
  }

  doc.setGState(new GState({ opacity: 0.9 }))
  doc.setDrawColor(...HIJAU)
  doc.setLineCap('round')
  for (const b of [I.luar, I.dalam]) bingkai(b.tepi, b.tepi, w - b.tepi, h - b.tepi, b.sudut, b.tebal)
  doc.setLineWidth(I.garis.tebal)
  doc.line(...p(I.garis.kiri[0], I.garis.y), ...p(I.garis.kiri[1], I.garis.y))
  doc.line(...p(I.garis.kanan[0], I.garis.y), ...p(I.garis.kanan[1], I.garis.y))
  tulis('LUNAS', I.lunas.ukuran, 'xb', I.lunas.jarak, I.lunas.y)
  tulis(tanggalCap(tanggal), I.tanggal.ukuran, 'bold', I.tanggal.jarak, I.tanggal.y)
  doc.setLineCap('butt')
  doc.setGState(new GState({ opacity: 1 }))
}
