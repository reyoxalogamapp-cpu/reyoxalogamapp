import { useState, type FormEvent } from 'react'
import { AngkaInput } from '../../components/AngkaInput'
import { DataTerisi } from '../../components/DataTerisi'
import { Isian } from '../../components/Isian'
import { Pesan, usePesan } from '../../components/Pesan'
import { Tombol } from '../../components/Tombol'
import { useAdaTransaksi, useBarang, useSimpanSaldoAwal } from '../../hooks/queries/barang'
import { usePengaturan, useUbahPengaturan, type Pengaturan } from '../../hooks/queries/pengaturan'
import { pesanGalatData } from '../../lib/galatData'
import { HalamanPengaturan } from './HalamanPengaturan'

/** /pengaturan/kas — kas awal & tanggal mulai (owner). Kas = uang tunai + rekening digabung (SPEC 4). */
export function PengaturanKas() {
  const pengaturan = usePengaturan()
  return (
    <HalamanPengaturan
      judul="Kas awal & tanggal mulai"
      keterangan="Uang tunai ditambah saldo rekening pada hari pertama memakai aplikasi."
    >
      <DataTerisi query={pengaturan}>
        {(p) => (p ? <FormKas p={p} /> : <Pesan varian="galat">Data usaha belum ada. Jalankan seed database.</Pesan>)}
      </DataTerisi>
    </HalamanPengaturan>
  )
}

function FormKas({ p }: { p: Pengaturan }) {
  const [kas, setKas] = useState<number | null>(p.kas_awal)
  const [tanggal, setTanggal] = useState(p.tanggal_mulai)
  const ubah = useUbahPengaturan()
  const adaTransaksi = useAdaTransaksi().data
  const barang = useBarang().data
  const saldoAwal = useSimpanSaldoAwal()
  const pesan = usePesan()

  const berubah = (kas ?? 0) !== p.kas_awal || tanggal !== p.tanggal_mulai
  const sibuk = ubah.isPending || saldoAwal.isPending

  async function kirim(e: FormEvent) {
    e.preventDefault()
    if (!tanggal) {
      pesan.galat('Isi tanggal mulai.')
      return
    }
    try {
      await ubah.mutateAsync({ kas_awal: kas ?? 0, tanggal_mulai: tanggal })
      // Stok awal dicatat pada tanggal mulai: catat ulang supaya ikut tanggal baru (hanya sebelum ada nota).
      if (tanggal !== p.tanggal_mulai && adaTransaksi === false && barang) {
        const terisi = barang.filter((b) => b.stok_kg > 0)
        if (terisi.length) {
          await saldoAwal.mutateAsync(terisi.map((b) => ({ barang_id: b.id, kg: b.stok_kg, hpp: Math.round(b.hpp) })))
        }
      }
      pesan.sukses('Kas awal dan tanggal mulai tersimpan.')
    } catch (g) {
      pesan.galat(pesanGalatData(g))
    }
  }

  return (
    <form onSubmit={kirim} className="flex flex-col gap-4">
      {adaTransaksi && (
        <Pesan varian="info">Sudah ada nota. Mengubah kas awal atau tanggal mulai ikut mengubah angka kas dan neraca.</Pesan>
      )}
      <div className="grid gap-3 desktop:grid-cols-2">
        <AngkaInput
          id="kas-awal-rp"
          label="Kas awal"
          jenis="rp"
          nilai={kas}
          onUbah={(n) => {
            pesan.atur(null)
            setKas(n)
          }}
        />
        <Isian
          id="tanggal-mulai"
          label="Tanggal mulai"
          type="date"
          required
          value={tanggal}
          onChange={(e) => {
            pesan.atur(null)
            setTanggal(e.target.value)
          }}
        />
      </div>
      {pesan.tampil}
      <Tombol type="submit" disabled={!berubah || sibuk}>
        {sibuk ? 'Menyimpan…' : 'Simpan'}
      </Tombol>
    </form>
  )
}
