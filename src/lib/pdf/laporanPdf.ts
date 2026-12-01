/**
 * PDF Laporan owner A4 (SPEC 9): kop yang sama dengan nota, judul "LAPORAN OWNER" + bulan,
 * lalu isi kartu dalam bentuk tabel, rumus laba, dan stok per logam. Dimuat dinamis.
 */
import { autoTable } from 'jspdf-autotable'
import { teksRumusLaba, type RingkasanBulan } from '../buku'
import { angka, angkaKg } from '../format'
import { barisLaporan } from '../laporan'
import { ABU, HIJAU, ISI, LATAR, M, MERAH, Y_GARIS_KOP, alatTabel, gambarFooter, gambarKop, judulKanan, keFile, mulaiPdf, yAkhirTabel, type DataUsaha } from './dasarPdf'

export { siapkanPdf } from './dasarPdf'

export interface DokumenLaporan {
  /** "November 2026" */
  namaBulan: string
  bulanBerjalan: boolean
  ringkasan: RingkasanBulan
  stok: { nama: string; kg: number; nilai: number }[]
  namaFile: string
}

export async function buatPdfLaporan(dok: DokumenLaporan, usaha: DataUsaha): Promise<File> {
  const k = await mulaiPdf(usaha)
  const { doc, huruf } = k
  const { sel, gaya } = alatTabel(k)

  gambarKop(k, usaha)
  judulKanan(k, 'LAPORAN OWNER', dok.namaBulan)

  // ---------- Kartu laporan sebagai tabel ----------
  autoTable(doc, {
    ...gaya,
    startY: Y_GARIS_KOP + 8,
    head: [[`Ringkasan ${dok.namaBulan}`, 'Keterangan', sel('Rp', { kanan: true })]],
    body: barisLaporan(dok.ringkasan, dok.bulanBerjalan).map((b) => {
      const warna = b.nada === 'hijau' ? HIJAU : b.nada === 'merah' ? MERAH : undefined
      const latar = b.label === 'Laba bulan ini' ? LATAR : undefined
      return [
        sel(b.label, { tebal: b.tebal, latar }),
        sel(b.rincian, { warna: ABU, latar }),
        sel(angka(b.nilai), { kanan: true, tebal: true, warna, latar }),
      ]
    }),
    columnStyles: { 0: { cellWidth: ISI * 0.32 }, 1: { cellWidth: ISI * 0.45 }, 2: { cellWidth: ISI * 0.23 } },
  })
  let y = yAkhirTabel(k) + 6
  huruf(9, 'normal', ABU)
  const rumus = doc.splitTextToSize(teksRumusLaba(dok.ringkasan), ISI) as string[]
  doc.text(rumus, M, y)
  y += rumus.length * 4 + 8

  // ---------- Stok per logam ----------
  huruf(12, 'xb')
  doc.text(dok.bulanBerjalan ? 'Stok per logam' : `Stok per logam akhir ${dok.namaBulan}`, M, y)
  const total = dok.stok.reduce((s, b) => s + b.nilai, 0)
  autoTable(doc, {
    ...gaya,
    startY: y + 3,
    head: [['Logam', sel('Stok (kg)', { kanan: true }), sel('Nilai (Rp)', { kanan: true })]],
    body: [
      ...dok.stok.map((b) => [sel(b.nama, { tebal: true }), sel(angkaKg(b.kg), { kanan: true }), sel(angka(b.nilai), { kanan: true })]),
      [sel('Total', { tebal: true, latar: LATAR }), sel('', { latar: LATAR }), sel(angka(total), { kanan: true, tebal: true, latar: LATAR })],
    ],
    columnStyles: { 0: { cellWidth: ISI * 0.46 }, 1: { cellWidth: ISI * 0.27 }, 2: { cellWidth: ISI * 0.27 } },
  })
  y = yAkhirTabel(k) + 6
  huruf(8.5, 'normal', ABU)
  doc.text('Rincian kas, neraca, dan buku stok per logam ada di PDF Buku besar & neraca.', M, y)

  gambarFooter(k, (i, n) => `Laporan owner · ${dok.namaBulan}${n > 1 ? ` · hal. ${i}/${n}` : ''}`)
  return keFile(k, `Laporan owner ${dok.namaBulan}`, dok.namaFile)
}
