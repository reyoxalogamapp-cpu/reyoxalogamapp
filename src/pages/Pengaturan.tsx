import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Badge } from '../components/Badge'
import { IsiHalaman } from '../components/IsiHalaman'
import { Logo } from '../components/Logo'
import { BarisMenu, GrupMenu } from '../components/MenuPengaturan'
import { PageHeader } from '../components/PageHeader'
import { Pesan } from '../components/Pesan'
import { useAdaTransaksi, useBarang } from '../hooks/queries/barang'
import { useCustomer } from '../hooks/queries/customer'
import { usePengaturan } from '../hooks/queries/pengaturan'
import { usePemakaianPenyimpanan } from '../hooks/queries/penyimpanan'
import { useSaldoCustomer } from '../hooks/queries/saldo'
import { usePengguna } from '../hooks/queries/pengguna'
import { useAntrean } from '../hooks/useAntrean'
import { useAkun } from '../hooks/usePeran'
import { antrean } from '../lib/antrean'
import { keluar } from '../lib/auth'
import { rupiah } from '../lib/format'
import { ukuranFile } from '../lib/penyimpanan'
import { pesanTolakKeluar } from '../lib/statusAntrean'
import { tanpaContoh } from '../lib/teks'

/**
 * Pengaturan: daftar menu berkelompok; tiap baris membuka sub-halaman.
 * Owner: semua menu. Admin: Penyimpanan foto, Customer & Saldo customer.
 */
export default function Pengaturan() {
  const owner = useAkun().peran === 'owner'
  return (
    <>
      <PageHeader judul="Pengaturan" kembali="/" />
      <IsiHalaman>
        <div className="flex w-full max-w-2xl flex-col gap-5">
          <KartuAkun />
          {owner && (
            <GrupMenu id="grup-usaha" judul="Usaha">
              <BarisUsaha />
              <BarisLogo />
              <BarisKas />
            </GrupMenu>
          )}
          {owner && (
            <GrupMenu id="grup-logam" judul="Logam & stok">
              <BarisLogam />
              <BarisStokAwal />
            </GrupMenu>
          )}
          <GrupMenu id="grup-penyimpanan" judul="Penyimpanan">
            <BarisPenyimpanan />
          </GrupMenu>
          <GrupMenu id="grup-orang" judul="Orang">
            <BarisCustomer />
            <BarisSaldo />
            {owner && <BarisPengguna />}
          </GrupMenu>
          <GrupKeluar />
        </div>
      </IsiHalaman>
    </>
  )
}

function KartuAkun() {
  const akun = useAkun()
  return (
    <section aria-label="Akun yang sedang masuk" className="flex items-center gap-3 rounded-kartu border border-garis bg-putih p-4 shadow-tipis">
      <span
        aria-hidden="true"
        className="flex size-12 shrink-0 items-center justify-center rounded-full bg-hitam text-[19px] font-extrabold text-emas-terang"
      >
        {akun.nama.trim().charAt(0).toUpperCase() || '?'}
      </span>
      <div className="flex min-w-0 flex-col">
        <p className="m-0 flex flex-wrap items-center gap-2 text-[16px] font-extrabold text-teks">
          {akun.nama} <Badge varian="emas">{akun.peran === 'owner' ? 'Owner' : 'Admin'}</Badge>
        </p>
        <p className="m-0 text-[14px] wrap-anywhere text-teks-2">{akun.email}</p>
      </div>
    </section>
  )
}

const BelumDiisi = () => <Badge varian="emas">Belum diisi</Badge>

function BarisUsaha() {
  const p = usePengaturan().data
  const lengkap = !!p && tanpaContoh(p.alamat).trim() !== '' && tanpaContoh(p.no_wa).trim() !== ''
  return <BarisMenu ikon="toko" label="Data usaha" to="/pengaturan/usaha" nilai={p ? lengkap ? p.nama_usaha : <BelumDiisi /> : null} />
}

