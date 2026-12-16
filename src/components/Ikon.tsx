import type { IkonNama } from '../lib/menu'

type IkonLain =
  | 'kembali'
  | 'lanjut'
  | 'tambah'
  | 'naik'
  | 'turun'
  | 'toko'
  | 'gambar'
  | 'dompet'
  | 'logam'
  | 'kotak'
  | 'orang'
  | 'pengguna'
  | 'keluar'
  | 'kamera'
  | 'tutup'
  | 'tukar'
  | 'masuk'
  | 'keluarBarang'
  | 'kalender'
  | 'cari'
  | 'riwayat'

/** Path ikon garis 24×24. Beranda/Nota/Audit/Buku/Laporan disalin dari mockup; sisanya gaya garis yang sama. */
const PATH: Record<IkonNama | IkonLain, string[]> = {
  beranda: ['M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'],
  nota: ['M6 2h12v20l-3-2-3 2-3-2-3 2z', 'M9 7h6M9 11h6M9 15h4'],
  daftar: ['M9 6h11M9 12h11M9 18h11', 'M4 6h.01M4 12h.01M4 18h.01'],
  audit: ['M12 3v18M7 21h10M4 7h16M4 7l-2.5 6a2.5 2.5 0 0 0 5 0zM20 7l-2.5 6a2.5 2.5 0 0 0 5 0z'],
  buku: ['M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2zM22 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z'],
  laporan: ['M4 20V10M10 20V4M16 20v-7M22 20H2'],
  pengaturan: [
    'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z',
  ],
  kembali: ['M15 18l-6-6 6-6'],
  lanjut: ['M9 18l6-6-6-6'],
  tambah: ['M12 5v14M5 12h14'],
  naik: ['M18 15l-6-6-6 6'],
  turun: ['M6 9l6 6 6-6'],
  toko: ['M3 9l1.6-5h14.8L21 9', 'M3 9h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z', 'M5 13.5V21h14v-7.5', 'M10 21v-5h4v5'],
  gambar: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z', 'M21 15l-5-5L5 21'],
  dompet: ['M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z', 'M2 10h20', 'M16 15h2'],
  logam: ['M12 2 2 7l10 5 10-5-10-5z', 'M2 17l10 5 10-5', 'M2 12l10 5 10-5'],
  kotak: ['M21 8 12 3 3 8v8l9 5 9-5z', 'M3 8l9 5 9-5', 'M12 13v8'],
  orang: [
    'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2',
    'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
    'M23 21v-2a4 4 0 0 0-3-3.87',
    'M16 3.13a4 4 0 0 1 0 7.75',
  ],
  pengguna: ['M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2', 'M8.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M17 11l2 2 4-4'],
  keluar: ['M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4', 'M16 17l5-5-5-5', 'M21 12H9'],
  // Kamera disalin dari tombol Foto di papan Audit
  kamera: ['M3 8h4l2-3h6l2 3h4v12H3z', 'M12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z'],
  tutup: ['M18 6 6 18', 'M6 6l12 12'],
  // Tukar disalin dari tombol Transaksi Langsung di papan Main
  tukar: ['M4 8h13l-3-3M20 16H7l3 3'],
  // Nota beli = barang masuk gudang, nota jual = barang keluar (Daftar nota)
  masuk: ['M12 3v11', 'M7.5 9.5 12 14l4.5-4.5', 'M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4'],
  keluarBarang: ['M12 14V3', 'M7.5 7.5 12 3l4.5 4.5', 'M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4'],
  kalender: ['M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z', 'M3 10h18', 'M8 3v4M16 3v4', 'M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01'],
  cari: ['M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z', 'M20.5 20.5 16 16'],
  // Buku riwayat (tombol ke Daftar nota di Nota Baru HP): buku tertutup dengan jam
  riwayat: ['M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20', 'M13 13.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M13 7.7v1.8l1.2 1.1'],
}

export type NamaIkon = keyof typeof PATH

interface Props {
  nama: NamaIkon
  ukuran?: number
  tebal?: number
  className?: string
}

export function Ikon({ nama, ukuran = 22, tebal = 1.8, className }: Props) {
  return (
    <svg
      aria-hidden="true"
      width={ukuran}
      height={ukuran}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={tebal}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {PATH[nama].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}
