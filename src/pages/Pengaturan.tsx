import { HalamanSementara } from '../components/HalamanSementara'

export default function Pengaturan() {
  return (
    <HalamanSementara
      judul="Pengaturan"
      kembali="/"
      fase={3}
      isi="data usaha dan logo, jenis logam dan harga hari ini, stok awal, kas awal, customer, dan pengguna."
    />
  )
}
