import type { ReactNode } from 'react'
import { DataTerisi } from '../../components/DataTerisi'
import { MeterPenyimpanan } from '../../components/MeterPenyimpanan'
import { Pesan } from '../../components/Pesan'
import { usePemakaianPenyimpanan } from '../../hooks/queries/penyimpanan'
import { useAkun } from '../../hooks/usePeran'
import { angka } from '../../lib/format'
import { BATAS_PERINGATAN, teksPersen, ukuranFile, type Pemakaian } from '../../lib/penyimpanan'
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

      <div className="flex flex-col gap-1.5 rounded-tombol bg-latar p-3 text-[13px] leading-normal text-teks-3">
        <p className="m-0">Foto sudah dikecilkan otomatis di HP sebelum diunggah, jadi satu foto biasanya hanya puluhan sampai ratusan KB.</p>
        <p className="m-0">
          {owner
            ? 'Bila hampir penuh, hapus foto yang tidak diperlukan lagi: Laporan → Riwayat foto stok → buka foto → Hapus.'
            : 'Bila hampir penuh, beri tahu owner untuk menghapus foto lama.'}
        </p>
      </div>
    </>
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
