import { HalamanSementara } from '../components/HalamanSementara'

export default function Laporan() {
  return (
    <HalamanSementara
      judul="Laporan Owner"
      kembali="/"
      fase={9}
      isi="untung penjualan, pembelian, penjualan, nilai stok, selisih audit, laba bulan ini, dan riwayat foto stok."
    />
  )
}
