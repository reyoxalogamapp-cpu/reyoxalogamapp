import { useState, type ReactNode } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { AngkaInput } from '../components/AngkaInput'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { DataTerisi } from '../components/DataTerisi'
import { EmptyState } from '../components/EmptyState'
import { Isian } from '../components/Isian'
import { IsiHalaman } from '../components/IsiHalaman'
import { PageHeader } from '../components/PageHeader'
import { Pesan, usePesan } from '../components/Pesan'
import { TandaBelumLunas } from '../components/TandaBelumLunas'
import { Tombol } from '../components/Tombol'
import {
  useBayarHutangPiutang,
  useHapusBayarHutangPiutang,
  useHapusHutangPiutang,
  useHutangPiutang,
} from '../hooks/queries/hutangPiutang'
import { usePengguna } from '../hooks/queries/pengguna'
import { usePeran } from '../hooks/usePeran'
import { rupiah } from '../lib/format'
import { pesanGalatData } from '../lib/galatData'
import {
  ARTI_ARAH,
  arahKasBayar,
  arahKasCatat,
  cekBayarHutang,
  judulBayar,
  judulCatatan,
  teksCaraCatat,
  type BarisHutangPiutang,
  type BayarHutangPiutang,
} from '../lib/hutangPiutang'
import { hariIniJakarta, tanggalHariBulan, tanggalPanjangDari } from '../lib/tanggal'

/**
 * /sisa/hp/:id — satu catatan hutang/piutang tanpa nota (0015, owner & admin): sisa, rincian,
 * riwayat pembayaran, tombol bayar (boleh dicicil). Owner bisa menghapus pembayaran yang salah,
 * dan menghapus catatannya bila belum ada pembayaran.
 */
export default function DetailHutangPiutang() {
  const id = Number(useParams().id)
  const data = useHutangPiutang(id)
  return (
    <DataTerisi query={data}>
      {(isi) =>
        isi ? (
          <IsiDetail catatan={isi.catatan} bayar={isi.bayar} />
        ) : (
          <>
            <PageHeader judul="Hutang & piutang" kembali="/sisa" />
            <IsiHalaman>
              <EmptyState judul="Catatan tidak ditemukan" keterangan="Mungkin sudah dihapus owner." />
            </IsiHalaman>
          </>
        )
      }
    </DataTerisi>
  )
}

