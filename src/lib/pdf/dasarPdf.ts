/**
 * Bagian bersama semua PDF A4 (SPEC 9): ukuran, warna, font Plus Jakarta Sans (embed;
 * Helvetica bila gagal), kop berlogo dengan garis emas, dan footer.
 * Dipakai notaPdf (nota) dan bukuPdf (buku besar & neraca); keduanya dimuat dinamis.
 */
import { jsPDF } from 'jspdf'
import type { CellInput } from 'jspdf-autotable'
import fontBold from '../../assets/fonts/PlusJakartaSans-Bold.ttf?url'
import fontExtraBold from '../../assets/fonts/PlusJakartaSans-ExtraBold.ttf?url'
import fontItalic from '../../assets/fonts/PlusJakartaSans-Italic.ttf?url'
import fontRegular from '../../assets/fonts/PlusJakartaSans-Regular.ttf?url'
import { tanggalJamNota } from '../tanggal'
import { tanpaContoh } from '../teks'

export interface DataUsaha {
  nama: string
  alamat: string
  wa: string
  logoUrl: string | null
  catatan: string
}

export type RGB = [number, number, number]
// Warna dari SPEC 9 / token 8.2
export const HITAM: RGB = [11, 11, 11]
export const TEKS: RGB = [26, 29, 33]
export const ABU: RGB = [94, 102, 112]
export const EMAS_TUA: RGB = [140, 106, 28]
export const EMAS: RGB = [184, 137, 43]
export const LATAR: RGB = [245, 244, 241]
export const GARIS_TABEL: RGB = [201, 196, 186]
export const GARIS: RGB = [227, 224, 218]
export const MERAH: RGB = [161, 27, 27]
export const HIJAU: RGB = [29, 107, 58]
export const PUTIH: RGB = [255, 255, 255]

export const M = 16 // margin (mm)
export const LEBAR = 210
export const TINGGI = 297
export const ISI = LEBAR - 2 * M
export const KANAN = LEBAR - M
/** Posisi garis emas di bawah kop; isi dokumen mulai di bawahnya */
export const Y_GARIS_KOP = M + 33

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

/** Panggil lebih awal (mis. saat halaman dibuka) supaya PDF cepat jadi saat tombol diketuk. */
export function siapkanPdf() {
  void muatFont()
}

// ---------------------------------------------------------------- dokumen

export type Gaya = 'normal' | 'bold' | 'italic' | 'xb'

export interface Kanvas {
  doc: jsPDF
  /** Atur huruf: ukuran (pt), gaya ('xb' = ExtraBold), warna */
  huruf: (ukuran: number, gaya?: Gaya, warna?: RGB) => void
  /** Keluarga huruf biasa & tebal untuk autotable */
  biasa: string
  tebal: string
  gayaTebal: 'bold' | 'normal'
  logo: string | null
}

/** Dokumen A4 tegak baru dengan font & logo usaha sudah dimuat. */
export async function mulaiPdf(usaha: DataUsaha): Promise<Kanvas> {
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
  const huruf = (ukuran: number, gaya: Gaya = 'normal', warna: RGB = TEKS) => {
    if (gaya === 'xb') doc.setFont(tebal, gayaTebal)
    else doc.setFont(biasa, gaya)
    doc.setFontSize(ukuran)
    doc.setTextColor(...warna)
  }
  return { doc, huruf, biasa, tebal, gayaTebal, logo }
}

/**
 * Kop kiri (logo 26 mm, nama usaha 18 pt, alamat & WA 9,5 pt abu) dan garis emas 1 mm.
 * Bagian kanan kop (judul, nomor, tanggal) digambar oleh pemanggil.
 */
