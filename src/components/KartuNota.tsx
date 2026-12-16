import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Badge } from './Badge'
import { Ikon, type NamaIkon } from './Ikon'
import { Sorot } from './Sorot'
import { TandaBelumLunas } from './TandaBelumLunas'
import { TandaLunas } from './TandaLunas'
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
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-garis bg-latar px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap text-teks tabular-nums">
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
        <TandaLunas />
      )}
      {(n.jumlah_ubah ?? 0) > 0 && <Badge varian="abu">Diubah</Badge>}
    </span>
  )
}

/**
 * Semua logam nota dalam satu baris yang bisa digeser ke samping, supaya nota dengan banyak logam
 * tidak memanjangkan kartu/baris tabel. Tepi memudar menandakan masih ada logam di sisi itu, dan
 * lencana "+N" di kanan menyebut berapa logam yang belum terlihat.
 */
export function DeretLogam({ logam }: { logam: LogamDalamNota[] }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [tepi, setTepi] = useState({ kiri: false, kanan: false, sisa: 0 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const cek = () => {
      const kiri = el.scrollLeft > 1
      const batas = el.scrollLeft + el.clientWidth
      const kanan = batas < el.scrollWidth - 1
      // Logam di sisi kanan yang lebih dari separuhnya belum terlihat
      let sisa = 0
      for (const c of el.children) {
        const h = c as HTMLElement
        if (h.offsetLeft + h.offsetWidth / 2 > batas) sisa++
      }
      setTepi((t) => (t.kiri === kiri && t.kanan === kanan && t.sisa === sisa ? t : { kiri, kanan, sisa }))
    }
    cek()
    el.addEventListener('scroll', cek, { passive: true })
    const ro = new ResizeObserver(cek)
    ro.observe(el)
    return () => {
      el.removeEventListener('scroll', cek)
      ro.disconnect()
    }
  }, [logam.length])
  const pudar =
    tepi.kiri || tepi.kanan
      ? `linear-gradient(to right, ${tepi.kiri ? 'transparent 0, #000 24px' : '#000 0'}, ${tepi.kanan ? '#000 calc(100% - 32px), transparent 100%' : '#000 100%'})`
      : undefined
  return (
    <span className="flex min-w-0 items-start gap-1">
      <span
        ref={ref}
        data-gulir={tepi.kiri || tepi.kanan ? '' : undefined}
        className="gulir-tipis relative flex min-w-0 flex-1 gap-1.5 overflow-x-auto overscroll-x-contain data-gulir:pb-1"
        style={{ maskImage: pudar, WebkitMaskImage: pudar }}
      >
        {logam.map((l) => (
          <ChipLogam key={l.nama} l={l} />
        ))}
      </span>
      {tepi.sisa > 0 && (
        <span
          key={tepi.sisa}
          aria-hidden="true"
          className="flex h-[22px] shrink-0 animate-pop items-center rounded-full border border-krem-garis bg-krem px-1.5 text-[11px] font-extrabold text-emas-gelap tabular-nums"
        >
          +{tepi.sisa}
        </span>
      )}
    </span>
  )
}

/**
 * Kartu nota di Daftar nota (HP & tablet): nama penjual/pembeli besar di depan, total, nomor & jenis,
 * logam beserta beratnya, status bayar, dan untung (owner).
 */
export function KartuNota({ n, owner, namaPencatat, cari }: { n: NotaRingkas; owner: boolean; namaPencatat?: string; cari?: string }) {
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
          <strong className="min-w-0 text-[17px] leading-snug font-extrabold wrap-break-word">
            <Sorot teks={namaCustomer(n)} cari={cari} />
          </strong>
          <strong className={`shrink-0 text-[17px] leading-snug font-extrabold tabular-nums ${batal ? 'text-teks-2 line-through' : ''}`}>
            {rupiah(n.total)}
          </strong>
        </span>
        <span className="flex flex-wrap items-center gap-x-1.5 text-[12px] text-teks-2 tabular-nums">
          <span className="font-extrabold text-emas-tua">
            <Sorot teks={n.nomor} cari={cari} />
          </span>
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
        {logam.length > 0 && <DeretLogam logam={logam} />}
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
