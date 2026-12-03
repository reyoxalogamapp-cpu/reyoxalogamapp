import { Link } from 'react-router'
import { usePemakaianPenyimpanan } from '../hooks/queries/penyimpanan'
import { teksPersen, ukuranFile, type Pemakaian } from '../lib/penyimpanan'

/** Bar terpakai/kuota. Emas saat aman; merah mulai "hampir penuh" (selalu disertai teks). */
export function MeterPenyimpanan({ p, tebal = false }: { p: Pemakaian; tebal?: boolean }) {
  const persen = Math.min(100, Math.max(0, p.persen))
  return (
    <div
      role="meter"
      aria-label="Penyimpanan foto terpakai"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(persen * 10) / 10}
      aria-valuetext={`${teksPersen(p.persen)} terpakai, ${ukuranFile(p.terpakai)} dari ${ukuranFile(p.kuota)}`}
      className={`w-full overflow-hidden rounded-full bg-latar ${tebal ? 'h-3' : 'h-2'}`}
    >
      {p.terpakai > 0 && (
        <div
          className={`h-full rounded-full ${p.status === 'aman' ? 'bg-emas' : 'bg-merah'}`}
          // Sekecil apa pun tetap terlihat sedikit, supaya tidak terkesan kosong
          style={{ width: `max(${persen}%, 4px)` }}
        />
      )}
    </div>
  )
}

/**
 * Baris ringkas di bagian foto (papan Audit): "Penyimpanan foto · 86 KB dari 1 GB" + bar.
 * Ketuk untuk rincian. Tidak tampil bila angka belum/ gagal dimuat (bukan hal utama di sini).
 */
export function PenyimpananRingkas() {
  const q = usePemakaianPenyimpanan()
  if (!q.isSuccess) return null
  const p = q.data
  return (
    <Link
      to="/pengaturan/penyimpanan"
      className="flex min-h-11 flex-col justify-center gap-1.5 rounded-tombol py-1 text-teks no-underline hover:bg-latar"
    >
      <span className="flex flex-wrap items-baseline justify-between gap-x-2 text-[12px]">
        <span className="font-semibold text-teks-3 underline underline-offset-4">Penyimpanan foto</span>
        <span className="text-teks-2 tabular-nums">
          {ukuranFile(p.terpakai)} dari {ukuranFile(p.kuota)}
        </span>
      </span>
      <MeterPenyimpanan p={p} />
      {p.status !== 'aman' && (
        <span className="text-[12px] font-bold text-merah">
          {p.status === 'penuh' ? 'Penyimpanan penuh — foto baru bisa gagal tersimpan.' : 'Penyimpanan hampir penuh.'} Owner perlu menghapus foto lama.
        </span>
      )}
    </Link>
  )
}
