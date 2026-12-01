import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link, useParams } from 'react-router'
import { Badge } from '../components/Badge'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { DataTerisi } from '../components/DataTerisi'
import { EmptyState } from '../components/EmptyState'
import { Ikon } from '../components/Ikon'
import { IsianPanjang } from '../components/Isian'
import { IsiHalaman } from '../components/IsiHalaman'
import { KertasA4 } from '../components/KertasA4'
import { PageHeader } from '../components/PageHeader'
import { Pesan, usePesan } from '../components/Pesan'
import { SegmentedTabs } from '../components/SegmentedTabs'
import { Tombol, kelasTombol } from '../components/Tombol'
import { useBatalNota, useNota } from '../hooks/queries/nota'
import { usePengaturan } from '../hooks/queries/pengaturan'
import { usePengguna } from '../hooks/queries/pengguna'
import { useAkun } from '../hooks/usePeran'
import { dokumenNota, type NotaTersimpan, type SisiNota } from '../lib/dokumenNota'
import { angkaKg, rupiah } from '../lib/format'
import { pesanGalatData } from '../lib/galatData'
import { bisaBagikanFile, unduhFile, urlWa } from '../lib/pdf/bagikan'
import type { DataUsaha } from '../lib/pdf/notaPdf'
import { tanggalJamNota } from '../lib/tanggal'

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
        sub={n && jenis ? `${n.nomor} · ${batal ? 'dibatalkan, stok sudah dikembalikan' : KET_STOK[jenis]}` : undefined}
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

  const jenis = n.jenis as keyof typeof NAMA_JENIS
  const langsung = jenis === 'langsung'
  const batal = n.status === 'batal'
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
    const lewatBagikan = bisaBagikanFile()
    // Desktop: buka jendela WhatsApp sekarang (masih dalam ketukan) supaya tidak diblokir browser.
    const jendela = lewatBagikan ? null : window.open('', '_blank')
    setSibuk('wa')
    try {
      const file = await buatPdf()
      if (lewatBagikan) {
        try {
          await navigator.share({ files: [file], title: file.name, text: dok.teksBagikan })
        } catch (e) {
          if ((e as Error).name !== 'AbortError') throw e
        }
      } else {
        unduhFile(file)
        const url = urlWa(dok.teksBagikan, dok.noHp)
        if (jendela) jendela.location.href = url
        else window.open(url, '_blank', 'noopener')
        pesan.sukses(`${file.name} sudah diunduh. Lampirkan file itu di WhatsApp yang terbuka.`)
      }
    } catch {
      jendela?.close()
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
    <div className="grid items-start gap-4 tablet:grid-cols-[minmax(0,1fr)_300px] desktop:grid-cols-[minmax(0,620px)_minmax(0,360px)] desktop:gap-6">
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
          {kertas}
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

        <InfoNota n={n} pencatat={pencatat} owner={owner} />

        {owner && !batal && (
          <Tombol varian="garisMerah" onClick={() => setBukaBatal(true)}>
            Batalkan nota
          </Tombol>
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
            pesan.sukses('Nota dibatalkan. Stok sudah dikembalikan.')
          }}
        />
      )}
    </div>
  )
}

function InfoNota({ n, pencatat, owner }: { n: Nota; pencatat: string; owner: boolean }) {
  const jenis = n.jenis as keyof typeof NAMA_JENIS
  const baris: [string, ReactNode][] = [['Waktu', tanggalJamNota(n.tanggal)]]
  if (n.penjual) baris.push(['Penjual', n.penjual.nama])
  if (n.pembeli) baris.push(['Pembeli', n.pembeli.nama])
  baris.push(['Pembayaran', n.pembayaran === 'transfer' ? 'Transfer' : 'Tunai'])
  baris.push(['Dicatat oleh', pencatat])
  baris.push(['Berat bersih', `${angkaKg(n.total_berat)} kg`])
  if (jenis === 'langsung') {
    baris.push(['Tagih ke pembeli', rupiah(n.total)], ['Bayar ke penjual', rupiah(n.total_beli)])
    if (owner) baris.push(['Untung', <span className="text-hijau">{rupiah(n.untung)}</span>])
  } else baris.push(['Total', rupiah(n.total)])
  if (n.catatan) baris.push(['Catatan', n.catatan])

  return (
    <section aria-label="Ringkasan nota" className="flex flex-col gap-3 rounded-kartu border border-garis bg-putih p-4 shadow-tipis">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col">
          <span className="text-[13px] font-semibold text-teks-2">{NAMA_JENIS[jenis]}</span>
          <span className="text-[22px] leading-tight font-extrabold text-emas-tua">{n.nomor}</span>
        </div>
        {n.status === 'batal' ? <Badge varian="merah">Dibatalkan</Badge> : <Badge varian="hijau">Tersimpan</Badge>}
      </div>
      <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[14px]">
        {baris.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-teks-2">{k}</dt>
            <dd className="m-0 text-right font-bold wrap-anywhere tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      {n.status === 'batal' && (
        <Pesan varian="galat">
          Dibatalkan{n.dibatalkan_pada ? ` ${tanggalJamNota(n.dibatalkan_pada)}` : ''}. Alasan: {n.alasan_batal}
        </Pesan>
      )}
    </section>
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
  const [alasan, setAlasan] = useState('')
  const [galat, setGalat] = useState<string | null>(null)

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
            Stok dikembalikan seperti sebelum nota ini. Nota tetap tersimpan dengan cap <strong className="text-merah">DIBATALKAN</strong> dan
            tidak bisa diaktifkan lagi.
          </p>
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
