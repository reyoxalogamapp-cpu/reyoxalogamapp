import type { CSSProperties } from 'react'
import { angka, angkaKg, rupiah } from '../lib/format'
import { tanggalJamNota } from '../lib/tanggal'
import { tanpaContoh } from '../lib/teks'
import { terbilang } from '../lib/terbilang'
import { CAP, TURUN_CAP } from '../lib/capLunas'
import { CapLunas } from './CapLunas'
import { Logo } from './Logo'

export interface BarisKertas {
  nama: string
  kotor: number
  potongan: number
  bersih: number
  /** Harga per kg yang tercetak (beli: harga beli; jual: harga jual) */
  harga: number
  jumlah: number
}

export interface KertasA4Props {
  usaha: { nama: string; alamat: string; wa: string; logoUrl: string | null; catatan: string }
  judul: 'NOTA BELI' | 'NOTA JUAL'
  /** null = belum disimpan ("No. otomatis") */
  nomor: string | null
  waktu: Date | string
  pihak: { label: 'Penjual' | 'Pembeli'; nama: string | null; detail?: string | null }
  pembayaran: 'tunai' | 'transfer'
  dicatatOleh: string
  baris: BarisKertas[]
  totalBerat: number
  total: number
  /** DP (uang muka); 0 = tanpa DP. Bila ada, tercetak DP dan SISA (total − DP) di bawah TOTAL. */
  dp?: number
  /** Belum lunas saat nota: baris DP & SISA tetap tampil walau DP 0 */
  belumLunas?: boolean
  /** Nota dibatalkan: cap "DIBATALKAN" merah miring (SPEC 7 & 9) */
  batal?: boolean
  /** Tanggal lunas "YYYY-MM-DD": cap LUNAS hijau di atas tanda tangan "Hormat kami" */
  lunas?: string | null
  /** Cap LUNAS dihentakkan sekali saat muncul (pratinjau di layar saja, bukan cetak) */
  animasi?: boolean
}

const BARIS_MINIMAL = 4

/** Ukuran dalam milimeter kertas A4 (lebar 210 mm = lebar wadah). */
const mm = (n: number) => `calc(var(--mm) * ${n})`
/** Ukuran huruf dalam point (1 pt = 0,3528 mm). */
const pt = (n: number) => mm(n * 0.3528)

/**
 * Pratinjau nota A4 (SPEC 8.4 `KertasA4`, papan NotaPDF): kop berlogo, garis emas,
 * kotak penjual/pembeli & pembayaran, tabel, terbilang, total, tanda tangan.
 * Ukuran mengikuti lebar wadah, seperti kertas yang dikecilkan. Untung tidak pernah tercetak.
 */
