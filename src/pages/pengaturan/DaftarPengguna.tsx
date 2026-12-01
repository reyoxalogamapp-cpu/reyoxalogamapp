import { useState, type FormEvent } from 'react'
import { Badge } from '../../components/Badge'
import { DataTerisi } from '../../components/DataTerisi'
import { Ikon } from '../../components/Ikon'
import { Isian, Pilihan } from '../../components/Isian'
import { Kartu } from '../../components/Kartu'
import { Pesan, usePesan } from '../../components/Pesan'
import { Tombol } from '../../components/Tombol'
import { usePengguna, useTambahPengguna, useUbahPengguna, type Pengguna } from '../../hooks/queries/pengguna'
import { useAkun } from '../../hooks/usePeran'
import type { Peran } from '../../lib/menu'
import { pesanGalatData } from '../../lib/galatData'

const PILIHAN_PERAN = [
  { nilai: 'admin', teks: 'Admin' },
  { nilai: 'owner', teks: 'Owner' },
]
const EMAIL_VALID = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Pengguna (owner): email yang boleh masuk, nama, peran, aktif (SPEC 7). */
export function DaftarPengguna() {
  const pengguna = usePengguna()
  return (
    <Kartu
      id="pengguna"
      judul="Pengguna"
      keterangan="Hanya email di daftar ini yang bisa masuk. Owner melihat semua menu; admin hanya Beranda, Nota, Daftar, Audit, serta harga hari ini dan customer."
    >
      <DataTerisi query={pengguna}>{(semua) => <IsiPengguna semua={semua} />}</DataTerisi>
    </Kartu>
  )
}

function IsiPengguna({ semua }: { semua: Pengguna[] }) {
  const saya = useAkun().email
  const [buka, setBuka] = useState<string | null>(null)
  return (
    <div className="flex flex-col gap-3">
      <ul className="m-0 flex list-none flex-col divide-y divide-garis p-0">
        {semua.map((p) => (
          <li key={p.email} className="flex flex-col gap-2 py-1">
            <button
              type="button"
              aria-expanded={buka === p.email}
              onClick={() => setBuka(buka === p.email ? null : p.email)}
              className="flex min-h-12 w-full cursor-pointer items-center gap-2 rounded-tombol border-0 bg-transparent px-1 text-left font-sans hover:bg-latar"
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex flex-wrap items-center gap-2 text-[15px] font-bold text-teks">
                  {p.nama}
                  {p.email === saya && <span className="text-[13px] font-semibold text-teks-2">(Anda)</span>}
                  <Badge varian="emas">{p.peran === 'owner' ? 'Owner' : 'Admin'}</Badge>
                  {!p.aktif && <Badge varian="abu">Nonaktif</Badge>}
                </span>
                <span className="text-[13px] wrap-anywhere text-teks-2">{p.email}</span>
              </span>
              <Ikon nama={buka === p.email ? 'naik' : 'turun'} ukuran={18} className="shrink-0 text-teks-2" />
            </button>
            {buka === p.email && <FormUbahPengguna p={p} diriSendiri={p.email === saya} tutup={() => setBuka(null)} />}
          </li>
        ))}
      </ul>
      <FormTambahPengguna />
    </div>
  )
}

