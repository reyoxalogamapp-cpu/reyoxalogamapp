import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { AngkaInput } from '../components/AngkaInput'
import { Badge } from '../components/Badge'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { DataTerisi } from '../components/DataTerisi'
import { EmptyState } from '../components/EmptyState'
import { Ikon } from '../components/Ikon'
import { Isian, IsianPanjang } from '../components/Isian'
import { IsiHalaman } from '../components/IsiHalaman'
import { KertasA4 } from '../components/KertasA4'
import { PageHeader } from '../components/PageHeader'
import { Pesan, usePesan } from '../components/Pesan'
import { SegmentedTabs } from '../components/SegmentedTabs'
import { TandaBelumLunas } from '../components/TandaBelumLunas'
import { TandaLunas } from '../components/TandaLunas'
import { Tombol, kelasTombol } from '../components/Tombol'
import { useBarang } from '../hooks/queries/barang'
import { useBatalNota, useCekUbahNota, useNota, useRiwayatUbah, type IsiLamaNota } from '../hooks/queries/nota'
import { PerubahanStok, teksStokBerkurang } from '../components/PerubahanStok'
import { barisDariItem, kembaliBatal, perubahanStok } from '../lib/ubahNota'
import { usePengaturan } from '../hooks/queries/pengaturan'
import { usePengguna } from '../hooks/queries/pengguna'
import { useSaldoCustomer } from '../hooks/queries/saldo'
import { useHapusPelunasan, useSimpanPelunasan, type Pelunasan } from '../hooks/queries/sisa'
import { useAkun } from '../hooks/usePeran'
import { dokumenNota, type NotaTersimpan, type SisiNota } from '../lib/dokumenNota'
import { angka, angkaKg, rupiah } from '../lib/format'
import { pesanGalatData } from '../lib/galatData'
import { kirimPdf, unduhFile } from '../lib/pdf/bagikan'
import type { DataUsaha } from '../lib/pdf/notaPdf'
import { NAMA_SALDO, pesanSaldoKurang, saldoDari } from '../lib/saldo'
import { ARAH_PIHAK, bayarTunai, cekPelunasan, sisiSisa, type PihakSisa, type SisiSisa } from '../lib/sisa'
import { hariIniJakarta, tanggalHariBulan, tanggalJamNota, tanggalPanjangDari } from '../lib/tanggal'

const NAMA_JENIS = { beli: 'Nota beli', jual: 'Nota jual', langsung: 'Transaksi langsung' } as const
const KET_STOK = { beli: 'stok & HPP sudah diperbarui', jual: 'stok sudah diperbarui', langsung: 'stok gudang tidak berubah' } as const

type Nota = NonNullable<ReturnType<typeof useNota>['data']>

/**
 * /nota/:id — Nota tersimpan (SPEC 7, papan Struk): pratinjau A4 (ketuk untuk ukuran penuh),
 * Kirim PDF ke WA, Print A4, Simpan PDF ke HP; langsung: dua nota; owner: Batalkan nota.
 */
export default function NotaDetail() {
  const { id } = useParams()
  const nota = useNota(Number(id))
  const n = nota.data
  const batal = n?.status === 'batal'
  const jenis = n?.jenis as keyof typeof NAMA_JENIS | undefined

  return (
    <>
      <PageHeader
        judul={n ? (batal ? 'Nota Dibatalkan' : 'Nota Tersimpan') : 'Nota'}
        sub={n && jenis ? `${n.nomor} · ${batal ? 'dibatalkan, stok & uang sudah dikembalikan' : KET_STOK[jenis]}` : undefined}
        kembali="/nota"
        aksi={
          n && (
            <span
              aria-hidden="true"
              className={`flex size-9 shrink-0 items-center justify-center rounded-full text-putih ${batal ? 'bg-merah' : 'bg-hijau'}`}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                <path d={batal ? 'M6 6l12 12M18 6L6 18' : 'M5 12.5l4.5 4.5L19 7'} />
              </svg>
            </span>
          )
        }
      />
      <IsiHalaman>
        <DataTerisi query={nota}>
          {(x) =>
            x ? (
              <IsiNota n={x} />
            ) : (
              <EmptyState judul="Nota tidak ditemukan" keterangan="Mungkin alamatnya salah, atau Anda tidak punya akses.">
                <Link to="/nota" className={kelasTombol('utama', 'mt-2 max-w-xs')}>
                  Ke Daftar nota
                </Link>
              </EmptyState>
            )
          }
        </DataTerisi>
      </IsiHalaman>
    </>
  )
}