function BarisLogo() {
  const url = usePengaturan().data?.logo_url
  return (
    <BarisMenu
      ikon="gambar"
      label="Logo"
      to="/pengaturan/logo"
      nilai={url ? <Logo key={url} ukuran={30} src={url} className="rounded-full bg-hitam" /> : 'Bawaan'}
    />
  )
}

function BarisKas() {
  const p = usePengaturan().data
  return <BarisMenu ikon="dompet" label="Kas awal & tanggal mulai" to="/pengaturan/kas" nilai={p ? rupiah(p.kas_awal) : null} />
}

function BarisLogam() {
  const barang = useBarang().data
  return (
    <BarisMenu
      ikon="logam"
      label="Jenis logam"
      to="/pengaturan/logam"
      nilai={barang ? `${barang.filter((b) => b.aktif).length} aktif` : null}
    />
  )
}

function BarisStokAwal() {
  const terkunci = useAdaTransaksi().data
  const barang = useBarang().data
  let nilai = null
  if (terkunci) nilai = 'Terkunci'
  else if (terkunci === false && barang) nilai = barang.some((b) => b.stok_kg > 0) ? 'Sudah diisi' : <BelumDiisi />
  return <BarisMenu ikon="kotak" label="Stok awal" to="/pengaturan/stok-awal" nilai={nilai} />
}

function BarisPenyimpanan() {
  const p = usePemakaianPenyimpanan().data
  let nilai: ReactNode = null
  if (p) nilai = p.status === 'aman' ? `${ukuranFile(p.terpakai)} dari ${ukuranFile(p.kuota)}` : <Badge varian="merah">{p.status === 'penuh' ? 'Penuh' : 'Hampir penuh'}</Badge>
  return <BarisMenu ikon="kamera" label="Penyimpanan foto" to="/pengaturan/penyimpanan" nilai={nilai} />
}

function BarisCustomer() {
  const customer = useCustomer().data
  return <BarisMenu ikon="orang" label="Customer" to="/pengaturan/customer" nilai={customer ? `${customer.length}` : null} />
}

function BarisSaldo() {
  const saldo = useSaldoCustomer().data
  const ada = saldo?.filter((b) => b.saldo > 0).length
  return <BarisMenu ikon="dompet" label="Saldo customer" to="/saldo" nilai={ada ? `${ada} customer` : null} />
}

function BarisPengguna() {
  const pengguna = usePengguna().data
  return <BarisMenu ikon="pengguna" label="Pengguna" to="/pengaturan/pengguna" nilai={pengguna ? `${pengguna.length}` : null} />
}

/**
 * Keluar hanya dari perangkat ini. Ditolak selama antrean perangkat belum kosong
 * (RENCANA-TABLET 3.4): nota yang belum terkirim akan terkirim atas nama akun yang masuk berikutnya.
 */
function GrupKeluar() {
  const isi = useAntrean()
  const [sedang, setSedang] = useState(false)
  const [ditolak, setDitolak] = useState(false)
  // Pesan hilang sendiri begitu antrean kosong (semua terkirim / draft dihapus).
  const pesan = ditolak ? pesanTolakKeluar(isi ?? []) : null

  async function mintaKeluar() {
    let sisa: unknown[] = []
    try {
      sisa = await antrean.daftar()
    } catch {
      // Penyimpanan perangkat tidak bisa dibaca: jangan mengunci tombol Keluar.
    }
    if (sisa.length > 0) {
      setDitolak(true)
      return
    }
    setSedang(true)
    await keluar()
  }

  return (
    <div className="flex flex-col gap-2">
      <GrupMenu id="grup-keluar">
        <BarisMenu ikon="keluar" label={sedang ? 'Keluar…' : 'Keluar'} bahaya disabled={sedang} onClick={mintaKeluar} />
      </GrupMenu>
      {pesan && (
        <Pesan varian="galat">
          {pesan} Tunggu sampai terkirim, atau buka{' '}
          <Link to="/nota" className="text-merah underline underline-offset-4">
            Daftar nota
          </Link>
          .
        </Pesan>
      )}
    </div>
  )
}
