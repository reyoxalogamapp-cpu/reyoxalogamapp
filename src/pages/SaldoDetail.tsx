import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { DataTerisi } from '../components/DataTerisi'
import { IsiHalaman } from '../components/IsiHalaman'
import { PageHeader } from '../components/PageHeader'
import { Pesan, usePesan } from '../components/Pesan'
import { Tombol, kelasTombol } from '../components/Tombol'
import { useCustomer } from '../hooks/queries/customer'
import { usePengguna } from '../hooks/queries/pengguna'
import { useHapusSaldo, useRiwayatSaldo, useSaldoCustomer } from '../hooks/queries/saldo'
import { usePeran } from '../hooks/usePeran'
import { rupiah } from '../lib/format'
import { pesanGalatData } from '../lib/galatData'
import { ARTI_SALDO, arahKasSaldo, judulRiwayat, NAMA_SALDO, saldoDari, type BarisRiwayatSaldo, type JenisSaldo, type PihakSaldo } from '../lib/saldo'
import { tanggalHariBulan, tanggalPanjangDari } from '../lib/tanggal'

/**
 * /saldo/:pihak/:id — saldo satu customer (0013, owner & admin): saldo sekarang, tombol tambah &
 * kembalikan, riwayat (catatan saldo, nota yang dipotong, pelunasan dari saldo). Owner bisa
 * menghapus catatan saldo yang salah (ditolak database bila saldonya sudah terpakai).
 */
export default function SaldoDetail() {
  const params = useParams()
  const pihak: PihakSaldo = params.pihak === 'penjual' ? 'penjual' : 'pembeli'
  const customerId = Number(params.id) || null
  const lokasi = useLocation()
  const pesanAwal = (lokasi.state as { pesan?: string } | null)?.pesan ?? null
  const owner = usePeran() === 'owner'
  const daftar = useSaldoCustomer()
  const riwayat = useRiwayatSaldo(customerId, pihak)
  const customer = useCustomer().data?.find((c) => c.id === customerId)
  const pengguna = usePengguna().data
  const hapus = useHapusSaldo()
  const pesan = usePesan()
  const [akanHapus, setAkanHapus] = useState<BarisRiwayatSaldo | null>(null)

  const saldo = saldoDari(daftar.data, customerId, pihak)
  const nama = customer?.nama ?? daftar.data?.find((b) => b.customer_id === customerId)?.customer_nama ?? 'Customer'
  const namaPengguna = (email: string) => pengguna?.find((p) => p.email === email)?.nama ?? email
  const tautan = (jenis: JenisSaldo) => `/saldo/catat?pihak=${pihak}&customer=${customerId}&jenis=${jenis}`

  return (
    <>
      <PageHeader judul={nama} sub={NAMA_SALDO[pihak]} kembali="/saldo" />
      <IsiHalaman>
        <div className="grid grid-cols-1 items-start gap-3 tablet:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] tablet:gap-4 desktop:gap-6">
          <section aria-labelledby="judul-saldo-sekarang" className="flex flex-col gap-1 rounded-kartu border border-garis bg-putih p-4 shadow-tipis">
            <h2 id="judul-saldo-sekarang" className="m-0 text-[13px] font-semibold text-teks-2">
              Saldo sekarang
            </h2>
            <span className="text-[28px] leading-tight font-extrabold tabular-nums">{daftar.data ? rupiah(saldo) : '…'}</span>
            <span className="text-[12px] text-teks-2">{ARTI_SALDO[pihak]}</span>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Link to={tautan('setor')} className={kelasTombol('kedua', 'text-[15px]')}>
                Tambah saldo
              </Link>
              {saldo > 0 ? (
                <Link to={tautan('kembali')} className={kelasTombol('kedua', 'text-[15px]')}>
                  Kembalikan
                </Link>
              ) : (
                <Tombol varian="kedua" disabled className="text-[15px]">
                  Kembalikan
                </Tombol>
              )}
            </div>
            {pesanAwal && !pesan.pesan && <Pesan varian="sukses">{pesanAwal}</Pesan>}
            {pesan.tampil}
          </section>

          <section aria-labelledby="judul-riwayat-saldo" className="flex flex-col rounded-kartu border border-garis bg-putih p-4 shadow-tipis">
            <h2 id="judul-riwayat-saldo" className="m-0 mb-1 text-[15px] font-extrabold">
              Riwayat
            </h2>
            <DataTerisi query={riwayat}>
              {(baris) =>
                baris.length === 0 ? (
                  <p className="m-0 border-t border-garis py-3 text-[14px] text-teks-2">Belum ada catatan.</p>
                ) : (
                  <ul className="m-0 flex list-none flex-col p-0">
                    {baris.map((b) => (
                      <BarisRiwayat
                        key={`${b.sumber}-${b.saldo_id ?? b.nota_id}-${b.waktu}`}
                        b={b}
                        dicatat={namaPengguna(b.dibuat_oleh)}
                        onHapus={owner && b.saldo_id != null ? () => setAkanHapus(b) : undefined}
                      />
                    ))}
                  </ul>
                )
              }
            </DataTerisi>
          </section>
        </div>
      </IsiHalaman>

      <ConfirmDialog
        buka={akanHapus != null}
        judul="Hapus catatan saldo ini?"
        isi={
          akanHapus && (
            <p className="m-0">
              {judulRiwayat(akanHapus)} {rupiah(akanHapus.jumlah)} · {tanggalPanjangDari(akanHapus.tanggal)}.{' '}
              {arahKasSaldo(pihak, akanHapus.sumber as JenisSaldo) ? 'Saldo dan kas dikembalikan seperti sebelum dicatat.' : 'Saldo dikurangi lagi; kas tidak berubah.'}
            </p>
          )
        }
        teksYa={hapus.isPending ? 'Menghapus…' : 'Ya, hapus'}
        bahaya
        sibuk={hapus.isPending}
        onBatal={() => setAkanHapus(null)}
        onYa={() =>
          akanHapus?.saldo_id != null &&
          hapus.mutate(akanHapus.saldo_id, {
            onSuccess: () => pesan.sukses('Catatan saldo dihapus.'),
            onError: (e) => pesan.galat(pesanGalatData(e)),
            onSettled: () => setAkanHapus(null),
          })
        }
      />
    </>
  )
}

