import { HalamanSementara } from '../components/HalamanSementara'

export default function DaftarNota() {
  return (
    <HalamanSementara
      judul="Daftar Nota"
      kembali="/"
      fase={6}
      isi="cari dan saring nota berdasarkan jenis, tanggal, nomor, atau nama customer."
    />
  )
}