export function gambarKop(k: Kanvas, usaha: DataUsaha) {
  const { doc, huruf } = k
  if (k.logo) {
    try {
      doc.addImage(k.logo, 'PNG', M, M, 26, 26, undefined, 'FAST')
    } catch {
      /* logo rusak/tidak terbaca: dokumen tetap dibuat tanpa logo */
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

  doc.setFillColor(...EMAS)
  doc.rect(M, Y_GARIS_KOP, ISI, 1, 'F') // garis emas 1 mm
}

/** Footer kecil di setiap halaman: "Dicetak dari aplikasi Reyoxa Logam" + teks kanan. */
export function gambarFooter(k: Kanvas, teksKanan: (halaman: number, jumlah: number) => string) {
  const { doc, huruf } = k
  const jumlah = doc.getNumberOfPages()
  for (let i = 1; i <= jumlah; i++) {
    doc.setPage(i)
    doc.setDrawColor(...GARIS)
    doc.setLineWidth(0.3)
    doc.line(M, TINGGI - M + 2, KANAN, TINGGI - M + 2)
    huruf(8, 'normal', ABU)
    doc.text('Dicetak dari aplikasi Reyoxa Logam', M, TINGGI - M + 6.5)
    doc.text(teksKanan(i, jumlah), KANAN, TINGGI - M + 6.5, { align: 'right' })
  }
}

/** Posisi Y setelah tabel autotable terakhir. */
export function yAkhirTabel(k: Kanvas): number {
  return (k.doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY
}

export function keFile(k: Kanvas, judul: string, namaFile: string): File {
  k.doc.setProperties({ title: judul, creator: 'Reyoxa Logam' })
  return new File([k.doc.output('blob')], namaFile, { type: 'application/pdf' })
}

/** Ruang bawah yang dibiarkan kosong untuk footer */
export const BATAS_BAWAH = M + 6

/** Kop kanan untuk laporan (SPEC 9): judul 16 pt emas tua, periode, dan waktu cetak. */
export function judulKanan(k: Kanvas, judul: string, periode: string) {
  const { doc, huruf } = k
  huruf(16, 'xb', EMAS_TUA)
  doc.text(judul, KANAN, M + 9, { align: 'right' })
  huruf(11, 'bold')
  doc.text(periode.toUpperCase(), KANAN, M + 16, { align: 'right' })
  huruf(9, 'normal', ABU)
  doc.text(`Dicetak ${tanggalJamNota(new Date())}`, KANAN, M + 21.5, { align: 'right' })
}

export interface OpsiSel {
  tebal?: boolean
  warna?: RGB
  kanan?: boolean
  latar?: RGB
}

/**
 * Gaya tabel laporan (kepala hitam teks putih, garis baris #C9C4BA, SPEC 9) dan pembuat sel.
 * Dipakai bersama autotable: `autoTable(doc, { ...gaya, head, body })`.
 */
export function alatTabel(k: Kanvas) {
  const sel = (teks: string, opsi: OpsiSel = {}): CellInput => ({
    content: teks,
    styles: {
      ...(opsi.tebal ? { font: k.tebal, fontStyle: k.gayaTebal } : {}),
      ...(opsi.warna ? { textColor: opsi.warna } : {}),
      ...(opsi.kanan ? { halign: 'right' as const } : {}),
      ...(opsi.latar ? { fillColor: opsi.latar } : {}),
    },
  })
  const gaya = {
    theme: 'plain' as const,
    styles: {
      font: k.biasa,
      fontSize: 9.5,
      textColor: TEKS,
      cellPadding: { top: 2.2, bottom: 2.2, left: 2.4, right: 2.4 },
      lineColor: GARIS_TABEL,
      valign: 'middle' as const,
    },
    headStyles: { fillColor: HITAM, textColor: PUTIH, font: k.biasa, fontStyle: 'bold' as const, fontSize: 9.5, lineWidth: 0 },
    bodyStyles: { lineWidth: { bottom: 0.3 } },
    margin: { left: M, right: M, top: M, bottom: BATAS_BAWAH },
  }
  return { sel, gaya }
}
