import { Link, useParams } from 'react-router'
import { Badge } from '../components/Badge'
import { DataTerisi } from '../components/DataTerisi'
import { EmptyState } from '../components/EmptyState'
import { IsiHalaman } from '../components/IsiHalaman'
import { PageHeader } from '../components/PageHeader'
import { kelasTombol } from '../components/Tombol'
import { useNota } from '../hooks/queries/nota'
import { usePeran } from '../hooks/usePeran'
import { angka, angkaKg, rupiah } from '../lib/format'
import { tanggalJamNota } from '../lib/tanggal'
import { terbilang } from '../lib/terbilang'

const NAMA_JENIS = { beli: 'Nota beli', jual: 'Nota jual', langsung: 'Transaksi langsung' } as const

/**
 * /nota/:id — ringkasan nota tersimpan.
 * Fase 6 menambahkan pratinjau A4, PDF, print, kirim WhatsApp, dan batalkan nota.
 */
export default function NotaDetail() {
  const { id } = useParams()
  const nota = useNota(Number(id))
  return (
    <>
      <PageHeader judul={nota.data?.nomor ?? 'Nota'} kembali="/nota" />
      <IsiHalaman>
        <div className="flex w-full max-w-2xl flex-col gap-4">
          <DataTerisi query={nota}>
            {(n) =>
              n ? (
                <Ringkasan n={n} />
              ) : (
                <EmptyState judul="Nota tidak ditemukan" keterangan="Mungkin alamatnya salah, atau Anda tidak punya akses." />
              )
            }
          </DataTerisi>
        </div>
      </IsiHalaman>
    </>
  )
}

function Ringkasan({ n }: { n: NonNullable<ReturnType<typeof useNota>['data']> }) {
  const owner = usePeran() === 'owner'
  const jenis = n.jenis as keyof typeof NAMA_JENIS
  const langsung = jenis === 'langsung'
  return (
    <>
      <section aria-label="Nota tersimpan" className="flex flex-col gap-4 rounded-kartu border border-garis bg-putih p-4 shadow-tipis">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-col">
            <span className="text-[13px] font-semibold text-teks-2">{NAMA_JENIS[jenis]}</span>
            <span className="text-[26px] leading-tight font-extrabold text-emas-tua">{n.nomor}</span>
            <span className="text-[13px] text-teks-2">{tanggalJamNota(n.tanggal)}</span>
          </div>
          {n.status === 'batal' ? <Badge varian="merah">Dibatalkan</Badge> : <Badge varian="hijau">Tersimpan</Badge>}
        </div>

        <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[15px]">
          {n.penjual && (
            <>
              <dt className="text-teks-2">Penjual</dt>
              <dd className="m-0 font-bold">{n.penjual.nama}</dd>
            </>
          )}
          {n.pembeli && (
            <>
              <dt className="text-teks-2">Pembeli</dt>
              <dd className="m-0 font-bold">{n.pembeli.nama}</dd>
            </>
          )}
          <dt className="text-teks-2">Pembayaran</dt>
          <dd className="m-0 font-bold">{n.pembayaran === 'transfer' ? 'Transfer' : 'Tunai'}</dd>
        </dl>

        <ul className="m-0 flex list-none flex-col divide-y divide-garis p-0">
          {n.nota_item.map((i) => (
            <li key={i.id} className="flex items-center justify-between gap-3 py-2">
              <span className="flex min-w-0 flex-col">
                <span className="font-bold">{i.barang?.nama}</span>
                <span className="text-[12px] text-teks-2 tabular-nums">
                  {angkaKg(i.kotor_kg)} − {angkaKg(i.potongan_kg)} = {angkaKg(i.bersih_kg ?? 0)} kg ×{' '}
                  {langsung ? `beli ${angka(i.harga_beli ?? 0)} → jual ${angka(i.harga)}` : angka(i.harga)}
                </span>
              </span>
              <span className="font-extrabold tabular-nums">{angka(i.jumlah)}</span>
            </li>
          ))}
        </ul>

        <div className="flex flex-col gap-1 rounded-tombol bg-krem px-3.5 py-3 text-emas-gelap tabular-nums">
          <span className="text-[13px] font-semibold">Total berat bersih {angkaKg(n.total_berat)} kg</span>
          <span className="text-[26px] leading-tight font-extrabold">{rupiah(n.total)}</span>
          <span className="text-[12px] italic">{terbilang(n.total)}</span>
          {langsung && (
            <span className="text-[12px] font-bold">
              Tagih ke pembeli {rupiah(n.total)} · bayar ke penjual {rupiah(n.total_beli)}
              {owner && ` · untung ${rupiah(n.untung)}`}
            </span>
          )}
        </div>
      </section>

      <div className="grid gap-2 tablet:grid-cols-2">
        <Link to={`/nota/baru?jenis=${jenis}`} className={kelasTombol('utama')}>
          Tulis nota baru
        </Link>
        <Link to="/" className={kelasTombol('kedua')}>
          Ke Beranda
        </Link>
      </div>
      <p className="m-0 text-[13px] text-teks-2">Pratinjau A4, PDF, print, dan kirim WhatsApp dibuat pada Fase 6.</p>
    </>
  )
}
