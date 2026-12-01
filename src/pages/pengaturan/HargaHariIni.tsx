import { useState, type FormEvent } from 'react'
import { AngkaInput } from '../../components/AngkaInput'
import { DataTerisi } from '../../components/DataTerisi'
import { Kartu, TitikLogam } from '../../components/Kartu'
import { usePesan } from '../../components/Pesan'
import { Tombol } from '../../components/Tombol'
import { useBarang, useSimpanHarga, type Barang } from '../../hooks/queries/barang'
import { pesanGalatData } from '../../lib/galatData'

/** Harga beli & jual per kg (owner dan admin, SPEC 7 & skenario 10). */
export function HargaHariIni() {
  const barang = useBarang()
  return (
    <Kartu
      id="harga"
      judul="Harga hari ini"
      keterangan="Harga per kg yang terisi otomatis saat menulis nota. Ikut berubah mengikuti harga di nota terakhir."
    >
      <DataTerisi query={barang}>{(semua) => <FormHarga barang={semua.filter((b) => b.aktif)} />}</DataTerisi>
    </Kartu>
  )
}

type Harga = { beli: number | null; jual: number | null }

function FormHarga({ barang }: { barang: Barang[] }) {
  const [ubahan, setUbahan] = useState<Record<number, Harga>>({})
  const simpan = useSimpanHarga()
  const pesan = usePesan()

  if (barang.length === 0) {
    return <p className="m-0 text-[14px] text-teks-2">Belum ada jenis logam aktif.</p>
  }

  const harga = (b: Barang): Harga => ubahan[b.id] ?? { beli: b.harga_beli, jual: b.harga_jual }
  const berubah = barang.filter((b) => {
    const h = harga(b)
    return (h.beli ?? 0) !== b.harga_beli || (h.jual ?? 0) !== b.harga_jual
  })

  function ubah(b: Barang, isi: Partial<Harga>) {
    pesan.atur(null)
    setUbahan((u) => ({ ...u, [b.id]: { ...harga(b), ...isi } }))
  }

  function kirim(e: FormEvent) {
    e.preventDefault()
    simpan.mutate(
      berubah.map((b) => ({ id: b.id, harga_beli: harga(b).beli ?? 0, harga_jual: harga(b).jual ?? 0 })),
      {
        onSuccess: () => {
          setUbahan({})
          pesan.sukses('Harga hari ini tersimpan.')
        },
        onError: (g) => pesan.galat(pesanGalatData(g)),
      },
    )
  }

  return (
    <form onSubmit={kirim} className="flex flex-col gap-4">
      {barang.map((b) => (
        <fieldset key={b.id} className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
          <legend className="mb-2 flex items-center gap-2 p-0 text-[15px] font-bold text-teks">
            <TitikLogam warna={b.warna} /> {b.nama}
          </legend>
          <div className="grid grid-cols-2 gap-3">
            <AngkaInput
              id={`harga-beli-${b.id}`}
              label="Beli per kg"
              jenis="rp"
              nilai={harga(b).beli}
              onUbah={(n) => ubah(b, { beli: n })}
            />
            <AngkaInput
              id={`harga-jual-${b.id}`}
              label="Jual per kg"
              jenis="rp"
              nilai={harga(b).jual}
              onUbah={(n) => ubah(b, { jual: n })}
            />
          </div>
        </fieldset>
      ))}
      {pesan.tampil}
      <Tombol type="submit" disabled={berubah.length === 0 || simpan.isPending}>
        {simpan.isPending ? 'Menyimpan…' : 'Simpan harga'}
      </Tombol>
    </form>
  )
}
