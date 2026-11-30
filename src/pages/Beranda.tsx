import { HalamanSementara } from '../components/HalamanSementara'

export default function Beranda() {
  return (
    <HalamanSementara
      beranda
      judul="Beranda"
      fase={9}
      isi="beli & jual hari ini, tombol Nota Beli / Nota Jual / Transaksi Langsung, stok gudang, dan nota terakhir."
    />
  )
}