function FormUbahPengguna({ p, diriSendiri, tutup }: { p: Pengguna; diriSendiri: boolean; tutup: () => void }) {
  const [nama, setNama] = useState(p.nama)
  const [peran, setPeran] = useState<Peran>(p.peran === 'owner' ? 'owner' : 'admin')
  const ubah = useUbahPengguna()
  const pesan = usePesan()

  function kirim(e: FormEvent) {
    e.preventDefault()
    const n = nama.trim()
    if (!n) {
      pesan.galat('Nama wajib diisi.')
      return
    }
    ubah.mutate(
      diriSendiri ? { email: p.email, nama: n } : { email: p.email, nama: n, peran },
      { onSuccess: tutup, onError: (g) => pesan.galat(pesanGalatData(g)) },
    )
  }

  return (
    <form onSubmit={kirim} className="flex flex-col gap-3 rounded-tombol bg-latar p-3">
      <Isian id={`pengguna-${p.email}-nama`} label="Nama" required maxLength={60} value={nama} onChange={(e) => setNama(e.target.value)} />
      <Pilihan
        id={`pengguna-${p.email}-peran`}
        label="Peran"
        pilihan={PILIHAN_PERAN}
        value={peran}
        disabled={diriSendiri}
        onChange={(e) => setPeran(e.target.value === 'owner' ? 'owner' : 'admin')}
      />
      {diriSendiri && (
        <Pesan varian="info">Peran dan status akun Anda sendiri tidak bisa diubah di sini, supaya Anda tidak terkunci keluar.</Pesan>
      )}
      {pesan.tampil}
      <div className={`grid gap-2 ${diriSendiri ? '' : 'grid-cols-2'}`}>
        <Tombol type="submit" disabled={ubah.isPending}>
          Simpan
        </Tombol>
        {!diriSendiri && (
          <Tombol
            varian="kedua"
            disabled={ubah.isPending}
            onClick={() =>
              ubah.mutate({ email: p.email, aktif: !p.aktif }, { onSuccess: tutup, onError: (g) => pesan.galat(pesanGalatData(g)) })
            }
          >
            {p.aktif ? 'Nonaktifkan' : 'Aktifkan'}
          </Tombol>
        )}
      </div>
    </form>
  )
}

function FormTambahPengguna() {
  const [isi, setIsi] = useState<{ email: string; nama: string; peran: Peran }>({ email: '', nama: '', peran: 'admin' })
  const tambah = useTambahPengguna()
  const pesan = usePesan()

  function kirim(e: FormEvent) {
    e.preventDefault()
    const email = isi.email.trim().toLowerCase()
    const nama = isi.nama.trim()
    if (!EMAIL_VALID.test(email)) {
      pesan.galat('Format email belum benar.')
      return
    }
    if (!nama) {
      pesan.galat('Nama wajib diisi.')
      return
    }
    tambah.mutate(
      { email, nama, peran: isi.peran },
      {
        onSuccess: () => {
          setIsi({ email: '', nama: '', peran: 'admin' })
          pesan.sukses(`${email} sudah bisa masuk sebagai ${isi.peran === 'owner' ? 'owner' : 'admin'}.`)
        },
        onError: (g) => pesan.galat(pesanGalatData(g, 'Email ini sudah terdaftar.')),
      },
    )
  }

  return (
    <form onSubmit={kirim} className="flex flex-col gap-3 border-t border-garis pt-4">
      <p className="m-0 text-[15px] font-bold text-teks">Tambah pengguna</p>
      <Isian
        id="pengguna-baru-email"
        label="Email (akun Google)"
        type="email"
        inputMode="email"
        autoCapitalize="none"
        spellCheck={false}
        autoComplete="off"
        required
        value={isi.email}
        onChange={(e) => {
          pesan.atur(null)
          setIsi({ ...isi, email: e.target.value })
        }}
      />
      <Isian
        id="pengguna-baru-nama"
        label="Nama"
        required
        maxLength={60}
        value={isi.nama}
        onChange={(e) => setIsi({ ...isi, nama: e.target.value })}
      />
      <Pilihan
        id="pengguna-baru-peran"
        label="Peran"
        pilihan={PILIHAN_PERAN}
        value={isi.peran}
        onChange={(e) => setIsi({ ...isi, peran: e.target.value === 'owner' ? 'owner' : 'admin' })}
      />
      {pesan.tampil}
      <Tombol type="submit" varian="kedua" disabled={tambah.isPending}>
        {tambah.isPending ? 'Menambah…' : 'Tambah pengguna'}
      </Tombol>
    </form>
  )
}
