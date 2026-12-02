import { useState, type FormEvent } from 'react'
import { Badge } from '../../components/Badge'
import { DataTerisi } from '../../components/DataTerisi'
import { Ikon } from '../../components/Ikon'
import { Isian } from '../../components/Isian'
import { TitikLogam } from '../../components/TitikLogam'
import { usePesan } from '../../components/Pesan'
import { Tombol } from '../../components/Tombol'
import {
  useBarang,
  useSusunUlangBarang,
  useTambahBarang,
  useUbahBarang,
  type Barang,
} from '../../hooks/queries/barang'
import { pesanGalatData } from '../../lib/galatData'
import { NAMA_LOGAM_KEMBAR, PilihWarna } from '../../components/PilihWarna'
import { HalamanPengaturan } from './HalamanPengaturan'

/** Jenis logam (owner): tambah, ubah nama & warna, urutan, nonaktifkan (SPEC 7). */
export function PengaturanLogam() {
  const barang = useBarang()
  return (
    <HalamanPengaturan
      judul="Jenis logam"
      keterangan="Urutan di sini dipakai di nota dan Beranda. Logam nonaktif tidak muncul di nota baru; stoknya tetap tercatat."
    >
      <DataTerisi query={barang}>{(semua) => <DaftarLogam barang={semua} />}</DataTerisi>
    </HalamanPengaturan>
  )
}

function DaftarLogam({ barang }: { barang: Barang[] }) {
  const susun = useSusunUlangBarang()
  const [buka, setBuka] = useState<number | null>(null)
  const pesan = usePesan()

  function geser(i: number, arah: -1 | 1) {
    const baru = [...barang]
    ;[baru[i], baru[i + arah]] = [baru[i + arah], baru[i]]
    pesan.atur(null)
    susun.mutate(baru, { onError: (g) => pesan.galat(pesanGalatData(g)) })
  }

  const urutanBaru = barang.reduce((m, b) => Math.max(m, b.urutan), 0) + 1

  return (
    <div className="flex flex-col gap-4">
      {barang.length === 0 && <p className="m-0 text-[14px] text-teks-2">Belum ada jenis logam. Tambahkan di bawah ini.</p>}
      <ul className="m-0 flex list-none flex-col divide-y divide-garis p-0">
        {barang.map((b, i) => (
          <li key={b.id} className="flex flex-col gap-3 py-1.5">
            <div className="flex items-center gap-1">
              <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                <TitikLogam warna={b.warna} />
                <span className="text-[15px] font-bold text-teks">{b.nama}</span>
                {!b.aktif && <Badge varian="abu">Nonaktif</Badge>}
              </span>
              <TombolIkon ikon="naik" label={`Naikkan ${b.nama}`} disabled={i === 0 || susun.isPending} onClick={() => geser(i, -1)} />
              <TombolIkon
                ikon="turun"
                label={`Turunkan ${b.nama}`}
                disabled={i === barang.length - 1 || susun.isPending}
                onClick={() => geser(i, 1)}
              />
              <Tombol varian="teks" aria-expanded={buka === b.id} onClick={() => setBuka(buka === b.id ? null : b.id)}>
                {buka === b.id ? 'Tutup' : 'Ubah'}
              </Tombol>
            </div>
            {buka === b.id && <FormUbahLogam b={b} tutup={() => setBuka(null)} />}
          </li>
        ))}
      </ul>
      {pesan.tampil}
      <FormTambahLogam urutan={urutanBaru} />
    </div>
  )
}

function TombolIkon({ ikon, label, ...props }: { ikon: 'naik' | 'turun'; label: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-tombol border-0 bg-transparent text-teks-2 hover:bg-latar disabled:cursor-not-allowed disabled:opacity-30"
      {...props}
    >
      <Ikon nama={ikon} ukuran={20} tebal={2} />
    </button>
  )
}


function FormUbahLogam({ b, tutup }: { b: Barang; tutup: () => void }) {
  const [nama, setNama] = useState(b.nama)
  const [warna, setWarna] = useState(b.warna)
  const ubah = useUbahBarang()
  const pesan = usePesan()

  function kirim(e: FormEvent) {
    e.preventDefault()
    const n = nama.trim()
    if (!n) {
      pesan.galat('Nama logam wajib diisi.')
      return
    }
    ubah.mutate(
      { id: b.id, nama: n, warna },
      { onSuccess: tutup, onError: (g) => pesan.galat(pesanGalatData(g, NAMA_LOGAM_KEMBAR)) },
    )
  }

  function aktifkan(aktif: boolean) {
    pesan.atur(null)
    ubah.mutate({ id: b.id, aktif }, { onSuccess: tutup, onError: (g) => pesan.galat(pesanGalatData(g)) })
  }

  return (
    <form onSubmit={kirim} className="flex flex-col gap-3 rounded-tombol bg-latar p-3">
      <Isian id={`nama-logam-${b.id}`} label="Nama" required maxLength={40} value={nama} onChange={(e) => setNama(e.target.value)} />
      <PilihWarna id={`warna-logam-${b.id}`} nilai={warna} onUbah={setWarna} />
      {pesan.tampil}
      <div className="grid grid-cols-2 gap-2">
        <Tombol type="submit" disabled={ubah.isPending}>
          Simpan
        </Tombol>
        <Tombol varian="kedua" disabled={ubah.isPending} onClick={() => aktifkan(!b.aktif)}>
          {b.aktif ? 'Nonaktifkan' : 'Aktifkan'}
        </Tombol>
      </div>
    </form>
  )
}

function FormTambahLogam({ urutan }: { urutan: number }) {
  const [nama, setNama] = useState('')
  const [warna, setWarna] = useState('#7C8B99')
  const tambah = useTambahBarang()
  const pesan = usePesan()

  function kirim(e: FormEvent) {
    e.preventDefault()
    const n = nama.trim()
    if (!n) {
      pesan.galat('Nama logam wajib diisi.')
      return
    }
    tambah.mutate(
      { nama: n, warna, urutan },
      {
        onSuccess: () => {
          setNama('')
          pesan.sukses(`${n} ditambahkan.`)
        },
        onError: (g) => pesan.galat(pesanGalatData(g, NAMA_LOGAM_KEMBAR)),
      },
    )
  }

  return (
    <form onSubmit={kirim} className="flex flex-col gap-3 border-t border-garis pt-4">
      <p className="m-0 text-[15px] font-bold text-teks">Tambah jenis logam</p>
      <Isian
        id="nama-logam-baru"
        label="Nama logam"
        placeholder="Contoh: Timah"
        maxLength={40}
        value={nama}
        onChange={(e) => {
          pesan.atur(null)
          setNama(e.target.value)
        }}
      />
      <PilihWarna id="warna-logam-baru" nilai={warna} onUbah={setWarna} />
      {pesan.tampil}
      <Tombol type="submit" varian="kedua" disabled={tambah.isPending}>
        {tambah.isPending ? 'Menambah…' : 'Tambah logam'}
      </Tombol>
    </form>
  )
}