function BarisRiwayat({ b, dicatat, onHapus }: { b: BarisRiwayatSaldo; dicatat: string; onHapus?: () => void }) {
  const isi = (
    <>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[14px] font-bold">
          <span className="tabular-nums">{tanggalHariBulan(`${b.tanggal}T12:00:00+07:00`)}</span> ·{' '}
          <span className={b.nota_id ? 'text-emas-tua underline underline-offset-4' : ''}>{judulRiwayat(b)}</span>
        </span>
        <span className="truncate text-[12px] text-teks-2">{[b.keterangan, `dicatat ${dicatat}`].filter(Boolean).join(' · ')}</span>
      </span>
      <span className={`shrink-0 text-[15px] font-extrabold tabular-nums ${b.perubahan > 0 ? 'text-hijau' : ''}`}>
        {b.perubahan > 0 ? '+' : '−'} {rupiah(Math.abs(b.perubahan))}
      </span>
    </>
  )
  return (
    <li className="border-t border-garis">
      {b.nota_id ? (
        <Link to={`/nota/${b.nota_id}`} className="flex min-h-12 items-center gap-2 py-1.5 text-teks no-underline hover:bg-latar">
          {isi}
        </Link>
      ) : (
        <div className="flex min-h-12 items-center gap-2 py-1.5">
          {isi}
          {onHapus && (
            <Tombol varian="teks" onClick={onHapus} aria-label={`Hapus catatan saldo ${rupiah(b.jumlah)}`}>
              Hapus
            </Tombol>
          )}
        </div>
      )}
    </li>
  )
}
