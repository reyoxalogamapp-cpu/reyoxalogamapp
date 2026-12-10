import { useRef, useState } from 'react'
import type { Barang } from '../hooks/queries/barang'
import { useFotoStok, useFotoTampil, useUnggahFoto } from '../hooks/queries/foto'
import { useAntrean } from '../hooks/useAntrean'
import { usePeran } from '../hooks/usePeran'
import { pesanGalatFoto } from '../lib/foto'
import { pesanGalatMuat } from '../lib/galatData'
import { geserHari, hariIniJakarta } from '../lib/tanggal'
import { FotoGrid } from './FotoGrid'
import { GaleriFoto } from './GaleriFoto'
import { Ikon } from './Ikon'
import { Pilihan } from './Isian'
import { usePesan } from './Pesan'
import { PenyimpananRingkas } from './MeterPenyimpanan'

/**
 * Foto stok hari ini (SPEC 7.2, papan Audit): jumlah foto, grid gambar mini, tombol Foto
 * (kamera HP) dengan pilihan logam (boleh kosong).
 */
export function FotoStokHariIni({ barang }: { barang: Barang[] }) {
  const owner = usePeran() === 'owner'
  const hariIni = hariIniJakarta()
  const data = useFotoStok(hariIni, geserHari(hariIni, 1))
  const { foto } = useFotoTampil(data.data)
  const unggah = useUnggahFoto()
  // Foto yang diambil saat sinyal putus, belum terunggah (RENCANA-TABLET 3.3)
  const menunggu = (useAntrean() ?? []).filter((i) => i.jenis === 'foto').length
  const [logam, setLogam] = useState('')
  const [buka, setBuka] = useState<number | null>(null)
  const pesan = usePesan()
  const masukan = useRef<HTMLInputElement>(null)

  const pilihanLogam = [
    { nilai: '', teks: 'Tanpa logam' },
    ...barang.filter((b) => b.aktif).map((b) => ({ nilai: String(b.id), teks: b.nama })),
  ]

  function pilihFile(file: File | undefined) {
    if (!file) return
    pesan.atur(null)
    const barangId = logam ? Number(logam) : null
    unggah.mutate(
      { file, barangId, namaLogam: barang.find((b) => b.id === barangId)?.nama },
      {
        onSuccess: (r) =>
          r.antre
            ? pesan.atur({ varian: 'info', teks: 'Sinyal putus. Foto disimpan di perangkat dan diunggah otomatis saat sinyal kembali.' })
            : pesan.sukses('Foto tersimpan.'),
        onError: (e) => pesan.galat(pesanGalatFoto(e)),
      },
    )
  }

  return (
    <section aria-labelledby="judul-foto" className="flex flex-col gap-2.5 rounded-kartu border border-garis bg-putih p-3.5 shadow-tipis">
      <div className="flex items-center justify-between gap-2">
        <h2 id="judul-foto" className="m-0 text-[15px] font-extrabold">
          Foto stok hari ini
        </h2>
        <span className="text-[12px] text-teks-2 tabular-nums">{[data.isSuccess ? `${data.data.length} foto` : '', menunggu ? `${menunggu} menunggu diunggah` : ''].filter(Boolean).join(' · ')}</span>
      </div>

      <Pilihan
        id="foto-logam"
        label="Logam di foto (boleh kosong)"
        pilihan={pilihanLogam}
        value={logam}
        onChange={(e) => setLogam(e.target.value)}
      />

      {data.isError ? (
        <p role="alert" className="m-0 text-[13px] font-semibold text-merah">
          {pesanGalatMuat(data.error)}
        </p>
      ) : (
        <FotoGrid foto={foto} onBuka={setBuka}>
          <button
            type="button"
            onClick={() => masukan.current?.click()}
            disabled={unggah.isPending}
            className="flex size-full cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[10px] border-2 border-dashed border-emas-tua bg-krem p-1 font-sans text-[11px] font-bold text-emas-tua disabled:cursor-wait disabled:opacity-60"
          >
            <Ikon nama="kamera" />
            {unggah.isPending ? 'Menyimpan…' : 'Foto'}
          </button>
        </FotoGrid>
      )}
      <input
        ref={masukan}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        aria-hidden="true"
        tabIndex={-1}
        onChange={(e) => {
          pilihFile(e.target.files?.[0])
          e.target.value = '' // foto yang sama bisa dipilih lagi
        }}
      />

      {data.isSuccess && data.data.length === 0 && !unggah.isPending && (
        <p className="m-0 text-[13px] font-semibold text-teks-3">Belum ada foto hari ini. Ketuk Foto untuk mulai.</p>
      )}
      {pesan.tampil}
      <p className="m-0 text-[12px] text-teks-2">Foto langsung dari kamera HP, tersimpan per tanggal dan bisa dilihat owner.</p>
      <PenyimpananRingkas />

      <GaleriFoto foto={foto} buka={buka} onTutup={() => setBuka(null)} bisaHapus={owner} />
    </section>
  )
}
