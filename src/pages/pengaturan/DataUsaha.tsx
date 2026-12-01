import { useRef, useState, type FormEvent } from 'react'
import { DataTerisi } from '../../components/DataTerisi'
import { Isian, IsianPanjang } from '../../components/Isian'
import { Logo } from '../../components/Logo'
import { Pesan, usePesan } from '../../components/Pesan'
import { Tombol } from '../../components/Tombol'
import {
  useGantiLogo,
  usePakaiLogoBawaan,
  usePengaturan,
  useUbahPengaturan,
  type Pengaturan,
} from '../../hooks/queries/pengaturan'
import { pesanGalatData } from '../../lib/galatData'
import { GalatLogo } from '../../lib/logo'
import { tanpaContoh } from '../../lib/teks'
import { HalamanPengaturan } from './HalamanPengaturan'

const TANPA_DATA = <Pesan varian="galat">Data usaha belum ada. Jalankan seed database.</Pesan>

/** /pengaturan/usaha — nama, alamat, WA, catatan kaki nota (owner). */
export function PengaturanUsaha() {
  const pengaturan = usePengaturan()
  return (
    <HalamanPengaturan judul="Data usaha" keterangan="Tampil di kop dan catatan kaki nota PDF.">
      <DataTerisi query={pengaturan}>{(p) => (p ? <FormUsaha p={p} /> : TANPA_DATA)}</DataTerisi>
    </HalamanPengaturan>
  )
}

/** /pengaturan/logo — logo usaha di menu dan nota (owner). */
export function PengaturanLogo() {
  const pengaturan = usePengaturan()
  return (
    <HalamanPengaturan judul="Logo" keterangan="Tampil di menu aplikasi dan di kop nota. PNG, JPG, atau WebP; diperkecil otomatis.">
      <DataTerisi query={pengaturan}>{(p) => (p ? <FormLogo p={p} /> : TANPA_DATA)}</DataTerisi>
    </HalamanPengaturan>
  )
}

function FormLogo({ p }: { p: Pengaturan }) {
  const ganti = useGantiLogo()
  const bawaan = usePakaiLogoBawaan()
  const pesan = usePesan()
  const masukan = useRef<HTMLInputElement>(null)
  const sibuk = ganti.isPending || bawaan.isPending

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <div className="flex size-[96px] shrink-0 items-center justify-center rounded-full bg-hitam">
          <Logo key={p.logo_url ?? 'bawaan'} ukuran={84} src={p.logo_url} />
        </div>
        <p className="m-0 text-[14px] text-teks-2">
          {p.logo_url ? 'Logo yang Anda unggah.' : 'Masih memakai logo bawaan Reyoxa Logam.'}
        </p>
      </div>
      <input
        ref={masukan}
        id="file-logo"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        aria-label="Pilih file logo"
        tabIndex={-1}
        className="sr-only"
        disabled={sibuk}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          pesan.atur(null)
          ganti.mutate(
            { file, urlLama: p.logo_url },
            {
              onSuccess: () => pesan.sukses('Logo baru tersimpan dan sudah tampil di menu.'),
              onError: (g) => pesan.galat(g instanceof GalatLogo ? g.message : pesanGalatData(g)),
            },
          )
        }}
      />
      {pesan.tampil}
      <Tombol disabled={sibuk} onClick={() => masukan.current?.click()}>
        {ganti.isPending ? 'Mengunggah…' : 'Pilih gambar logo'}
      </Tombol>
      {p.logo_url && (
        <Tombol
          varian="kedua"
          disabled={sibuk}
          onClick={() => {
            pesan.atur(null)
            bawaan.mutate(p.logo_url, {
              onSuccess: () => pesan.sukses('Kembali memakai logo bawaan.'),
              onError: (g) => pesan.galat(pesanGalatData(g)),
            })
          }}
        >
          Pakai logo bawaan
        </Tombol>
      )}
    </div>
  )
}

function FormUsaha({ p }: { p: Pengaturan }) {
  // Teks contoh dari seed ("[Alamat lengkap usaha]") ditampilkan sebagai isian kosong.
  const asal = {
    nama_usaha: p.nama_usaha,
    alamat: tanpaContoh(p.alamat),
    no_wa: tanpaContoh(p.no_wa),
    catatan_nota: p.catatan_nota,
  }
  const [isi, setIsi] = useState(asal)
  const ubah = useUbahPengaturan()
  const pesan = usePesan()

  const berubah = (Object.keys(isi) as (keyof typeof isi)[]).some((k) => isi[k] !== asal[k])
  const atur = (k: keyof typeof isi) => (e: { target: { value: string } }) => {
    pesan.atur(null)
    setIsi((s) => ({ ...s, [k]: e.target.value }))
  }

  function kirim(e: FormEvent) {
    e.preventDefault()
    const bersih = {
      nama_usaha: isi.nama_usaha.trim(),
      alamat: isi.alamat.trim(),
      no_wa: isi.no_wa.trim(),
      catatan_nota: isi.catatan_nota.trim(),
    }
    if (!bersih.nama_usaha) {
      pesan.galat('Nama usaha wajib diisi.')
      return
    }
    ubah.mutate(bersih, {
      onSuccess: () => {
        setIsi(bersih)
        pesan.sukses('Data usaha tersimpan.')
      },
      onError: (g) => pesan.galat(pesanGalatData(g)),
    })
  }

  return (
    <form onSubmit={kirim} className="flex flex-col gap-3">
      <Isian id="nama-usaha" label="Nama usaha" required maxLength={80} value={isi.nama_usaha} onChange={atur('nama_usaha')} />
      <IsianPanjang
        id="alamat-usaha"
        label="Alamat"
        rows={2}
        maxLength={200}
        placeholder="Contoh: Jl. Raya Bekasi No. 12, Bekasi"
        value={isi.alamat}
        onChange={atur('alamat')}
      />
      <Isian
        id="wa-usaha"
        label="Nomor WhatsApp"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="Contoh: 0812-3456-7890"
        maxLength={30}
        value={isi.no_wa}
        onChange={atur('no_wa')}
      />
      <IsianPanjang
        id="catatan-nota"
        label="Catatan kaki nota"
        rows={3}
        maxLength={300}
        value={isi.catatan_nota}
        onChange={atur('catatan_nota')}
      />
      {pesan.tampil}
      <Tombol type="submit" disabled={!berubah || ubah.isPending}>
        {ubah.isPending ? 'Menyimpan…' : 'Simpan'}
      </Tombol>
    </form>
  )
}
