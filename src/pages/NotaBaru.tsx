import { useSearchParams } from 'react-router'
import { HalamanSementara } from '../components/HalamanSementara'

const JENIS = { beli: 'Nota beli', jual: 'Nota jual', langsung: 'Transaksi langsung' } as const

export default function NotaBaru() {
  const [params] = useSearchParams()
  const jenis = params.get('jenis')
  const label = jenis && jenis in JENIS ? JENIS[jenis as keyof typeof JENIS] : JENIS.beli
  return (
    <HalamanSementara
      judul="Nota Baru"
      sub={label}
      kembali="/"
      fase={5}
      isi="tulis nota beli, jual, dan transaksi langsung, lengkap dengan pratinjau A4 di tablet dan desktop."
    />
  )
}
