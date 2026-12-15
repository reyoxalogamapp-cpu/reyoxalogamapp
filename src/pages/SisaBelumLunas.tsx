import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Badge } from '../components/Badge'
import { DataTerisi } from '../components/DataTerisi'
import { Ikon } from '../components/Ikon'
import { IsiHalaman } from '../components/IsiHalaman'
import { PageHeader } from '../components/PageHeader'
import { Pesan } from '../components/Pesan'
import { TandaBelumLunas } from '../components/TandaBelumLunas'
import { kelasTombol } from '../components/Tombol'
import { useHutangPiutangLunas, useSisaHutangPiutang } from '../hooks/queries/hutangPiutang'
import { useSisaBelumLunas } from '../hooks/queries/sisa'
import { rupiah } from '../lib/format'
import type { JenisNota } from '../lib/hitung'
import { judulCatatan, NAMA_ARAH, type ArahHutang, type BarisHutangPiutang } from '../lib/hutangPiutang'
import { NAMA_JENIS } from '../lib/notaRingkas'
import { ARTI_PIHAK, HARI_LAMA, JUDUL_PIHAK, kelompokkanSisa, teksJumlahSisa, type ItemSisa, type PihakSisa, type RingkasanSisa } from '../lib/sisa'
import { tanggalHariBulan } from '../lib/tanggal'

const ARAH_PIHAK_CATAT: Record<PihakSisa, ArahHutang> = { pembeli: 'piutang', penjual: 'hutang' }

/**
 * /sisa — Hutang & piutang (owner & admin), per customer:
 * - nota yang belum lunas (view `sisa_nota`: DP 0012, "Belum lunas" 0015) → pelunasan di halaman nota
 * - hutang/piutang uang tanpa nota (view `sisa_hutang_piutang`, 0015) → pembayaran di /sisa/hp/:id
 * Umur dihitung dari tanggal nota/catatan; merah bila lewat HARI_LAMA hari.
 */
export default function SisaBelumLunas() {
  const sisa = useSisaBelumLunas()
  const manual = useSisaHutangPiutang()
  const lokasi = useLocation()
  const pesanAwal = (lokasi.state as { pesan?: string } | null)?.pesan ?? null
  return (
    <>
      <PageHeader judul="Hutang & piutang" sub="Nota belum lunas & uang tanpa nota" kembali="/" />
      <IsiHalaman>
        {pesanAwal && <Pesan varian="sukses">{pesanAwal}</Pesan>}
        <DataTerisi query={sisa}>
          {(baris) => (
            <DataTerisi query={manual}>
              {(catatan) => (
                <div className="grid grid-cols-1 items-start gap-3 tablet:grid-cols-2 tablet:gap-4 desktop:gap-6">
                  {(['pembeli', 'penjual'] as const).map((p) => (
                    <BagianSisa key={p} pihak={p} r={kelompokkanSisa(baris, p, new Date(), catatan)} />
                  ))}
                </div>
              )}
            </DataTerisi>
          )}
        </DataTerisi>
        <p className="m-0 text-[12px] text-teks-2">
          Nota yang dipilih &quot;Belum lunas&quot; atau memakai DP muncul di sini sampai dilunasi dari halaman nota. Hutang/piutang uang tanpa
          nota dibayar dari halaman catatannya, boleh dicicil. Umur dihitung dari tanggal nota/catatan; tanda merah = belum lunas lebih dari{' '}
          {HARI_LAMA} hari.
        </p>
        <CatatanLunas />
      </IsiHalaman>
    </>
  )
}

