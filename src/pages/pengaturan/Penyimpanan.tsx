import { useState, type ReactNode } from 'react'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { DataTerisi } from '../../components/DataTerisi'
import { Isian } from '../../components/Isian'
import { MeterPenyimpanan } from '../../components/MeterPenyimpanan'
import { Pesan, usePesan } from '../../components/Pesan'
import { Tombol } from '../../components/Tombol'
import { useHapusFotoLama } from '../../hooks/queries/foto'
import { useFotoPerHari, usePemakaianPenyimpanan } from '../../hooks/queries/penyimpanan'
import { useAkun } from '../../hooks/usePeran'
import { angka } from '../../lib/format'
import { PESAN_TERTAHAN, pesanGalatData, pesanGalatMuat } from '../../lib/galatData'
import { BATAS_PERINGATAN, fotoSebelum, PILIHAN_UMUR, teksPersen, ukuranFile, type Pemakaian } from '../../lib/penyimpanan'
import { hariIniJakarta, mundurBulan, tanggalPanjangDari } from '../../lib/tanggal'
import { HalamanPengaturan } from './HalamanPengaturan'

/** Penyimpanan foto (owner & admin): sudah terpakai berapa dari kuota 1 GB paket gratis Supabase. */
export function PengaturanPenyimpanan() {
  const q = usePemakaianPenyimpanan()
  return (
    <HalamanPengaturan
      judul="Penyimpanan foto"
      keterangan="Foto stok dan logo disimpan di Supabase. Paket gratis memberi ruang 1 GB untuk semua file."
    >
      <DataTerisi query={q}>{(p) => <IsiPenyimpanan p={p} />}</DataTerisi>
    </HalamanPengaturan>
  )
}

function IsiPenyimpanan({ p }: { p: Pemakaian }) {
  const owner = useAkun().peran === 'owner'
  return (
    <>
      <div className="flex flex-col gap-2">
        <p className="m-0 text-[13px] font-semibold text-teks-2">Sudah terpakai</p>
        <p className="m-0 flex flex-wrap items-baseline gap-x-2 tabular-nums">
          <span className="text-[28px] leading-tight font-extrabold text-teks">{ukuranFile(p.terpakai)}</span>
          <span className="text-[15px] font-semibold text-teks-2">dari {ukuranFile(p.kuota)}</span>
        </p>
        <MeterPenyimpanan p={p} tebal />
        <p className="m-0 flex flex-wrap justify-between gap-x-3 text-[13px] text-teks-2 tabular-nums">
          <span>{teksPersen(p.persen)} terpakai</span>
          <span>Sisa {ukuranFile(p.sisa)}</span>
        </p>
      </div>

      {p.status !== 'aman' && (
        <Pesan varian="galat">
          {p.status === 'penuh'
            ? 'Penyimpanan sudah penuh. Foto baru bisa gagal tersimpan sampai ada foto lama yang dihapus.'
            : `Penyimpanan sudah terpakai lebih dari ${BATAS_PERINGATAN}%. Hapus foto yang tidak diperlukan lagi.`}
        </Pesan>
      )}

      <dl className="m-0 flex flex-col">
        <Baris label="Foto stok" nilai={`${angka(p.fotoJumlah)} foto · ${ukuranFile(p.fotoByte)}`} />
        <Baris label="Logo & file lain" nilai={ukuranFile(p.lainByte)} />
        {p.perFoto != null && <Baris label="Rata-rata per foto" nilai={ukuranFile(p.perFoto)} />}
        {p.muatLagi != null && <Baris label="Perkiraan masih muat" nilai={`±${angka(p.muatLagi)} foto lagi`} tebal />}
      </dl>

      {owner ? (
        <HapusFotoLama />
      ) : (
        <p className="m-0 rounded-tombol bg-latar p-3 text-[13px] leading-normal text-teks-3">
          Bila hampir penuh, beri tahu owner untuk menghapus foto lama.
        </p>
      )}
    </>
  )
}

/**
 * Hapus foto lama (owner): pilih "lebih lama dari 1/3/6/12 bulan" atau tanggal sendiri,
 * lihat jumlah & ukuran yang akan terhapus, konfirmasi, lalu hapus per tanggal.
 * Foto pada tanggal batas dan sesudahnya (termasuk hari ini) tidak ikut terhapus.
 */
