import { Link } from 'react-router'
import { Badge } from './Badge'
import { Ikon, type NamaIkon } from './Ikon'
import { TandaBelumLunas } from './TandaBelumLunas'
import { angkaKg, rupiah } from '../lib/format'
import type { JenisNota } from '../lib/hitung'
import { NAMA_JENIS, labelPihak, logamNota, namaCustomer, type LogamDalamNota, type NotaRingkas } from '../lib/notaRingkas'
import { sisiSisa } from '../lib/sisa'
import { jam } from '../lib/tanggal'

/** Ikon & warna jenis nota: beli = barang masuk (krem), jual = barang keluar (hitam), langsung = tukar (abu). */
export const GAYA_JENIS: Record<JenisNota, { ikon: NamaIkon; kelas: string }> = {
  beli: { ikon: 'masuk', kelas: 'bg-krem text-emas-gelap' },
  jual: { ikon: 'keluarBarang', kelas: 'bg-hitam text-emas-terang' },
  langsung: { ikon: 'tukar', kelas: 'border border-garis-2 bg-latar text-teks-3' },
}

/** Sisa belum lunas semua pihak (0 = lunas / nota batal) */
export function sisaNota(n: NotaRingkas): number {
  return sisiSisa(n, n.pelunasan).reduce((s, x) => s + Math.max(x.sisa, 0), 0)
}

/** Lencana logam: titik warna + nama + berat */
export function ChipLogam({ l }: { l: LogamDalamNota }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-garis bg-latar px-2 py-0.5 text-[12px] font-semibold text-teks tabular-nums">
      <span aria-hidden="true" className="size-2 shrink-0 rounded-full border border-garis-2" style={{ background: l.warna ?? undefined }} />
      <span className="truncate">{l.nama}</span>
      {l.kg != null && <span className="shrink-0 text-teks-2">{angkaKg(l.kg)} kg</span>}
    </span>
  )
}

/** Status bayar & nota: Dibatalkan / Belum lunas · N hari + sisa / Lunas, plus Diubah. */
export function StatusNota({ n }: { n: NotaRingkas }) {
  const batal = n.status === 'batal'
  const sisa = sisaNota(n)
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {batal ? (
        <Badge varian="merah">Dibatalkan</Badge>
      ) : sisa > 0 ? (
        <>
          <TandaBelumLunas tanggal={n.tanggal} />
          <span className="text-[12px] font-bold text-teks tabular-nums">sisa {rupiah(sisa)}</span>
        </>
      ) : (
        <Badge varian="hijau">Lunas</Badge>
      )}
      {(n.jumlah_ubah ?? 0) > 0 && <Badge varian="abu">Diubah</Badge>}
    </span>
  )
}

const MAKS_CHIP = 3

/**
 * Kartu nota di Daftar nota (HP & tablet): nama penjual/pembeli besar di depan, total, nomor & jenis,
 * logam beserta beratnya, status bayar, dan untung (owner).
 */
export function KartuNota({ n, owner, namaPencatat }: { n: NotaRingkas; owner: boolean; namaPencatat?: string }) {
  const jenis = n.jenis as JenisNota
  const gaya = GAYA_JENIS[jenis] ?? GAYA_JENIS.beli
  const batal = n.status === 'batal'
  const logam = logamNota(n)
  const untung = owner && !batal && jenis !== 'beli' ? n.untung : null
  return (
    <Link
      to={`/nota/${n.id}`}
      aria-label={`${n.nomor} · ${NAMA_JENIS[jenis]} · ${namaCustomer(n)} · ${rupiah(n.total)}`}
      className="flex gap-3 rounded-kartu border border-garis bg-putih p-3.5 text-teks no-underline shadow-tipis transition-colors hover:border-emas-garis focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emas-tua"
    >
      <span aria-hidden="true" className={`flex size-11 shrink-0 items-center justify-center rounded-full ${gaya.kelas} ${batal ? 'opacity-50' : ''}`}>
        <Ikon nama={gaya.ikon} ukuran={20} tebal={2.1} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex items-baseline justify-between gap-2 text-[11px] font-bold tracking-wide text-teks-2 uppercase">
          <span className="truncate">{labelPihak(jenis)}</span>
          <span className="shrink-0 tracking-normal tabular-nums normal-case">{jam(n.tanggal)}</span>
        </span>
        <span className="flex items-start justify-between gap-3">
          <strong className="min-w-0 text-[17px] leading-snug font-extrabold wrap-break-word">{namaCustomer(n)}</strong>
          <strong className={`shrink-0 text-[17px] leading-snug font-extrabold tabular-nums ${batal ? 'text-teks-2 line-through' : ''}`}>
            {rupiah(n.total)}
          </strong>
        </span>
        <span className="flex flex-wrap items-center gap-x-1.5 text-[12px] text-teks-2 tabular-nums">
          <span className="font-extrabold text-emas-tua">{n.nomor}</span>
          <span aria-hidden="true">·</span>
          <span>{NAMA_JENIS[jenis]}</span>
          {n.pembayaran === 'transfer' && (
            <>
              <span aria-hidden="true">·</span>
              <span>Transfer</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>{angkaKg(n.total_berat)} kg</span>
          {namaPencatat && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">oleh {namaPencatat}</span>
            </>
          )}
        </span>
        {logam.length > 0 && (
          <span className="flex flex-wrap gap-1.5">
            {logam.slice(0, MAKS_CHIP).map((l) => (
              <ChipLogam key={l.nama} l={l} />
            ))}
            {logam.length > MAKS_CHIP && (
              <span className="inline-flex items-center rounded-full px-1.5 text-[12px] font-semibold text-teks-2">
                +{logam.length - MAKS_CHIP} logam
              </span>
            )}
          </span>
        )}
        <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <StatusNota n={n} />
          {untung != null && (
            <span className={`text-[12px] font-bold tabular-nums ${untung < 0 ? 'text-merah' : 'text-hijau'}`}>
              {untung < 0 ? 'rugi' : '+untung'} {rupiah(Math.abs(untung))}
            </span>
          )}
        </span>
      </span>
    </Link>
  )
}