function IsiDetail({ catatan: h, bayar }: { catatan: BarisHutangPiutang; bayar: BayarHutangPiutang[] }) {
  const lokasi = useLocation()
  const navigate = useNavigate()
  const pesanAwal = (lokasi.state as { pesan?: string } | null)?.pesan ?? null
  const owner = usePeran() === 'owner'
  const pengguna = usePengguna().data
  const hapusBayar = useHapusBayarHutangPiutang()
  const hapusCatatan = useHapusHutangPiutang()
  const pesan = usePesan()
  const [bukaBayar, setBukaBayar] = useState(false)
  const [akanHapusBayar, setAkanHapusBayar] = useState<BayarHutangPiutang | null>(null)
  const [akanHapusCatatan, setAkanHapusCatatan] = useState(false)

  const namaPengguna = (email: string) => pengguna?.find((p) => p.email === email)?.nama ?? email
  const nama = h.customer_nama ?? 'Customer'
  const kasCatat = arahKasCatat(h.arah, h.lewat_kas)
  const kasBayar = arahKasBayar(h.arah)
  const rincian: [string, ReactNode][] = [
    ['Jenis', teksCaraCatat(h.arah, h.lewat_kas).judul],
    ['Tanggal', tanggalPanjangDari(h.tanggal)],
    ['Jumlah', rupiah(h.jumlah)],
    ['Sudah dibayar', rupiah(h.dibayar)],
    ['Kas saat dicatat', kasCatat === 'masuk' ? 'Bertambah' : kasCatat === 'keluar' ? 'Berkurang' : 'Tidak berubah'],
  ]
  if (h.keterangan) rincian.push(['Keterangan', h.keterangan])
  rincian.push(['Dicatat oleh', namaPengguna(h.dibuat_oleh)])

  return (
    <>
      <PageHeader judul={nama} sub={judulCatatan(h)} kembali="/sisa" />
      <IsiHalaman>
        <div className="grid grid-cols-1 items-start gap-3 tablet:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] tablet:gap-4 desktop:gap-6">
          <section aria-labelledby="judul-sisa-hp" className="flex flex-col gap-1 rounded-kartu border border-garis bg-putih p-4 shadow-tipis">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="judul-sisa-hp" className="m-0 text-[13px] font-semibold text-teks-2">
                Sisa
              </h2>
              {h.sisa > 0 && <TandaBelumLunas tanggal={h.tanggal} />}
            </div>
            <span className={`text-[28px] leading-tight font-extrabold tabular-nums ${h.sisa > 0 ? '' : 'text-hijau'}`}>
              {h.sisa > 0 ? rupiah(h.sisa) : 'Lunas'}
            </span>
            <span className="text-[12px] text-teks-2">{ARTI_ARAH[h.arah]}</span>
            <dl className="m-0 mt-2 grid grid-cols-[fit-content(55%)_1fr] gap-x-4 gap-y-1.5 border-t border-garis pt-2.5 text-[14px]">
              {rincian.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-teks-2">{k}</dt>
                  <dd className="m-0 text-right font-bold wrap-anywhere tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
            {h.sisa > 0 && (
              <Tombol className="mt-2" onClick={() => setBukaBayar(true)}>
                {judulBayar(h.arah)}
              </Tombol>
            )}
            {pesanAwal && !pesan.pesan && <Pesan varian="sukses">{pesanAwal}</Pesan>}
            {pesan.tampil}
          </section>

          <section aria-labelledby="judul-riwayat-hp" className="flex flex-col rounded-kartu border border-garis bg-putih p-4 shadow-tipis">
            <h2 id="judul-riwayat-hp" className="m-0 mb-1 text-[15px] font-extrabold">
              Riwayat pembayaran
            </h2>
            {bayar.length === 0 ? (
              <p className="m-0 border-t border-garis py-3 text-[14px] text-teks-2">Belum ada pembayaran.</p>
            ) : (
              <ul className="m-0 flex list-none flex-col p-0">
                {bayar.map((b) => (
                  <li key={b.id} className="flex min-h-12 items-center gap-2 border-t border-garis py-1.5">
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-[14px] font-bold tabular-nums">
                        {tanggalHariBulan(`${b.tanggal}T12:00:00+07:00`)} · {rupiah(b.jumlah)}
                      </span>
                      <span className="truncate text-[12px] text-teks-2">
                        {[b.keterangan, `dicatat ${namaPengguna(b.dibuat_oleh)}`].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    {owner && (
                      <Tombol varian="teks" onClick={() => setAkanHapusBayar(b)} aria-label={`Hapus pembayaran ${rupiah(b.jumlah)}`}>
                        Hapus
                      </Tombol>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <p className="m-0 mt-2 text-[12px] text-teks-2">
              Pembayaran {kasBayar === 'masuk' ? 'menambah' : 'mengurangi'} kas pada tanggal dibayar. Boleh dicicil.
            </p>
            {owner && (
              <div className="mt-3 flex flex-col gap-1 border-t border-garis pt-3">
                <Tombol varian="kedua" disabled={bayar.length > 0} onClick={() => setAkanHapusCatatan(true)}>
                  Hapus catatan ini
                </Tombol>
                {bayar.length > 0 && <span className="text-[12px] text-teks-2">Hapus pembayarannya dulu untuk menghapus catatan ini.</span>}
              </div>
            )}
          </section>
        </div>
      </IsiHalaman>

      <FormBayar
        h={h}
        buka={bukaBayar}
        onTutup={() => setBukaBayar(false)}
        onTersimpan={(teks) => {
          setBukaBayar(false)
          pesan.sukses(teks)
        }}
      />
      <ConfirmDialog
        buka={akanHapusBayar != null}
        judul="Hapus pembayaran ini?"
        isi={
          akanHapusBayar && (
            <p className="m-0">
              {rupiah(akanHapusBayar.jumlah)} · {tanggalPanjangDari(akanHapusBayar.tanggal)}. Sisa bertambah lagi dan kas dikembalikan.
            </p>
          )
        }
        teksYa={hapusBayar.isPending ? 'Menghapus…' : 'Ya, hapus'}
        bahaya
        sibuk={hapusBayar.isPending}
        onBatal={() => setAkanHapusBayar(null)}
        onYa={() =>
          akanHapusBayar &&
          hapusBayar.mutate(akanHapusBayar.id, {
            onSuccess: () => pesan.sukses('Pembayaran dihapus.'),
            onError: (e) => pesan.galat(pesanGalatData(e)),
            onSettled: () => setAkanHapusBayar(null),
          })
        }
      />
      <ConfirmDialog
        buka={akanHapusCatatan}
        judul="Hapus catatan ini?"
        isi={
          <p className="m-0">
            {judulCatatan(h)} {nama} {rupiah(h.jumlah)} · {tanggalPanjangDari(h.tanggal)}.{' '}
            {kasCatat ? 'Kas dikembalikan seperti sebelum dicatat.' : 'Kas tidak berubah.'}
          </p>
        }
        teksYa={hapusCatatan.isPending ? 'Menghapus…' : 'Ya, hapus'}
        bahaya
        sibuk={hapusCatatan.isPending}
        onBatal={() => setAkanHapusCatatan(false)}
        onYa={() =>
          hapusCatatan.mutate(h.id, {
            onSuccess: () => navigate('/sisa', { replace: true, state: { pesan: `${judulCatatan(h)} ${nama} dihapus.` } }),
            onError: (e) => {
              setAkanHapusCatatan(false)
              pesan.galat(pesanGalatData(e))
            },
          })
        }
      />
    </>
  )
}

function FormBayar({
  h,
  buka,
  onTutup,
  onTersimpan,
}: {
  h: BarisHutangPiutang
  buka: boolean
  onTutup: () => void
  onTersimpan: (teks: string) => void
}) {
  const simpan = useBayarHutangPiutang()
  const hariIni = hariIniJakarta()
  const [terbuka, setTerbuka] = useState(false)
  const [jumlah, setJumlah] = useState<number | null>(null)
  const [tanggal, setTanggal] = useState(hariIni)
  const [keterangan, setKeterangan] = useState('')
  const [galat, setGalat] = useState<string | null>(null)

  // Dialog baru dibuka: jumlah awal = seluruh sisa
  if (buka !== terbuka) {
    setTerbuka(buka)
    if (buka) {
      setJumlah(h.sisa)
      setTanggal(hariIni)
      setKeterangan('')
      setGalat(null)
    }
  }

  const lebih = jumlah != null && jumlah > h.sisa
  const tanggalSah = /^\d{4}-\d{2}-\d{2}$/.test(tanggal) && tanggal <= hariIni && tanggal >= h.tanggal
  const bisa = cekBayarHutang(jumlah, h.sisa) == null && tanggalSah
  const kas = arahKasBayar(h.arah)

  return (
    <ConfirmDialog
      buka={buka}
      judul={judulBayar(h.arah)}
      teksYa={simpan.isPending ? 'Menyimpan…' : 'Simpan'}
      yaNonaktif={!bisa}
      sibuk={simpan.isPending}
      onBatal={onTutup}
      onYa={() => {
        if (!bisa || jumlah == null) return
        setGalat(null)
        simpan.mutate(
          { hutang_piutang_id: h.id, jumlah, tanggal, keterangan: keterangan.trim() || null },
          {
            onSuccess: () =>
              onTersimpan(
                `Pembayaran ${rupiah(jumlah)} tercatat. ${jumlah === h.sisa ? 'Sudah lunas.' : `Sisa tinggal ${rupiah(h.sisa - jumlah)}.`}`,
              ),
            onError: (e) => setGalat(pesanGalatData(e)),
          },
        )
      }}
      isi={
        <>
          <p className="m-0">
            {judulCatatan(h)} · {h.customer_nama ?? 'Customer'}. Sisa saat ini <strong className="text-teks tabular-nums">{rupiah(h.sisa)}</strong>.
          </p>
          <AngkaInput
            id="bayar-hp-jumlah"
            label="Jumlah dibayar"
            jenis="rp"
            nilai={jumlah}
            onUbah={setJumlah}
            keterangan={
              lebih ? (
                <span className="text-[12px] font-semibold text-merah">Lebih dari sisa ({rupiah(h.sisa)})</span>
              ) : jumlah != null && jumlah > 0 ? (
                <span className="text-[12px] text-teks-2 tabular-nums">
                  {jumlah === h.sisa ? 'Lunas setelah disimpan' : `Sisa setelah ini ${rupiah(h.sisa - jumlah)}`} · kas{' '}
                  {kas === 'masuk' ? 'bertambah' : 'berkurang'}
                </span>
              ) : null
            }
          />
          <Isian
            id="bayar-hp-tanggal"
            label="Tanggal dibayar"
            type="date"
            value={tanggal}
            min={h.tanggal}
            max={hariIni}
            onChange={(e) => setTanggal(e.target.value)}
          />
          <Isian
            id="bayar-hp-keterangan"
            label="Keterangan (boleh kosong)"
            maxLength={200}
            autoComplete="off"
            placeholder="Contoh: transfer BCA"
            value={keterangan}
            onChange={(e) => setKeterangan(e.target.value)}
          />
          {galat && <Pesan varian="galat">{galat}</Pesan>}
        </>
      }
    />
  )
}