function HapusFotoLama() {
  const hariIni = hariIniJakarta()
  const perHari = useFotoPerHari()
  const hapus = useHapusFotoLama()
  const [sebelum, setSebelum] = useState(() => mundurBulan(hariIni, 6))
  const [tanya, setTanya] = useState(false)
  const [maju, setMaju] = useState<{ selesai: number; total: number } | null>(null)
  const pesan = usePesan()

  const sah = /^\d{4}-\d{2}-\d{2}$/.test(sebelum) && sebelum <= hariIni
  const pilih = perHari.isSuccess && sah ? fotoSebelum(perHari.data, sebelum) : null
  const ada = !!pilih && pilih.hari.length > 0
  const tglTeks = sah ? tanggalPanjangDari(sebelum) : ''

  function ganti(t: string) {
    setSebelum(t)
    pesan.atur(null)
  }

  function mulai() {
    if (!pilih || !ada) return
    const target = pilih
    setTanya(false)
    pesan.atur(null)
    setMaju({ selesai: 0, total: target.hari.length })
    hapus.mutate(
      { sebelum, hari: target.hari, onMaju: (selesai) => setMaju({ selesai, total: target.hari.length }) },
      {
        onSuccess: () =>
          pesan.sukses(
            `${target.foto > 0 ? `${angka(target.foto)} foto` : 'Berkas foto'} sebelum ${tanggalPanjangDari(sebelum)} dihapus. Ruang ${ukuranFile(target.byte)} kembali tersedia.`,
          ),
        onError: (e) => pesan.galat(pesanGalatData(e)),
        onSettled: () => setMaju(null),
      },
    )
  }

  return (
    <section aria-labelledby="judul-hapus-lama" className="flex flex-col gap-3 border-t border-garis pt-4">
      <div className="flex flex-col gap-1">
        <h2 id="judul-hapus-lama" className="m-0 text-[16px] font-extrabold text-teks">
          Hapus foto lama
        </h2>
        <p className="m-0 text-[13px] leading-normal text-teks-2">
          Kosongkan ruang dengan menghapus foto stok yang sudah lama. Foto yang dihapus tidak bisa dikembalikan.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <span id="label-umur" className="text-[13px] font-semibold text-teks-2">
          Hapus foto yang lebih lama dari
        </span>
        <div role="group" aria-labelledby="label-umur" className="grid grid-cols-4 gap-1.5">
          {PILIHAN_UMUR.map((u) => {
            const t = mundurBulan(hariIni, u.bulan)
            const aktif = sebelum === t
            return (
              <button
                key={u.bulan}
                type="button"
                aria-pressed={aktif}
                disabled={hapus.isPending}
                onClick={() => ganti(t)}
                className={`flex min-h-11 cursor-pointer items-center justify-center rounded-tombol border px-1 font-sans text-[14px] disabled:cursor-not-allowed disabled:opacity-60 ${
                  aktif ? 'border-emas bg-emas-gradasi font-bold text-hitam' : 'border-garis-2 bg-putih font-semibold text-teks-3 hover:bg-latar'
                }`}
              >
                {u.teks}
              </button>
            )
          })}
        </div>
      </div>

      <Isian
        id="hapus-sebelum"
        label="Atau pilih tanggal: hapus foto sebelum"
        type="date"
        value={sebelum}
        max={hariIni}
        disabled={hapus.isPending}
        onChange={(e) => ganti(e.target.value)}
      />

      <div role="status" className="rounded-tombol bg-latar p-3 text-[14px] leading-normal text-teks-3">
        {!sah ? (
          'Pilih tanggal hari ini atau sebelumnya.'
        ) : perHari.isPending ? (
          perHari.fetchStatus === 'paused' ? PESAN_TERTAHAN : 'Menghitung foto…'
        ) : perHari.isError ? (
          <span className="font-semibold text-merah">{pesanGalatMuat(perHari.error)}</span>
        ) : ada ? (
          <>
            <span className="block text-[16px] font-extrabold text-teks tabular-nums">
              {angka(pilih.foto)} foto · {ukuranFile(pilih.byte)}
            </span>
            <span className="block">
              Semua foto sebelum {tglTeks} ({angka(pilih.hari.length)} hari). Foto sesudahnya tetap disimpan.
            </span>
          </>
        ) : (
          `Tidak ada foto sebelum ${tglTeks}.`
        )}
      </div>

      {maju && (
        <p role="status" className="m-0 text-[14px] font-semibold text-teks-3 tabular-nums">
          Menghapus… {angka(maju.selesai)} dari {angka(maju.total)} hari
        </p>
      )}
      {pesan.tampil}

      <Tombol varian="bahaya" disabled={!ada || hapus.isPending} onClick={() => setTanya(true)}>
        {hapus.isPending ? 'Menghapus…' : ada && pilih.foto > 0 ? `Hapus ${angka(pilih.foto)} foto lama` : 'Hapus foto lama'}
      </Tombol>
      <p className="m-0 text-[12px] leading-normal text-teks-2">Satu foto tertentu juga bisa dihapus di Laporan → Riwayat foto stok.</p>

      <ConfirmDialog
        buka={tanya}
        judul={pilih && pilih.foto > 0 ? `Hapus ${angka(pilih.foto)} foto lama?` : 'Hapus foto lama?'}
        isi={
          pilih && (
            <p className="m-0">
              Semua foto stok sebelum <strong>{tglTeks}</strong> ({ukuranFile(pilih.byte)}) akan dihapus permanen dan tidak bisa
              dikembalikan.
            </p>
          )
        }
        teksYa="Ya, hapus"
        bahaya
        onBatal={() => setTanya(false)}
        onYa={mulai}
      />
    </section>
  )
}

function Baris({ label, nilai, tebal = false }: { label: string; nilai: ReactNode; tebal?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-t border-garis py-2.5 text-[14px] first:border-t-0">
      <dt className="text-teks-2">{label}</dt>
      <dd className={`m-0 text-right text-teks tabular-nums ${tebal ? 'font-extrabold' : 'font-bold'}`}>{nilai}</dd>
    </div>
  )
}
