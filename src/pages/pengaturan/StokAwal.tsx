import { useState, type FormEvent } from 'react'
import { AngkaInput } from '../../components/AngkaInput'
import { DataTerisi } from '../../components/DataTerisi'
import { TitikLogam } from '../../components/TitikLogam'
import { Pesan, usePesan } from '../../components/Pesan'
import { Tombol } from '../../components/Tombol'
import { useAdaTransaksi, useBarang, useSimpanSaldoAwal, type Barang } from '../../hooks/queries/barang'
import { usePengaturan } from '../../hooks/queries/pengaturan'
import { angkaDuaDesimal, kg, rupiah } from '../../lib/format'
import { pesanGalatData } from '../../lib/galatData'
import { kaliKgHarga } from '../../lib/hitung'
import { tanggalPanjangDari } from '../../lib/tanggal'
import { HalamanPengaturan } from './HalamanPengaturan'

/**
 * Stok awal tiap logam (owner, SPEC 7 & 11.1 langkah 5).
 * Lewat RPC set_saldo_awal; hanya bisa sebelum ada nota/audit.
 */
export function PengaturanStokAwal() {
  const barang = useBarang()
  const adaTransaksi = useAdaTransaksi()
  const tanggalMulai = usePengaturan().data?.tanggal_mulai
  return (
    <HalamanPengaturan
      judul="Stok awal"
      keterangan={
        <>
          Barang di gudang saat mulai memakai aplikasi. Isi sebelum nota pertama.
          {tanggalMulai && <> Dicatat pada tanggal mulai, {tanggalPanjangDari(tanggalMulai)}.</>}
        </>
      }
    >
      <DataTerisi query={adaTransaksi}>
        {(terkunci) => (
          <DataTerisi query={barang}>
            {(semua) =>
              terkunci ? <StokTerkunci barang={semua} /> : <FormStokAwal barang={semua.filter((b) => b.aktif)} />
            }
          </DataTerisi>
        )}
      </DataTerisi>
    </HalamanPengaturan>
  )
}

function StokTerkunci({ barang }: { barang: Barang[] }) {
  return (
    <>
      <Pesan varian="info">Stok awal sudah terkunci karena sudah ada nota atau audit. Perbaiki stok lewat Audit stok.</Pesan>
      <ul className="m-0 flex list-none flex-col divide-y divide-garis p-0">
        {barang.map((b) => (
          <li key={b.id} className="flex items-center justify-between gap-3 py-2.5">
            <span className="flex items-center gap-2 text-[15px] font-bold text-teks">
              <TitikLogam warna={b.warna} /> {b.nama}
            </span>
            <span className="flex flex-col items-end text-right tabular-nums">
              <strong className="text-[15px] text-teks">{kg(b.stok_kg)}</strong>
              <span className="text-[13px] whitespace-nowrap text-teks-2">HPP Rp {angkaDuaDesimal(b.hpp)}/kg</span>
            </span>
          </li>
        ))}
      </ul>
    </>
  )
}

type Isi = { kg: number | null; hpp: number | null }

function FormStokAwal({ barang }: { barang: Barang[] }) {
  const [ubahan, setUbahan] = useState<Record<number, Isi>>({})
  const simpan = useSimpanSaldoAwal()
  const pesan = usePesan()

  const isi = (b: Barang): Isi => ubahan[b.id] ?? { kg: b.stok_kg, hpp: Math.round(b.hpp) }
  const nilai = (b: Barang) => kaliKgHarga(isi(b).kg ?? 0, isi(b).hpp ?? 0)
  const berubah = barang.filter((b) => (isi(b).kg ?? 0) !== b.stok_kg || (isi(b).hpp ?? 0) !== Math.round(b.hpp))
  const total = barang.reduce((t, b) => t + nilai(b), 0)

  function ubah(b: Barang, baru: Partial<Isi>) {
    pesan.atur(null)
    setUbahan((u) => ({ ...u, [b.id]: { ...isi(b), ...baru } }))
  }

  function kirim(e: FormEvent) {
    e.preventDefault()
    const tanpaHpp = berubah.find((b) => (isi(b).kg ?? 0) > 0 && !(isi(b).hpp && isi(b).hpp! > 0))
    if (tanpaHpp) {
      pesan.galat(`Isi HPP (modal per kg) untuk ${tanpaHpp.nama}.`)
      return
    }
    simpan.mutate(
      berubah.map((b) => ({ barang_id: b.id, kg: isi(b).kg ?? 0, hpp: isi(b).hpp ?? 0 })),
      {
        onSuccess: () => {
          setUbahan({})
          pesan.sukses('Stok awal tersimpan.')
        },
        onError: (g) => pesan.galat(pesanGalatData(g)),
      },
    )
  }

  if (barang.length === 0) return <p className="m-0 text-[14px] text-teks-2">Belum ada jenis logam aktif.</p>

  return (
    <form onSubmit={kirim} className="flex flex-col gap-4">
      {barang.map((b) => (
        <fieldset key={b.id} className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
          <legend className="mb-2 flex items-center gap-2 p-0 text-[15px] font-bold text-teks">
            <TitikLogam warna={b.warna} /> {b.nama}
          </legend>
          <div className="grid grid-cols-2 gap-3">
            <AngkaInput id={`stok-kg-${b.id}`} label="Stok" jenis="kg" nilai={isi(b).kg} onUbah={(n) => ubah(b, { kg: n })} />
            <AngkaInput
              id={`stok-hpp-${b.id}`}
              label="HPP (modal per kg)"
              jenis="rp"
              nilai={isi(b).hpp}
              onUbah={(n) => ubah(b, { hpp: n })}
            />
          </div>
          <p className="m-0 text-[13px] text-teks-2 tabular-nums">
            Nilai stok: <strong className="text-teks">{rupiah(nilai(b))}</strong>
          </p>
        </fieldset>
      ))}
      <div className="flex items-center justify-between rounded-tombol border border-krem-garis bg-krem px-3.5 py-3 text-emas-gelap">
        <span className="text-[14px] font-semibold">Total nilai stok awal</span>
        <strong className="text-[17px] font-extrabold tabular-nums">{rupiah(total)}</strong>
      </div>
      {pesan.tampil}
      <Tombol type="submit" disabled={berubah.length === 0 || simpan.isPending}>
        {simpan.isPending ? 'Menyimpan…' : 'Simpan'}
      </Tombol>
    </form>
  )
}
