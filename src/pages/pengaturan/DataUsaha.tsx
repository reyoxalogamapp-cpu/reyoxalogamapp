import { useRef, useState, type FormEvent } from 'react'
import { DataTerisi } from '../../components/DataTerisi'
import { Isian, IsianPanjang } from '../../components/Isian'
import { Kartu } from '../../components/Kartu'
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

/** Data usaha untuk kop nota: nama, alamat, WA, logo, catatan kaki (owner). */
export function DataUsaha() {
  const pengaturan = usePengaturan()
  return (
    <Kartu id="usaha" judul="Data usaha" keterangan="Tampil di kop dan catatan kaki nota PDF.">
      <DataTerisi query={pengaturan}>
        {(p) =>
          p ? (
            <>
              <LogoUsahaForm p={p} />
              <FormUsaha p={p} />
            </>
          ) : (
            <Pesan varian="galat">Data usaha belum ada. Jalankan seed database.</Pesan>
          )
        }
      </DataTerisi>
    </Kartu>
  )
}

function LogoUsahaForm({ p }: { p: Pengaturan }) {
  const ganti = useGantiLogo()
  const bawaan = usePakaiLogoBawaan()
  const pesan = usePesan()
  const masukan = useRef<HTMLInputElement>(null)
  const sibuk = ganti.isPending || bawaan.isPending

  return (
    <div className="flex flex-col gap-3 rounded-tombol border border-garis bg-latar p-3">
      <div className="flex items-center gap-3">
        <div className="flex size-[84px] shrink-0 items-center justify-center rounded-full bg-hitam">
          <Logo key={p.logo_url ?? 'bawaan'} ukuran={72} src={p.logo_url} />
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <p className="m-0 text-[15px] font-bold text-teks">Logo</p>
          <p className="m-0 text-[13px] text-teks-2">
            {p.logo_url ? 'Logo yang Anda unggah.' : 'Masih logo bawaan Reyoxa Logam.'} PNG, JPG, atau WebP; diperkecil
            otomatis.
          </p>
        </div>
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
      <div className="flex flex-wrap items-center gap-2">
        <Tombol varian="kedua" className="w-auto" disabled={sibuk} onClick={() => masukan.current?.click()}>
          {ganti.isPending ? 'Mengunggah…' : 'Ganti logo'}
        </Tombol>
        {p.logo_url && (
          <Tombol
            varian="teks"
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
      {pesan.tampil}
    </div>
  )
}

function FormUsaha({ p }: { p: Pengaturan }) {
  const [isi, setIsi] = useState({
    nama_usaha: p.nama_usaha,
    alamat: p.alamat,
    no_wa: p.no_wa,
    catatan_nota: p.catatan_nota,
  })
  const ubah = useUbahPengaturan()
  const pesan = usePesan()

  const berubah = (Object.keys(isi) as (keyof typeof isi)[]).some((k) => isi[k] !== p[k])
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
      <IsianPanjang id="alamat-usaha" label="Alamat" rows={2} maxLength={200} value={isi.alamat} onChange={atur('alamat')} />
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
        {ubah.isPending ? 'Menyimpan…' : 'Simpan data usaha'}
      </Tombol>
    </form>
  )
}
