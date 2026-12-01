import { useState, type FormEvent } from 'react'
import { Badge } from '../../components/Badge'
import { DataTerisi } from '../../components/DataTerisi'
import { Ikon } from '../../components/Ikon'
import { Isian, IsianPanjang } from '../../components/Isian'
import { usePesan } from '../../components/Pesan'
import { Tombol } from '../../components/Tombol'
import { useCustomer, useTambahCustomer, useUbahCustomer, type Customer } from '../../hooks/queries/customer'
import { pesanGalatData } from '../../lib/galatData'
import { HalamanPengaturan } from './HalamanPengaturan'

const TAMPIL_AWAL = 30
const NAMA_KEMBAR = 'Nama customer ini sudah ada.'
const kosongJadiNull = (s: string) => (s.trim() === '' ? null : s.trim())

/** Customer (owner & admin): tambah, ubah data, nonaktifkan. Tidak pernah dihapus (SPEC 5.3). */
export function PengaturanCustomer() {
  const customer = useCustomer()
  return (
    <HalamanPengaturan
      judul="Customer"
      keterangan="Penjual dan pembeli dalam satu daftar. Customer tidak dihapus; nonaktifkan bila tidak dipakai lagi."
    >
      <DataTerisi query={customer}>{(semua) => <IsiCustomer semua={semua} />}</DataTerisi>
    </HalamanPengaturan>
  )
}

function IsiCustomer({ semua }: { semua: Customer[] }) {
  const [cari, setCari] = useState('')
  const [buka, setBuka] = useState<number | null>(null)
  const [semuaTampil, setSemuaTampil] = useState(false)

  const kata = cari.trim().toLowerCase()
  const cocok = semua
    .filter((c) => !kata || c.nama.toLowerCase().includes(kata) || (c.no_hp ?? '').toLowerCase().includes(kata))
    .sort((a, b) => Number(b.aktif) - Number(a.aktif))
  const tampil = semuaTampil ? cocok : cocok.slice(0, TAMPIL_AWAL)

  return (
    <div className="flex flex-col gap-3">
      <FormTambahCustomer />
      <Isian
        id="cari-customer"
        type="search"
        label="Cari customer"
        placeholder="Nama atau no HP"
        autoComplete="off"
        value={cari}
        onChange={(e) => setCari(e.target.value)}
      />
      {tampil.length === 0 ? (
        <p className="m-0 text-[14px] text-teks-2">
          {kata ? 'Tidak ada customer yang cocok.' : 'Belum ada customer. Customer juga bisa dibuat langsung dari form nota.'}
        </p>
      ) : (
        <>
          <p className="m-0 text-[13px] text-teks-2">
            {kata ? `${cocok.length} customer cocok` : `${semua.length} customer`}
          </p>
          <ul className="m-0 flex list-none flex-col divide-y divide-garis p-0">
            {tampil.map((c) => (
              <li key={c.id} className="flex flex-col gap-2 py-1">
                <button
                  type="button"
                  aria-expanded={buka === c.id}
                  onClick={() => setBuka(buka === c.id ? null : c.id)}
                  className="flex min-h-12 w-full cursor-pointer items-center gap-2 rounded-tombol border-0 bg-transparent px-1 text-left font-sans hover:bg-latar"
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex flex-wrap items-center gap-2 text-[15px] font-bold text-teks">
                      {c.nama} {!c.aktif && <Badge varian="abu">Nonaktif</Badge>}
                    </span>
                    <span className="truncate text-[13px] text-teks-2">
                      {c.no_hp || 'Tanpa no HP'}
                      {c.alamat ? ` · ${c.alamat}` : ''}
                    </span>
                  </span>
                  <Ikon nama={buka === c.id ? 'naik' : 'turun'} ukuran={18} className="shrink-0 text-teks-2" />
                </button>
                {buka === c.id && <FormUbahCustomer c={c} tutup={() => setBuka(null)} />}
              </li>
            ))}
          </ul>
          {!semuaTampil && cocok.length > TAMPIL_AWAL && (
            <Tombol varian="kedua" onClick={() => setSemuaTampil(true)}>
              Tampilkan semua ({cocok.length})
            </Tombol>
          )}
        </>
      )}
    </div>
  )
}