function BagianSisa({ pihak, r }: { pihak: PihakSisa; r: RingkasanSisa }) {
  const id = `judul-sisa-${pihak}`
  const arah = ARAH_PIHAK_CATAT[pihak]
  return (
    <section aria-labelledby={id} className="flex flex-col gap-1 rounded-kartu border border-garis bg-putih p-4 shadow-tipis">
      <h2 id={id} className="m-0 text-[16px] font-extrabold">
        {JUDUL_PIHAK[pihak]}
      </h2>
      <span className="text-[12px] text-teks-2">{ARTI_PIHAK[pihak]}</span>
      <div className="mt-1 flex items-baseline justify-between gap-3">
        <span className="text-[24px] leading-tight font-extrabold tabular-nums">{rupiah(r.total)}</span>
        <span className="shrink-0 text-[13px] text-teks-2">{teksJumlahSisa(r)}</span>
      </div>
      {r.lama > 0 && (
        <span className="flex">
          <Badge varian="merah">
            {r.lama} belum lunas lewat {HARI_LAMA} hari
          </Badge>
        </span>
      )}
      {r.customer.length === 0 ? (
        <p className="m-0 border-t border-garis py-3 text-[14px] text-teks-2">Tidak ada. Semua sudah lunas.</p>
      ) : (
        <ul className="m-0 mt-1 flex list-none flex-col p-0">
          {r.customer.map((c) => (
            <li key={c.customerId ?? c.nama} className="flex flex-col border-t border-garis pt-2.5 pb-1">
              <span className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate font-bold">{c.nama}</span>
                <span className="shrink-0 font-extrabold tabular-nums">{rupiah(c.total)}</span>
              </span>
              <ul className="m-0 flex list-none flex-col p-0">
                {c.item.map((item) => (
                  <li key={item.kunci}>
                    <BarisItem item={item} />
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      <Link to={`/sisa/catat?arah=${arah}`} className={kelasTombol('kedua', 'mt-2 text-[15px]')}>
        + Catat {NAMA_ARAH[arah].toLowerCase()} tanpa nota
      </Link>
    </section>
  )
}

/** Satu nota / catatan tanpa nota: judul + umur, keterangan, sisa. Ketuk untuk melunasi. */
function BarisItem({ item }: { item: ItemSisa }) {
  const n = item.jenis === 'nota' ? item.nota : null
  const h = item.jenis === 'catatan' ? item.catatan : null
  return (
    <Link
      to={n ? `/nota/${n.nota_id}` : `/sisa/hp/${h!.id}`}
      className="flex min-h-11 items-center justify-between gap-2 text-teks no-underline hover:bg-latar"
    >
      <span className="flex min-w-0 flex-col">
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="truncate text-[14px] font-semibold text-emas-tua underline underline-offset-4">{n ? n.nomor : judulCatatan(h!)}</span>
          <TandaBelumLunas tanggal={item.tanggal} ringkas />
        </span>
        <span className="truncate text-[12px] text-teks-2 tabular-nums">
          {n
            ? `${NAMA_JENIS[n.jenis as JenisNota]} · ${tanggalHariBulan(n.tanggal)} · total ${rupiah(n.tagihan)}`
            : [tanggalHariBulan(item.tanggal), `jumlah ${rupiah(h!.jumlah)}`, h!.keterangan].filter(Boolean).join(' · ')}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-1 text-[14px] font-bold tabular-nums">
        {rupiah(item.sisa)}
        <Ikon nama="lanjut" ukuran={16} tebal={2} />
      </span>
    </Link>
  )
}

/** Catatan tanpa nota yang sudah lunas (dimuat saat dibuka), untuk dibuka lagi bila ada yang salah catat. */
function CatatanLunas() {
  const [buka, setBuka] = useState(false)
  const lunas = useHutangPiutangLunas(buka)
  return (
    <details
      className="rounded-kartu border border-garis bg-putih shadow-tipis"
      onToggle={(e) => setBuka((e.currentTarget as HTMLDetailsElement).open)}
    >
      <summary className="flex min-h-12 cursor-pointer items-center px-4 text-[14px] font-bold">Catatan tanpa nota yang sudah lunas</summary>
      <div className="px-4 pb-3">
        {buka && (
          <DataTerisi query={lunas}>
            {(daftar) =>
              daftar.length === 0 ? (
                <p className="m-0 border-t border-garis py-3 text-[14px] text-teks-2">Belum ada.</p>
              ) : (
                <ul className="m-0 flex list-none flex-col p-0">
                  {daftar.map((h) => (
                    <li key={h.id} className="border-t border-garis">
                      <BarisLunas h={h} />
                    </li>
                  ))}
                </ul>
              )
            }
          </DataTerisi>
        )}
      </div>
    </details>
  )
}

function BarisLunas({ h }: { h: BarisHutangPiutang }) {
  return (
    <Link to={`/sisa/hp/${h.id}`} className="flex min-h-11 items-center justify-between gap-2 py-1 text-teks no-underline hover:bg-latar">
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-[14px] font-semibold">{h.customer_nama ?? '—'}</span>
        <span className="truncate text-[12px] text-teks-2 tabular-nums">
          {judulCatatan(h)} · {tanggalHariBulan(`${h.tanggal}T00:00:00+07:00`)}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-1 text-[14px] font-bold tabular-nums">
        {rupiah(h.jumlah)}
        <Ikon nama="lanjut" ukuran={16} tebal={2} />
      </span>
    </Link>
  )
}
