import { useParams } from 'react-router'
import { HalamanSementara } from '../components/HalamanSementara'

export default function NotaDetail() {
  const { id } = useParams()
  return (
    <HalamanSementara
      judul="Nota Tersimpan"
      sub={`Nota nomor urut ${id ?? '-'}`}
      kembali="/nota"
      fase={6}
      isi="pratinjau nota A4, kirim PDF ke WA, print A4, simpan PDF, dan batalkan nota (owner)."
    />
  )
}