function FormTambahCustomer() {
  const [buka, setBuka] = useState(false)
  const [isi, setIsi] = useState({ nama: '', no_hp: '', alamat: '' })
  const tambah = useTambahCustomer()
  const pesan = usePesan()

  if (!buka) {
    return (
      <>
        <Tombol
          varian="kedua"
          onClick={() => {
            pesan.atur(null)
            setBuka(true)
          }}
        >
          <Ikon nama="tambah" ukuran={18} tebal={2.2} /> Tambah customer
        </Tombol>
        {pesan.tampil}
      </>
    )
  }

  function kirim(e: FormEvent) {
    e.preventDefault()
    const nama = isi.nama.trim()
    if (!nama) {
      pesan.galat('Nama customer wajib diisi.')
      return
    }
    tambah.mutate(
      { nama, no_hp: kosongJadiNull(isi.no_hp), alamat: kosongJadiNull(isi.alamat), catatan: null },
      {
        onSuccess: () => {
          setIsi({ nama: '', no_hp: '', alamat: '' })
          setBuka(false)
          pesan.sukses(`${nama} ditambahkan.`)
        },
        onError: (g) => pesan.galat(pesanGalatData(g, NAMA_KEMBAR)),
      },
    )
  }

  return (
    <form onSubmit={kirim} className="flex flex-col gap-3 rounded-tombol bg-latar p-3">
      <Isian
        id="customer-baru-nama"
        label="Nama"
        required
        maxLength={80}
        autoFocus
        value={isi.nama}
        onChange={(e) => setIsi({ ...isi, nama: e.target.value })}
      />
      <Isian
        id="customer-baru-hp"
        label="No HP (boleh kosong)"
        type="tel"
        inputMode="tel"
        maxLength={30}
        value={isi.no_hp}
        onChange={(e) => setIsi({ ...isi, no_hp: e.target.value })}
      />
      <IsianPanjang
        id="customer-baru-alamat"
        label="Alamat (boleh kosong)"
        rows={2}
        maxLength={200}
        value={isi.alamat}
        onChange={(e) => setIsi({ ...isi, alamat: e.target.value })}
      />
      {pesan.tampil}
      <div className="grid grid-cols-2 gap-2">
        <Tombol type="submit" disabled={tambah.isPending}>
          {tambah.isPending ? 'Menyimpan…' : 'Simpan'}
        </Tombol>
        <Tombol varian="kedua" onClick={() => setBuka(false)}>
          Batal
        </Tombol>
      </div>
    </form>
  )
}

function FormUbahCustomer({ c, tutup }: { c: Customer; tutup: () => void }) {
  const [isi, setIsi] = useState({
    nama: c.nama,
    no_hp: c.no_hp ?? '',
    alamat: c.alamat ?? '',
    catatan: c.catatan ?? '',
  })
  const ubah = useUbahCustomer()
  const pesan = usePesan()

  function kirim(e: FormEvent) {
    e.preventDefault()
    const nama = isi.nama.trim()
    if (!nama) {
      pesan.galat('Nama customer wajib diisi.')
      return
    }
    ubah.mutate(
      {
        id: c.id,
        nama,
        no_hp: kosongJadiNull(isi.no_hp),
        alamat: kosongJadiNull(isi.alamat),
        catatan: kosongJadiNull(isi.catatan),
      },
      { onSuccess: tutup, onError: (g) => pesan.galat(pesanGalatData(g, NAMA_KEMBAR)) },
    )
  }

  return (
    <form onSubmit={kirim} className="flex flex-col gap-3 rounded-tombol bg-latar p-3">
      <Isian
        id={`customer-${c.id}-nama`}
        label="Nama"
        required
        maxLength={80}
        value={isi.nama}
        onChange={(e) => setIsi({ ...isi, nama: e.target.value })}
      />
      <Isian
        id={`customer-${c.id}-hp`}
        label="No HP"
        type="tel"
        inputMode="tel"
        maxLength={30}
        value={isi.no_hp}
        onChange={(e) => setIsi({ ...isi, no_hp: e.target.value })}
      />
      <IsianPanjang
        id={`customer-${c.id}-alamat`}
        label="Alamat"
        rows={2}
        maxLength={200}
        value={isi.alamat}
        onChange={(e) => setIsi({ ...isi, alamat: e.target.value })}
      />
      <IsianPanjang
        id={`customer-${c.id}-catatan`}
        label="Catatan"
        rows={2}
        maxLength={300}
        value={isi.catatan}
        onChange={(e) => setIsi({ ...isi, catatan: e.target.value })}
      />
      {pesan.tampil}
      <div className="grid grid-cols-2 gap-2">
        <Tombol type="submit" disabled={ubah.isPending}>
          Simpan
        </Tombol>
        <Tombol
          varian="kedua"
          disabled={ubah.isPending}
          onClick={() => ubah.mutate({ id: c.id, aktif: !c.aktif }, { onSuccess: tutup, onError: (g) => pesan.galat(pesanGalatData(g)) })}
        >
          {c.aktif ? 'Nonaktifkan' : 'Aktifkan'}
        </Tombol>
      </div>
    </form>
  )
}