export function KertasA4({
  usaha,
  judul,
  nomor,
  waktu,
  pihak,
  pembayaran,
  dicatatOleh,
  baris,
  totalBerat,
  total,
  dp = 0,
  belumLunas = false,
  batal = false,
  lunas = null,
  animasi = false,
}: KertasA4Props) {
  const alamat = tanpaContoh(usaha.alamat).trim()
  const wa = tanpaContoh(usaha.wa).trim()
  const kosong = Math.max(0, BARIS_MINIMAL - baris.length)
  const sel: CSSProperties = { padding: `${mm(2.6)} ${mm(2.4)}` }

  return (
    <div className="@container w-full">
      <article
        aria-label={`Pratinjau ${judul.toLowerCase()}`}
        className="relative flex w-full flex-col overflow-hidden bg-putih font-sans text-teks shadow-[0_2px_14px_rgb(0_0_0/0.14)] tabular-nums"
        style={{ '--mm': 'calc(100cqw / 210)', minHeight: mm(297), padding: mm(16), fontSize: pt(10), borderRadius: mm(1.2) } as CSSProperties}
      >
        {batal && (
          <span
            aria-label="Nota dibatalkan"
            className="pointer-events-none absolute top-1/2 left-1/2 font-extrabold whitespace-nowrap text-merah opacity-25"
            style={{ fontSize: pt(64), transform: 'translate(-50%, -50%) rotate(-30deg)' }}
          >
            DIBATALKAN
          </span>
        )}
        {/* Kop */}
        <header className="flex items-start justify-between" style={{ gap: mm(6) }}>
          <div className="flex min-w-0 items-center" style={{ gap: mm(4.5) }}>
            <Logo key={usaha.logoUrl ?? 'bawaan'} ukuran={mm(26)} src={usaha.logoUrl} />
            <div className="flex min-w-0 flex-col" style={{ gap: mm(0.8) }}>
              <span className="leading-tight font-extrabold" style={{ fontSize: pt(18) }}>
                {usaha.nama}
              </span>
              {alamat && (
                <span className="text-teks-2" style={{ fontSize: pt(9.5) }}>
                  {alamat}
                </span>
              )}
              {wa && (
                <span className="text-teks-2" style={{ fontSize: pt(9.5) }}>
                  WA {wa}
                </span>
              )}
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end text-right" style={{ gap: mm(0.8) }}>
            <span className="leading-none font-extrabold text-emas-tua" style={{ fontSize: pt(22) }}>
              {judul}
            </span>
            <span>
              No. <strong className="font-extrabold">{nomor ?? '(otomatis)'}</strong>
            </span>
            <span>{tanggalJamNota(waktu)}</span>
          </div>
        </header>

        <div className="bg-emas" style={{ height: mm(1), margin: `${mm(7)} 0 ${mm(9)}` }} />

        {/* Penjual/pembeli & pembayaran */}
        <div className="grid grid-cols-2" style={{ gap: mm(5) }}>
          <div className="flex flex-col bg-latar" style={{ padding: mm(5), borderRadius: mm(2), gap: mm(1) }}>
            <span className="font-bold tracking-wide text-teks-2 uppercase" style={{ fontSize: pt(8) }}>
              {pihak.label}
            </span>
            <span className="font-extrabold wrap-anywhere" style={{ fontSize: pt(12) }}>
              {pihak.nama ?? '—'}
            </span>
            {pihak.detail && (
              <span className="text-teks-2 wrap-anywhere" style={{ fontSize: pt(9.5) }}>
                {pihak.detail}
              </span>
            )}
          </div>
          <div className="flex flex-col bg-latar" style={{ padding: mm(5), borderRadius: mm(2), gap: mm(1) }}>
            <span className="font-bold tracking-wide text-teks-2 uppercase" style={{ fontSize: pt(8) }}>
              Pembayaran
            </span>
            <span className="font-extrabold" style={{ fontSize: pt(12) }}>
              {pembayaran === 'transfer' ? 'Transfer' : 'Tunai'}
            </span>
            <span className="text-teks-2" style={{ fontSize: pt(9.5) }}>
              Dicatat oleh: {dicatatOleh}
            </span>
          </div>
        </div>

        {/* Tabel */}
        <table className="w-full table-fixed border-collapse" style={{ marginTop: mm(8) }}>
          <colgroup>
            <col style={{ width: '6%' }} />
            <col style={{ width: '19%' }} />
            <col style={{ width: '13%' }} />
            <col style={{ width: '14%' }} />
            <col style={{ width: '12%' }} />
            <col style={{ width: '17%' }} />
            <col style={{ width: '19%' }} />
          </colgroup>
          <thead>
            <tr className="bg-hitam text-left text-putih" style={{ fontSize: pt(9.5) }}>
              {['No', 'Jenis logam', 'Timbang (kg)', 'Potongan (kg)', 'Bersih (kg)', 'Harga/kg (Rp)', 'Jumlah (Rp)'].map((h, i) => (
                <th key={h} scope="col" className={`font-bold ${i >= 2 ? 'text-right' : ''}`} style={sel}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {baris.map((b, i) => (
              <tr key={i} className="border-b border-garis-2">
                <td style={sel}>{i + 1}</td>
                <td className="font-bold wrap-anywhere" style={sel}>
                  {b.nama}
                </td>
                <td className="text-right" style={sel}>
                  {angkaKg(b.kotor)}
                </td>
                <td className="text-right" style={sel}>
                  {angkaKg(b.potongan)}
                </td>
                <td className="text-right" style={sel}>
                  {angkaKg(b.bersih)}
                </td>
                <td className="text-right" style={sel}>
                  {angka(b.harga)}
                </td>
                <td className="text-right font-extrabold" style={sel}>
                  {angka(b.jumlah)}
                </td>
              </tr>
            ))}
            {Array.from({ length: kosong }, (_, i) => (
              <tr key={`kosong-${i}`} aria-hidden="true" className="border-b border-garis-2">
                <td colSpan={7} style={{ ...sel, height: mm(8.5) }} />
              </tr>
            ))}
          </tbody>
        </table>

        {/* Terbilang & total */}
        <div className="grid grid-cols-[1.15fr_1fr]" style={{ gap: mm(9), marginTop: mm(8) }}>
          <div className="flex flex-col" style={{ gap: mm(1.5) }}>
            <span className="font-bold tracking-wide text-teks-2 uppercase" style={{ fontSize: pt(8) }}>
              Terbilang
            </span>
            <span className="italic" style={{ fontSize: pt(11) }}>
              {terbilang(total)}
            </span>
            {usaha.catatan && (
              <span className="text-teks-2" style={{ fontSize: pt(8.5), marginTop: mm(2) }}>
                {usaha.catatan}
              </span>
            )}
          </div>
          <div className="flex flex-col">
            <div className="flex justify-between" style={{ paddingBottom: mm(2.5) }}>
              <span>Total berat bersih</span>
              <strong className="font-extrabold">{angkaKg(totalBerat)} kg</strong>
            </div>
            <div className="flex items-baseline justify-between border-hitam" style={{ borderTopWidth: mm(0.8), paddingTop: mm(3) }}>
              <span className="font-extrabold" style={{ fontSize: pt(14) }}>
                TOTAL
              </span>
              <span className="font-extrabold" style={{ fontSize: pt(16) }}>
                {rupiah(total)}
              </span>
            </div>
            {(dp > 0 || belumLunas) && (
              <>
                <div className="flex items-baseline justify-between" style={{ paddingTop: mm(2.5), fontSize: pt(10) }}>
                  <span>DP (uang muka)</span>
                  <span className="font-bold">−{rupiah(dp)}</span>
                </div>
                <div className="flex items-baseline justify-between border-garis-2" style={{ borderTopWidth: mm(0.3), marginTop: mm(1.5), paddingTop: mm(1.5) }}>
                  <span className="font-extrabold" style={{ fontSize: pt(11) }}>
                    SISA
                  </span>
                  <span className="font-extrabold" style={{ fontSize: pt(13) }}>
                    {rupiah(total - dp)}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Tanda tangan */}
        <div className="mt-auto grid grid-cols-2 text-center" style={{ gap: mm(20), paddingTop: mm(18) }}>
          {[
            { judul: `${pihak.label},`, nama: pihak.nama ?? '', cap: false },
            { judul: 'Hormat kami,', nama: usaha.nama, cap: !batal && !!lunas },
          ].map((t) => (
            <div key={t.judul} className="relative flex flex-col items-center">
              {t.cap && lunas && (
                // Garis dasar "Hormat kami," ± 3,7 mm dari atas kolom; pusat cap TURUN_CAP mm di bawahnya (sama dengan PDF)
                <span className="pointer-events-none absolute left-1/2 -translate-x-1/2" style={{ top: mm(3.7 + TURUN_CAP - CAP.tinggi / 2) }}>
                  <CapLunas tanggal={lunas} animasi={animasi} />
                </span>
              )}
              <span className="font-bold">{t.judul}</span>
              <span className="w-full border-t border-teks" style={{ marginTop: mm(22), paddingTop: mm(2) }}>
                {t.nama}
              </span>
            </div>
          ))}
        </div>

        <footer className="flex justify-between border-t border-garis text-teks-2" style={{ marginTop: mm(10), paddingTop: mm(3), fontSize: pt(8) }}>
          <span>Dicetak dari aplikasi Reyoxa Logam</span>
          {nomor && <span>{nomor}</span>}
        </footer>
      </article>
    </div>
  )
}
