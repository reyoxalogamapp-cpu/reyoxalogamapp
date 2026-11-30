import { HalamanSementara } from '../components/HalamanSementara'

export default function Audit() {
  return (
    <HalamanSementara
      judul="Audit & Keuntungan"
      kembali="/"
      fase={7}
      isi="timbang ulang stok, selisih kg dan Rupiah, untung transaksi langsung, dan foto stok harian."
    />
  )
}