function IsiNota({ n }: { n: Nota }) {
  const akun = useAkun()
  const owner = akun.peran === 'owner'
  const pengaturan = usePengaturan().data
  const pengguna = usePengguna().data
  const pesan = usePesan()
  const [sisi, setSisi] = useState<SisiNota>('jual')
  const [penuh, setPenuh] = useState(false)
  const [sibuk, setSibuk] = useState<null | 'wa' | 'unduh'>(null)
  const [bukaBatal, setBukaBatal] = useState(false)
  const lokasi = useLocation()
  const navigate = useNavigate()

  const jenis = n.jenis as keyof typeof NAMA_JENIS
  const langsung = jenis === 'langsung'
  const batal = n.status === 'batal'
  const cekUbah = useCekUbahNota(n.id, !batal)

  // Pesan dari halaman Ubah nota ("NB-0007 sudah diubah…"), sekali saja.
  const pesanMasuk = (lokasi.state as { pesan?: string } | null)?.pesan
  useEffect(() => {
    if (!pesanMasuk) return
    pesan.sukses(pesanMasuk)
    navigate(lokasi.pathname, { replace: true, state: null })
  }, [pesanMasuk]) // eslint-disable-line react-hooks/exhaustive-deps
  const pencatat = pengguna?.find((p) => p.email === n.dibuat_oleh)?.nama ?? n.dibuat_oleh
  const dok = dokumenNota(n as unknown as NotaTersimpan, pencatat, sisi)
  const usaha: DataUsaha = {
    nama: pengaturan?.nama_usaha ?? 'REYOXA LOGAM',
    alamat: pengaturan?.alamat ?? '',
    wa: pengaturan?.no_wa ?? '',
    logoUrl: pengaturan?.logo_url ?? null,
    catatan: pengaturan?.catatan_nota ?? '',
  }
  const kertas = <KertasA4 usaha={usaha} {...dok} />
  // Pratinjau di layar: cap LUNAS dihentakkan sekali (versi cetak & ukuran penuh tanpa animasi)
  const kertasLayar = <KertasA4 usaha={usaha} {...dok} animasi />

  // Siapkan modul PDF & font lebih awal supaya tombol terasa cepat.
  useEffect(() => {
    void import('../lib/pdf/notaPdf').then((m) => m.siapkanPdf())
  }, [])

  async function buatPdf(): Promise<File> {
    const m = await import('../lib/pdf/notaPdf')
    return m.buatPdfNota(dok, usaha)
  }

  async function kirimWa() {
    pesan.atur(null)
    setSibuk('wa')
    try {
      const h = await kirimPdf(buatPdf, dok.teksBagikan, dok.noHp)
      if (h.cara === 'unduh') pesan.sukses(`${h.nama} sudah diunduh. Lampirkan file itu di WhatsApp yang terbuka.`)
    } catch {
      pesan.galat('PDF gagal dibuat. Periksa internet lalu coba lagi.')
    } finally {
      setSibuk(null)
    }
  }

  async function simpanPdf() {
    pesan.atur(null)
    setSibuk('unduh')
    try {
      const file = await buatPdf()
      unduhFile(file)
      pesan.sukses(`${file.name} tersimpan di folder Unduhan.`)
    } catch {
      pesan.galat('PDF gagal dibuat. Periksa internet lalu coba lagi.')
    } finally {
      setSibuk(null)
    }
  }

  return (
    <div className="grid grid-cols-1 items-start gap-4 tablet:grid-cols-[minmax(0,1fr)_300px] desktop:grid-cols-[minmax(0,620px)_minmax(0,360px)] desktop:gap-6">
      <section aria-label="Pratinjau PDF" className="flex min-w-0 flex-col gap-3">
        <span className="text-[12px] font-bold text-teks-2">Pratinjau PDF · kertas A4</span>
        {langsung && (
          <SegmentedTabs
            label="Pilih nota"
            latar="terang"
            pilihan={[
              { nilai: 'jual', teks: 'Nota jual (pembeli)' },
              { nilai: 'beli', teks: 'Nota beli (penjual)' },
            ]}
            nilai={sisi}
            onPilih={setSisi}
          />
        )}
        <button
          type="button"
          onClick={() => setPenuh(true)}
          aria-label={`Buka ${dok.judul.toLowerCase()} ${n.nomor} ukuran penuh`}
          className="block w-full cursor-zoom-in border-0 bg-transparent p-0 text-left"
        >
          {kertasLayar}
        </button>
        <span className="text-center text-[12px] text-teks-2">Ketuk kertas untuk melihat ukuran penuh</span>
      </section>

      <div className="flex min-w-0 flex-col gap-3">
        {pesan.tampil}
        <div className="grid grid-cols-2 gap-2.5">
          <Tombol onClick={kirimWa} disabled={sibuk !== null}>
            {sibuk === 'wa' ? 'Membuat PDF…' : 'Kirim PDF ke WA'}
          </Tombol>
          <Tombol varian="garisHitam" onClick={() => window.print()} disabled={sibuk !== null}>
            Print A4
          </Tombol>
        </div>
        <Tombol varian="kedua" onClick={simpanPdf} disabled={sibuk !== null}>
          {sibuk === 'unduh' ? 'Membuat PDF…' : 'Simpan PDF ke HP'}
        </Tombol>

        <InfoNota n={n} pencatat={pencatat} owner={owner} namaPengguna={(email) => pengguna?.find((p) => p.email === email)?.nama ?? email} />
        <PelunasanNota n={n} owner={owner} namaPengguna={(email) => pengguna?.find((p) => p.email === email)?.nama ?? email} />

        {!batal && <TombolUbah id={n.id} cek={cekUbah} />}
        {owner && !batal && (
          <Tombol varian="garisMerah" onClick={() => setBukaBatal(true)}>
            Batalkan nota
          </Tombol>
        )}
        {owner && (n.jumlah_ubah ?? 0) > 0 && (
          <RiwayatUbah id={n.id} jenis={jenis} namaPengguna={(email) => pengguna?.find((p) => p.email === email)?.nama ?? email} />
        )}
        <Link to={`/nota/baru?jenis=${jenis}`} className={kelasTombol('teks', 'self-center')}>
          Tulis nota baru
        </Link>
      </div>

      <LihatPenuh buka={penuh} judul={`${dok.judul} ${n.nomor}`} onTutup={() => setPenuh(false)}>
        {kertas}
      </LihatPenuh>
      {createPortal(<div id="kertas-cetak">{kertas}</div>, document.body)}
      {owner && (
        <DialogBatal
          n={n}
          buka={bukaBatal}
          onTutup={() => setBukaBatal(false)}
          onBerhasil={() => {
            setBukaBatal(false)
            pesan.sukses('Nota dibatalkan. Stok dan uang sudah dikembalikan.')
          }}
        />
      )}
    </div>
  )
}

