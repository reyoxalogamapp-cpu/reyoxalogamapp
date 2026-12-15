import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { DataTerisi } from '../components/DataTerisi'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'
import { Pesan } from '../components/Pesan'
import { kelasTombol } from '../components/Tombol'
import { useBarang } from '../hooks/queries/barang'
import type { Customer } from '../hooks/queries/customer'
import { useCekUbahNota, useNota } from '../hooks/queries/nota'
import { PESAN_TERTAHAN, pesanGalatMuat } from '../lib/galatData'
import type { JenisNota } from '../lib/hitung'
import { awalDariNota, type NotaUntukUbah } from '../lib/ubahNota'
import { FormNota, type InfoUbahNota } from './NotaBaru'

const NAMA_JENIS: Record<JenisNota, string> = { beli: 'Nota beli', jual: 'Nota jual', langsung: 'Transaksi langsung' }

/**
 * /nota/:id/ubah — Ubah nota (0016, owner & admin): form nota terisi isi lama; nomor tetap,
 * stok/HPP/total/kas dihitung ulang oleh `ubah_nota`. Hanya selama belum ada aksi lain
 * (pelunasan, atau stok logamnya dipakai nota/audit lain) dan masih bulan ini.
 */
export default function UbahNota() {
  const { id } = useParams()
  const nid = Number(id)
  const nota = useNota(nid)
  const n = nota.data
  const aktif = n?.status === 'aktif'
  const cek = useCekUbahNota(nid, aktif)
  const barang = useBarang()

  return (
    <>
      <PageHeader judul="Ubah Nota" sub={n ? `${n.nomor} · ${NAMA_JENIS[n.jenis as JenisNota]}` : undefined} kembali={`/nota/${nid}`} />
      <div className="px-4 pt-3 pb-28 tablet:px-5 tablet:pt-4 tablet:pb-6 desktop:px-9 desktop:pt-5">
        <DataTerisi query={nota}>
          {(x) =>
            !x ? (
              <EmptyState judul="Nota tidak ditemukan" keterangan="Mungkin alamatnya salah, atau Anda tidak punya akses.">
                <Link to="/nota" className={kelasTombol('utama', 'mt-2 max-w-xs')}>
                  Ke Daftar nota
                </Link>
              </EmptyState>
            ) : !aktif ? (
              <TidakBisa id={nid} alasan="Nota sudah dibatalkan." />
            ) : cek.isPending && cek.fetchStatus === 'paused' ? (
              <Pesan varian="info">{PESAN_TERTAHAN} Mengubah nota butuh sinyal.</Pesan>
            ) : cek.isPending ? (
              <p role="status" className="m-0 text-[14px] text-teks-2">
                Memeriksa nota…
              </p>
            ) : cek.isError ? (
              <Pesan varian="galat">{pesanGalatMuat(cek.error)}</Pesan>
            ) : cek.data ? (
              <TidakBisa id={nid} alasan={cek.data} />
            ) : (
              <DataTerisi query={barang}>
                {(semua) => <FormUbah n={x as unknown as NotaUntukUbah & { tanggal: string }} barang={semua} />}
              </DataTerisi>
            )
          }
        </DataTerisi>
      </div>
    </>
  )
}

function FormUbah({ n, barang }: { n: NotaUntukUbah & { tanggal: string }; barang: Parameters<typeof FormNota>[0]['barang'] }) {
  const qc = useQueryClient()
  // Dibaca sekali: isi form tidak ikut berubah bila data nota disegarkan di latar.
  const [info] = useState<InfoUbahNota>(() => ({
    id: n.id,
    nomor: n.nomor,
    tanggal: n.tanggal,
    jumlahUbah: n.jumlah_ubah ?? 0,
    awal: awalDariNota(n, qc.getQueryData<Customer[]>(['customer'])),
    itemLama: n.nota_item,
    totalLama: n.total,
    idUtama: n.jenis === 'beli' ? n.penjual_id : n.pembeli_id,
    idPenjualLangsung: n.jenis === 'langsung' ? n.penjual_id : null,
    potong: n.potong_saldo,
    potongBeli: n.potong_saldo_beli,
  }))
  return (
    <div className="flex flex-col gap-3">
      <Pesan varian="info">
        Nomor {n.nomor} tetap. Saat disimpan, stok, total, dan kas dihitung ulang dari isi baru; isi lama tetap tersimpan dan bisa dilihat owner.
      </Pesan>
      <FormNota jenis={n.jenis as JenisNota} barang={barang} ubah={info} onJumlahBaris={() => {}} onAntre={() => {}} />
    </div>
  )
}

function TidakBisa({ id, alasan }: { id: number; alasan: string }) {
  return (
    <div className="flex max-w-xl flex-col gap-3">
      <Pesan varian="galat">Nota ini tidak bisa diubah. {alasan}</Pesan>
      <p className="m-0 text-[14px] text-teks-2">
        Nota hanya bisa diubah selama belum ada aksi lain: belum ada pelunasan, stok logamnya belum dipakai nota atau audit lain, dan masih
        bulan ini. Bila perlu, owner bisa membatalkan nota lalu membuat nota baru.
      </p>
      <Link to={`/nota/${id}`} className={kelasTombol('kedua', 'self-start')}>
        Kembali ke nota
      </Link>
    </div>
  )
}
