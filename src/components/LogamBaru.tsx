import { useState } from 'react'
import { useTambahBarang, type Barang } from '../hooks/queries/barang'
import { pesanGalatData } from '../lib/galatData'
import { ConfirmDialog } from './ConfirmDialog'
import { Isian } from './Isian'
import { Pesan } from './Pesan'
import { NAMA_LOGAM_KEMBAR, PilihWarna, WARNA_LOGAM } from './PilihWarna'

interface Props {
  /** Dialog terbuka; berisi nama awal (mis. teks yang dicari), atau null = tertutup */
  namaAwal: string | null
  /** Semua jenis logam (untuk cek nama kembar & urutan) */
  barang: Barang[]
  onTutup: () => void
  /** Logam tersimpan: id baru untuk langsung dipilih di nota */
  onTersimpan: (id: number, nama: string) => void
}

const WARNA_BAWAAN = WARNA_LOGAM[WARNA_LOGAM.length - 1].warna

/**
 * Tambah jenis logam langsung dari form nota (owner & admin, 0008).
 * Logam baru masuk di urutan paling akhir, stok 0 kg; harga diisi di nota.
 */
export function LogamBaru({ namaAwal, barang, onTutup, onTersimpan }: Props) {
  const tambah = useTambahBarang()
  const [nama, setNama] = useState('')
  const [warna, setWarna] = useState(WARNA_BAWAAN)
  const [galat, setGalat] = useState<string | null>(null)
  const [awalTerakhir, setAwalTerakhir] = useState<string | null>(null)

  // Setiap kali dibuka: isi ulang dengan nama awal
  if (namaAwal !== awalTerakhir) {
    setAwalTerakhir(namaAwal)
    if (namaAwal != null) {
      setNama(namaAwal)
      setWarna(WARNA_BAWAAN)
      setGalat(null)
    }
  }

  const n = nama.trim().replace(/\s+/g, ' ')
  const kembar = barang.find((b) => b.nama.trim().toLowerCase() === n.toLowerCase())
  const urutan = barang.reduce((m, b) => Math.max(m, b.urutan), 0) + 1

  return (
    <ConfirmDialog
      buka={namaAwal != null}
      judul="Tambah jenis logam"
      teksYa={tambah.isPending ? 'Menyimpan…' : 'Simpan & pilih'}
      yaNonaktif={!n || !!kembar}
      sibuk={tambah.isPending}
      onBatal={onTutup}
      onYa={() => {
        if (!n || kembar) return
        setGalat(null)
        tambah.mutate(
          { nama: n, warna, urutan },
          {
            onSuccess: (id) => onTersimpan(id, n),
            onError: (g) => setGalat(pesanGalatData(g, NAMA_LOGAM_KEMBAR)),
          },
        )
      }}
      isi={
        <>
          <Isian
            id="nama-logam-nota"
            label="Nama logam"
            placeholder="Contoh: Tembaga Bakar"
            maxLength={40}
            autoComplete="off"
            value={nama}
            onChange={(e) => {
              setGalat(null)
              setNama(e.target.value)
            }}
          />
          {kembar && (
            <p role="alert" className="m-0 text-[13px] font-bold text-merah">
              {kembar.aktif
                ? `${kembar.nama} sudah ada. Pilih dari kartu logam.`
                : `${kembar.nama} sudah ada tapi nonaktif. Owner bisa mengaktifkannya di Pengaturan → Jenis logam.`}
            </p>
          )}
          <PilihWarna id="warna-logam-nota" nilai={warna} onUbah={setWarna} />
          <p className="m-0 text-[13px]">Stok awal 0 kg. Harga diisi di nota seperti biasa.</p>
          {galat && <Pesan varian="galat">{galat}</Pesan>}
        </>
      }
    />
  )
}