function InfoNota({ n, pencatat, owner, namaPengguna }: { n: Nota; pencatat: string; owner: boolean; namaPengguna: (email: string) => string }) {
  const jenis = n.jenis as keyof typeof NAMA_JENIS
  const baris: [string, ReactNode][] = [['Waktu', tanggalJamNota(n.tanggal)]]
  if (n.penjual) baris.push(['Penjual', n.penjual.nama])
  if (n.pembeli) baris.push(['Pembeli', n.pembeli.nama])
  baris.push(['Pembayaran', n.pembayaran === 'transfer' ? 'Transfer' : 'Tunai'])
  baris.push(['Dicatat oleh', pencatat])
  if ((n.jumlah_ubah ?? 0) > 0 && n.diubah_pada)
    baris.push([
      'Diubah',
      `${n.jumlah_ubah > 1 ? `${n.jumlah_ubah}× · terakhir ` : ''}${tanggalJamNota(n.diubah_pada)}${n.diubah_oleh ? ` oleh ${namaPengguna(n.diubah_oleh)}` : ''}`,
    ])
  baris.push(['Berat bersih', `${angkaKg(n.total_berat)} kg`])
  // DP, potongan saldo & "Belum lunas" (0015): kas menghitung uang saat nota; sisa (total − saldo − uang
  // saat nota − pelunasan) belum lunas sampai dilunasi (lib/sisa.ts). Nota batal: seperti saat nota dibuat.
  const sisi = sisiSisa(n, n.pelunasan)
  const dp = (pihak: PihakSisa, nilai: number, total: number, potong: number, belum: boolean) => {
    if (nilai <= 0 && potong <= 0 && !belum) return
    const arah = ARAH_PIHAK[pihak]
    const s = sisi.find((x) => x.pihak === pihak)
    if (potong > 0) baris.push([`Potong ${NAMA_SALDO[pihak].toLowerCase()}`, rupiah(potong)])
    if (potong > 0 || belum) baris.push([`Dibayar ${arah} saat nota`, rupiah(bayarTunai(total, potong, nilai, belum))])
    else baris.push([`DP ${arah}`, rupiah(nilai)])
    if (!s) {
      const sisaAwal = total - potong - bayarTunai(total, potong, nilai, belum)
      baris.push([`Sisa ${arah}`, sisaAwal > 0 ? rupiah(sisaAwal) : <span className="text-hijau">Lunas</span>])
    } else {
      if (s.dilunasi > 0) baris.push([`Pelunasan ${arah}`, rupiah(s.dilunasi)])
      baris.push([`Sisa ${arah}`, s.sisa > 0 ? rupiah(s.sisa) : <span className="text-hijau">Lunas</span>])
    }
  }
  if (jenis === 'langsung') {
    baris.push(['Tagih ke pembeli', rupiah(n.total)])
    dp('pembeli', n.dp, n.total, n.potong_saldo, n.belum_lunas)
    baris.push(['Bayar ke penjual', rupiah(n.total_beli)])
    dp('penjual', n.dp_beli, n.total_beli, n.potong_saldo_beli, n.belum_lunas_beli)
    if (owner) baris.push(['Untung', <span className="text-hijau">{rupiah(n.untung)}</span>])
  } else {
    baris.push(['Total', rupiah(n.total)])
    dp(jenis === 'beli' ? 'penjual' : 'pembeli', n.dp, n.total, n.potong_saldo, n.belum_lunas)
  }
  if (n.catatan) baris.push(['Catatan', n.catatan])
  const belumLunas = sisi.some((s) => s.sisa > 0)
  const lunas = n.status !== 'batal' && !belumLunas

  return (
    <section aria-label="Ringkasan nota" className="flex flex-col gap-3 rounded-kartu border border-garis bg-putih p-4 shadow-tipis">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col">
          <span className="text-[13px] font-semibold text-teks-2">{NAMA_JENIS[jenis]}</span>
          <span className="text-[22px] leading-tight font-extrabold text-emas-tua">{n.nomor}</span>
        </div>
        <span className="flex flex-wrap gap-1">
          {n.status === 'batal' ? <Badge varian="merah">Dibatalkan</Badge> : <Badge varian="hijau">Tersimpan</Badge>}
          {(n.jumlah_ubah ?? 0) > 0 && <Badge varian="abu">Diubah</Badge>}
          {belumLunas && <TandaBelumLunas tanggal={n.tanggal} />}
          {lunas && <TandaLunas varian="tegas" />}
        </span>
      </div>
      <dl className="m-0 grid grid-cols-[fit-content(55%)_1fr] gap-x-4 gap-y-1.5 text-[14px]">
        {baris.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-teks-2">{k}</dt>
            <dd className="m-0 text-right font-bold wrap-anywhere tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      {n.status === 'batal' && (
        <Pesan varian="galat">
          Dibatalkan{n.dibatalkan_pada ? ` ${tanggalJamNota(n.dibatalkan_pada)}` : ''}. Alasan: {n.alasan_batal}. Stok dan uang sudah
          dikembalikan.
        </Pesan>
      )}
    </section>
  )
}

const JUDUL_PELUNASAN: Record<PihakSisa, string> = {
  pembeli: 'Terima pelunasan dari pembeli',
  penjual: 'Bayar pelunasan ke penjual',
}

/**
 * Pelunasan (0012; nota belum lunas 0015): sisa tiap pihak, riwayat pelunasan, tombol catat
 * (owner & admin), hapus pelunasan yang salah (owner). Hanya untuk nota aktif yang tidak lunas saat nota.
 */
function PelunasanNota({ n, owner, namaPengguna }: { n: Nota; owner: boolean; namaPengguna: (email: string) => string }) {
  const hapus = useHapusPelunasan()
  const pesan = usePesan()
  const [catat, setCatat] = useState<SisiSisa | null>(null)
  const [akanHapus, setAkanHapus] = useState<Pelunasan | null>(null)
  const sisi = sisiSisa(n, n.pelunasan)
  if (sisi.length === 0) return null

  return (
    <section aria-labelledby="judul-pelunasan" className="flex flex-col gap-2 rounded-kartu border border-garis bg-putih p-4 shadow-tipis">
      <h2 id="judul-pelunasan" className="m-0 text-[15px] font-extrabold">
        Pelunasan
      </h2>
      <p className="m-0 text-[12px] text-teks-2">
        Sisa yang dibayar belakangan masuk/keluar kas pada tanggal pelunasan; yang dibayar dari saldo tidak mengubah kas. Setelah lunas, nota (pratinjau, print, PDF) mendapat cap LUNAS.
      </p>
      {sisi.map((s) => {
        const riwayat = n.pelunasan.filter((p) => p.pihak === s.pihak)
        return (
          <div key={s.pihak} className="flex flex-col gap-1.5 border-t border-garis pt-2.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[14px] font-semibold">Sisa {ARAH_PIHAK[s.pihak]}</span>
              {s.sisa > 0 ? (
                <span className="shrink-0 text-[16px] font-extrabold tabular-nums">{rupiah(s.sisa)}</span>
              ) : (
                <TandaLunas />
              )}
            </div>
            {riwayat.length > 0 && (
              <ul className="m-0 flex list-none flex-col p-0" aria-label={`Riwayat pelunasan ${ARAH_PIHAK[s.pihak]}`}>
                {riwayat.map((p) => (
                  <li key={p.id} className="flex items-center gap-2 border-t border-garis py-1.5">
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-[14px] font-bold tabular-nums">
                        {tanggalHariBulan(`${p.tanggal}T12:00:00+07:00`)} · {rupiah(p.jumlah)}
                        {p.dari_saldo ? ' · dari saldo' : ''}
                      </span>
                      <span className="truncate text-[12px] text-teks-2">
                        {[p.keterangan, `dicatat ${namaPengguna(p.dibuat_oleh)}`].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    {owner && (
                      <Tombol varian="teks" onClick={() => setAkanHapus(p)} aria-label={`Hapus pelunasan ${rupiah(p.jumlah)}`}>
                        Hapus
                      </Tombol>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {s.sisa > 0 && (
              <Tombol varian="kedua" onClick={() => setCatat(s)}>
                {JUDUL_PELUNASAN[s.pihak]}
              </Tombol>
            )}
          </div>
        )
      })}
      {pesan.tampil}

      <FormPelunasan
        n={n}
        sisi={catat}
        onTutup={() => setCatat(null)}
        onTersimpan={(teks) => {
          setCatat(null)
          pesan.sukses(teks)
        }}
      />
      <ConfirmDialog
        buka={akanHapus != null}
        judul="Hapus pelunasan ini?"
        isi={
          akanHapus && (
            <p className="m-0">
              Pelunasan {ARAH_PIHAK[akanHapus.pihak as PihakSisa]} {rupiah(akanHapus.jumlah)} · {tanggalPanjangDari(akanHapus.tanggal)}. Sisa nota
              bertambah lagi dan {akanHapus.dari_saldo ? 'saldo customer dikembalikan' : 'kas dikembalikan'}.
            </p>
          )
        }
        teksYa={hapus.isPending ? 'Menghapus…' : 'Ya, hapus'}
        bahaya
        sibuk={hapus.isPending}
        onBatal={() => setAkanHapus(null)}
        onYa={() =>
          akanHapus &&
          hapus.mutate(akanHapus.id, {
            onSuccess: () => pesan.sukses('Pelunasan dihapus.'),
            onError: (e) => pesan.galat(pesanGalatData(e)),
            onSettled: () => setAkanHapus(null),
          })
        }
      />
    </section>
  )
}

function FormPelunasan({
  n,
  sisi,
  onTutup,
  onTersimpan,
}: {
  n: Nota
  /** Pihak yang dilunasi; null = dialog tertutup */
  sisi: SisiSisa | null
  onTutup: () => void
  onTersimpan: (teks: string) => void
}) {
  const simpan = useSimpanPelunasan()
  const daftarSaldo = useSaldoCustomer().data
  const hariIni = hariIniJakarta()
  const tanggalNota = hariIniJakarta(new Date(n.tanggal))
  const [untuk, setUntuk] = useState<SisiSisa | null>(null)
  const [jumlah, setJumlah] = useState<number | null>(null)
  const [tanggal, setTanggal] = useState(hariIni)
  const [keterangan, setKeterangan] = useState('')
  const [dariSaldo, setDariSaldo] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)

  // Dialog dibuka untuk pihak lain: isi ulang, jumlah awal = seluruh sisa, bayar dengan uang.
  if (sisi !== untuk) {
    setUntuk(sisi)
    if (sisi) {
      setJumlah(sisi.sisa)
      setTanggal(hariIni)
      setKeterangan('')
      setDariSaldo(false)
      setGalat(null)
    }
  }

  const sisa = untuk?.sisa ?? 0
  const customerId = untuk?.pihak === 'penjual' ? n.penjual_id : n.pembeli_id
  const saldo = untuk ? saldoDari(daftarSaldo, customerId, untuk.pihak) : 0
  const lebih = jumlah != null && jumlah > sisa
  const saldoKurang = dariSaldo && jumlah != null && jumlah > saldo
  const tanggalSah = /^\d{4}-\d{2}-\d{2}$/.test(tanggal) && tanggal <= hariIni && tanggal >= tanggalNota
  const bisa = untuk != null && cekPelunasan(jumlah, sisa) == null && tanggalSah && !saldoKurang
  const nama = untuk?.pihak === 'penjual' ? n.penjual?.nama : n.pembeli?.nama

  function pilihSumber(saldoDipakai: boolean) {
    setDariSaldo(saldoDipakai)
    setJumlah(saldoDipakai ? Math.min(sisa, saldo) : sisa)
  }

  return (
    <ConfirmDialog
      buka={sisi != null}
      judul={untuk ? JUDUL_PELUNASAN[untuk.pihak] : 'Pelunasan'}
      teksYa={simpan.isPending ? 'Menyimpan…' : 'Simpan'}
      yaNonaktif={!bisa}
      sibuk={simpan.isPending}
      onBatal={onTutup}
      onYa={() => {
        if (!bisa || !untuk || jumlah == null) return
        setGalat(null)
        simpan.mutate(
          { nota_id: n.id, pihak: untuk.pihak, jumlah, tanggal, keterangan: keterangan.trim() || null, dari_saldo: dariSaldo },
          {
            onSuccess: () =>
              onTersimpan(
                `Pelunasan ${rupiah(jumlah)} ${ARAH_PIHAK[untuk.pihak]}${dariSaldo ? ' (dari saldo)' : ''} tercatat. ${
                  jumlah === sisa ? 'Sisa sudah lunas.' : `Sisa tinggal ${rupiah(sisa - jumlah)}.`
                }`,
              ),
            onError: (e) => setGalat(pesanGalatData(e)),
          },
        )
      }}
      isi={
        <>
          <p className="m-0">
            {n.nomor}
            {nama ? ` · ${nama}` : ''}. Sisa saat ini <strong className="text-teks tabular-nums">{rupiah(sisa)}</strong>.
          </p>
          {untuk && saldo > 0 && (
            <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
              <legend className="mb-1.5 p-0 text-[13px] font-semibold text-teks-2">Dibayar dengan</legend>
              <div className="grid grid-cols-2 gap-2">
                {([false, true] as const).map((x) => (
                  <label
                    key={String(x)}
                    className="flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-tombol border border-garis-2 bg-putih px-2 py-1 text-center text-[14px] font-bold text-teks has-checked:border-emas has-checked:bg-emas-gradasi has-checked:text-hitam has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-emas-tua"
                  >
                    <input type="radio" name="pelunasan-sumber" checked={dariSaldo === x} onChange={() => pilihSumber(x)} className="sr-only" />
                    {x ? 'Saldo' : 'Uang (kas)'}
                    {x && <span className="text-[12px] font-semibold tabular-nums">{rupiah(saldo)}</span>}
                  </label>
                ))}
              </div>
              {dariSaldo && <span className="text-[12px] text-teks-2">Dipotong dari {NAMA_SALDO[untuk.pihak].toLowerCase()}; kas tidak berubah.</span>}
            </fieldset>
          )}
          <AngkaInput
            id="pelunasan-jumlah"
            label="Jumlah dibayar"
            jenis="rp"
            nilai={jumlah}
            onUbah={setJumlah}
            keterangan={
              lebih ? (
                <span className="text-[12px] font-semibold text-merah">Lebih dari sisa ({rupiah(sisa)})</span>
              ) : saldoKurang && untuk ? (
                <span className="text-[12px] font-semibold text-merah">
                  {pesanSaldoKurang(untuk.pihak)} (saldo {rupiah(saldo)})
                </span>
              ) : jumlah != null && jumlah > 0 ? (
                <span className="text-[12px] text-teks-2 tabular-nums">
                  {jumlah === sisa ? 'Lunas setelah disimpan' : `Sisa setelah ini ${rupiah(sisa - jumlah)}`}
                </span>
              ) : null
            }
          />
          <Isian
            id="pelunasan-tanggal"
            label="Tanggal dibayar"
            type="date"
            value={tanggal}
            min={tanggalNota}
            max={hariIni}
            onChange={(e) => setTanggal(e.target.value)}
          />
          <Isian
            id="pelunasan-keterangan"
            label="Keterangan (boleh kosong)"
            maxLength={100}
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

/** Kertas A4 ukuran penuh (lebar 794 px = A4 pada 96 dpi); di HP bisa digeser & diperbesar. */
function LihatPenuh({ buka, judul, onTutup, children }: { buka: boolean; judul: string; onTutup: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (buka && !d.open) d.showModal()
    if (!buka && d.open) d.close()
  }, [buka])
  return (
    <dialog
      ref={ref}
      aria-label={judul}
      onCancel={(e) => {
        e.preventDefault()
        onTutup()
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none border-0 bg-hitam/90 p-0 backdrop:bg-hitam/60"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-hitam px-4 py-2">
        <span className="truncate text-[15px] font-bold text-putih">{judul}</span>
        <button
          type="button"
          onClick={onTutup}
          className="flex min-h-11 shrink-0 cursor-pointer items-center gap-1 rounded-tombol border-0 bg-putih px-4 font-sans text-[15px] font-bold text-hitam"
        >
          <Ikon nama="kembali" ukuran={18} tebal={2} /> Tutup
        </button>
      </div>
      <div className="overflow-auto p-4">
        <div className="mx-auto w-[794px]">{children}</div>
      </div>
    </dialog>
  )
}

function DialogBatal({ n, buka, onTutup, onBerhasil }: { n: Nota; buka: boolean; onTutup: () => void; onBerhasil: () => void }) {
  const batal = useBatalNota()
  const barang = useBarang().data ?? []
  const [alasan, setAlasan] = useState('')
  const [galat, setGalat] = useState<string | null>(null)
  // Yang dikembalikan: stok (beli → keluar lagi, jual → masuk lagi), uang yang sudah dibayar, saldo customer.
  const stok = perubahanStok(n.jenis, barisDariItem(n.nota_item), [], barang)
  const berkurang = teksStokBerkurang(stok)
  const kembali = kembaliBatal(n, n.pelunasan)

  return (
    <ConfirmDialog
      buka={buka}
      judul={`Batalkan ${n.nomor}?`}
      teksYa={batal.isPending ? 'Membatalkan…' : 'Batalkan nota'}
      teksBatal="Kembali"
      bahaya
      sibuk={batal.isPending}
      yaNonaktif={alasan.trim() === ''}
      onBatal={() => {
        setGalat(null)
        onTutup()
      }}
      onYa={() => {
        setGalat(null)
        batal.mutate(
          { id: n.id, alasan: alasan.trim() },
          {
            onSuccess: () => {
              setAlasan('')
              onBerhasil()
            },
            onError: (g) => setGalat(pesanGalatData(g)),
          },
        )
      }}
      isi={
        <>
          <p className="m-0">
            Stok dan uang dikembalikan seperti sebelum nota ini. Nota tetap tersimpan dengan cap{' '}
            <strong className="text-merah">DIBATALKAN</strong> dan tidak bisa diaktifkan lagi.
          </p>
          {stok.length > 0 ? (
            <div className="flex flex-col gap-1.5">
              {berkurang ? (
                <p className="m-0 font-bold text-merah">{berkurang} Yakin mengurangi stok?</p>
              ) : (
                <span className="text-[13px] font-semibold">Stok kembali ke gudang:</span>
              )}
              <PerubahanStok data={stok} label="Stok yang dikembalikan" />
            </div>
          ) : (
            n.jenis === 'langsung' && <p className="m-0">Transaksi langsung tidak mengubah stok gudang.</p>
          )}
          {kembali.length > 0 && (
            <ul aria-label="Uang dan saldo yang dikembalikan" className="m-0 flex list-none flex-col gap-1 p-0 text-[14px] text-teks tabular-nums">
              {kembali.flatMap((k) => [
                k.uang > 0 && (
                  <li key={`${k.pihak}-uang`}>
                    Uang <strong>{rupiah(k.uang)}</strong>{' '}
                    {k.pihak === 'pembeli' ? 'dikembalikan ke pembeli · kas berkurang' : 'dikembalikan oleh penjual · kas bertambah'}
                  </li>
                ),
                k.saldo > 0 && (
                  <li key={`${k.pihak}-saldo`}>
                    {NAMA_SALDO[k.pihak]} <strong>{rupiah(k.saldo)}</strong> dikembalikan
                  </li>
                ),
              ])}
            </ul>
          )}
          <IsianPanjang
            id="alasan-batal"
            label="Alasan batal (wajib)"
            rows={2}
            maxLength={200}
            value={alasan}
            onChange={(e) => {
              setGalat(null)
              setAlasan(e.target.value)
            }}
          />
          {galat && <Pesan varian="galat">{galat}</Pesan>}
        </>
      }
    />
  )
}

/** Tombol "Ubah nota" (owner & admin) selama belum ada aksi lain; selain itu alasan tidak bisa diubah. */
function TombolUbah({ id, cek }: { id: number; cek: ReturnType<typeof useCekUbahNota> }) {
  if (cek.isPending || cek.isError) return null
  if (cek.data == null)
    return (
      <Link to={`/nota/${id}/ubah`} className={kelasTombol('kedua')}>
        Ubah nota
      </Link>
    )
  return (
    <p className="m-0 rounded-tombol border border-garis bg-putih px-3 py-2.5 text-[13px] text-teks-2">
      <strong className="text-teks">Nota tidak bisa diubah lagi.</strong> {cek.data}
    </p>
  )
}

const ARAH_BAYAR = { pembeli: 'dari pembeli', penjual: 'ke penjual' } as const

/** Ringkas bayar isi lama: "Lunas", "Belum lunas · dibayar Rp 0", "Potong saldo Rp …" */
function ringkasBayarLama(tagihan: number, potong: number, dp: number, belum: boolean): string {
  const bagian: string[] = []
  if (potong > 0) bagian.push(`potong saldo ${rupiah(potong)}`)
  const tunai = bayarTunai(tagihan, potong, dp, belum)
  const sisa = tagihan - potong - tunai
  bagian.push(sisa > 0 ? `dibayar ${rupiah(tunai)}, sisa ${rupiah(sisa)}` : 'lunas')
  return bagian.join(' · ')
}

/** Owner: isi nota sebelum setiap perubahan (tabel nota_ubah), terbaru di atas. */
function RiwayatUbah({ id, jenis, namaPengguna }: { id: number; jenis: string; namaPengguna: (email: string) => string }) {
  const riwayat = useRiwayatUbah(id, true)
  const langsung = jenis === 'langsung'
  return (
    <details className="group rounded-kartu border border-garis bg-putih px-4 shadow-tipis">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 font-bold [&::-webkit-details-marker]:hidden">
        Isi sebelum diubah
        <span className="text-[12px] font-semibold text-teks-2">khusus owner</span>
        <Ikon nama="turun" ukuran={18} className="ml-auto shrink-0 text-teks-2 transition-transform group-open:rotate-180" />
      </summary>
      <div className="flex flex-col gap-3 pb-4">
        {riwayat.isPending ? (
          <p role="status" className="m-0 text-[13px] text-teks-2">
            Memuat…
          </p>
        ) : riwayat.isError ? (
          <Pesan varian="galat">Riwayat gagal dimuat. Coba lagi.</Pesan>
        ) : (
          riwayat.data.map((r) => {
            const x: IsiLamaNota = r.sebelum
            const pihak = [x.penjual && `Penjual ${x.penjual}`, x.pembeli && `Pembeli ${x.pembeli}`].filter(Boolean).join(' → ')
            return (
              <div key={r.id} className="flex flex-col gap-1.5 border-t border-garis pt-2.5">
                <span className="text-[12px] text-teks-2">
                  Sebelum perubahan ke-{r.ke} · {tanggalJamNota(r.diubah_pada)} · oleh {namaPengguna(r.diubah_oleh)}
                </span>
                <span className="text-[14px] font-bold">{pihak}</span>
                <ul className="m-0 flex list-none flex-col gap-0.5 p-0 text-[13px] tabular-nums">
                  {x.items.map((i, k) => (
                    <li key={k} className="flex justify-between gap-3">
                      <span className="min-w-0">
                        <strong>{i.barang}</strong>{' '}
                        <span className="text-teks-2">
                          {angkaKg(i.kotor_kg)}
                          {i.potongan_kg > 0 ? ` − ${angkaKg(i.potongan_kg)}` : ''} = {angkaKg(i.bersih_kg)} kg ×{' '}
                          {langsung ? `${angka(i.harga_beli ?? 0)} → ${angka(i.harga)}` : angka(i.harga)}
                        </span>
                      </span>
                      <span className="shrink-0 font-semibold">{angka(i.jumlah)}</span>
                    </li>
                  ))}
                </ul>
                <span className="text-[13px] tabular-nums">
                  Total <strong>{rupiah(x.total)}</strong> · {angkaKg(x.total_berat)} kg ·{' '}
                  {ringkasBayarLama(x.total, x.potong_saldo, x.dp, x.belum_lunas)}
                  {langsung && (
                    <>
                      {' '}
                      · {ARAH_BAYAR.penjual} {rupiah(x.total_beli)}: {ringkasBayarLama(x.total_beli, x.potong_saldo_beli, x.dp_beli, x.belum_lunas_beli)}
                    </>
                  )}
                </span>
                <span className="text-[12px] text-teks-2">
                  {x.pembayaran === 'transfer' ? 'Transfer' : 'Tunai'}
                  {x.catatan ? ` · Catatan: ${x.catatan}` : ''}
                </span>
              </div>
            )
          })
        )}
      </div>
    </details>
  )
}
