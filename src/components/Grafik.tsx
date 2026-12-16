/**
 * Grafik ringan tanpa pustaka (HTML/SVG), warna hanya dari token SPEC 8.2:
 * emas = seri utama, teks-2 = seri pembanding (bentuk "penekanan"), hijau/merah = plus/minus,
 * garis-garis grid = token garis. Tanda tipis, ujung batang membulat 4 px, grid garis rambut,
 * teks memakai warna teks (bukan warna data). Setiap nilai juga terbaca tanpa hover.
 */
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { rpRingkas, sumbuRapi, type Hari } from '../lib/grafik'
import { rupiah } from '../lib/format'
import { tanggalPanjangDari } from '../lib/tanggal'

// ---------------------------------------------------------------- grafik mini (Beranda)

const fHariBulan = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const hariBulan = (t: string) => fHariBulan.format(new Date(`${t}T12:00:00Z`))

/**
 * Batang mini 7 hari (bukan grafik rinci): hari-hari lalu redup, hari ini disorot.
 * Tidak ada sumbu; nilai lengkap dibacakan lewat label aksesibel.
 * `animasi` = batang tumbuh dari bawah satu per satu (Beranda), mulai setelah `jeda` ms.
 */
export function MiniBatang({
  nilai,
  tanggal,
  label,
  gelap = false,
  animasi = false,
  jeda = 0,
}: {
  nilai: number[]
  tanggal: string[]
  label: string
  gelap?: boolean
  animasi?: boolean
  jeda?: number
}) {
  const maks = Math.max(...nilai, 0)
  const ringkas = nilai.map((n, i) => `${hariBulan(tanggal[i])} ${rupiah(n)}`).join(', ')
  return (
    <div role="img" aria-label={`${label} 7 hari terakhir: ${ringkas}`} className="flex h-7 items-end gap-[3px] tablet:h-10">
      {nilai.map((n, i) => {
        const hariIni = i === nilai.length - 1
        const tinggi = maks > 0 && n > 0 ? Math.max(12, (n / maks) * 100) : 0
        return (
          <span
            key={tanggal[i]}
            className={`w-full max-w-2.5 rounded-t-[3px] tablet:max-w-5 ${animasi ? 'origin-bottom animate-tumbuh' : ''} ${
              tinggi === 0
                ? hariIni
                  ? gelap
                    ? 'h-[3px] bg-emas-terang'
                    : 'h-[3px] bg-emas'
                  : gelap
                    ? 'h-[2px] bg-krem-garis/25'
                    : 'h-[2px] bg-garis'
                : hariIni
                  ? gelap
                    ? 'bg-emas-terang'
                    : 'bg-emas'
                  : gelap
                    ? 'bg-krem-garis/45'
                    : 'bg-garis-2'
            }`}
            style={{ height: tinggi ? `${tinggi}%` : undefined, animationDelay: animasi ? `${jeda + i * 55}ms` : undefined }}
          />
        )
      })}
    </div>
  )
}

/**
 * Bar tipis 8 px (meter): panjang = nilai ÷ maks. Warna isi = identitas (mis. warna logam).
 * `animasi` = terisi dari kiri setelah `jeda` ms (Beranda).
 */
export function BarMeter({ nilai, maks, warna, animasi = false, jeda = 0 }: { nilai: number; maks: number; warna?: string; animasi?: boolean; jeda?: number }) {
  const persen = maks > 0 ? Math.max(0, Math.min(100, (nilai / maks) * 100)) : 0
  return (
    <span aria-hidden="true" className="block h-2 w-full overflow-hidden rounded-full bg-latar">
      {persen > 0 && (
        <span
          className={`block h-full rounded-full ${animasi ? 'origin-left animate-isi' : ''}`}
          style={{ width: `${Math.max(persen, 2)}%`, background: warna ?? 'var(--color-emas)', animationDelay: animasi ? `${jeda}ms` : undefined }}
        />
      )}
    </span>
  )
}

// ---------------------------------------------------------------- batang plus/minus

export interface BarisBatang {
  kunci: string
  label: ReactNode
  nilai: number
  /** Titik warna identitas (mis. warna logam) di depan label */
  titik?: string | null
  /** Baris jumlah (tebal, bergaris atas) */
  jumlah?: boolean
}

/**
 * Batang horizontal dari garis nol: plus ke kanan, minus ke kiri. Untuk "dari mana laba"
 * dan "untung per logam". Nilai tertulis di setiap baris (≤ 8 baris), jadi tidak bergantung warna.
 */
export function GrafikBatang({
  baris,
  warnaPlus = 'emas',
  format = rupiah,
}: {
  baris: BarisBatang[]
  /** emas = seri biasa; hijau = untung (plus) */
  warnaPlus?: 'emas' | 'hijau'
  format?: (n: number) => string
}) {
  const min = Math.min(0, ...baris.map((b) => b.nilai))
  const maks = Math.max(0, ...baris.map((b) => b.nilai))
  const rentang = maks - min || 1
  const nol = (-min / rentang) * 100
  const plus = warnaPlus === 'hijau' ? 'bg-hijau' : 'bg-emas'
  return (
    <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
      {baris.map((b) => {
        const lebar = (Math.abs(b.nilai) / rentang) * 100
        const kiri = b.nilai >= 0 ? nol : nol - lebar
        const tanda = b.nilai > 0 ? '+' : ''
        return (
          <li key={b.kunci} className={`flex flex-col gap-1 ${b.jumlah ? 'border-t border-garis pt-2.5' : ''}`}>
            <div className="flex items-baseline justify-between gap-3">
              <span className={`flex min-w-0 items-center gap-2 text-[13px] ${b.jumlah ? 'font-extrabold text-teks' : 'font-semibold text-teks-3'}`}>
                {b.titik && <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: b.titik }} />}
                <span className="min-w-0 wrap-anywhere">{b.label}</span>
              </span>
              <span className={`shrink-0 tabular-nums ${b.jumlah ? 'text-[15px] font-extrabold' : 'text-[13px] font-bold'} text-teks`}>
                {tanda}
                {format(b.nilai)}
              </span>
            </div>
            <div aria-hidden="true" className="relative h-2.5">
              {min < 0 && maks > 0 && <span className="absolute inset-y-[-3px] w-px bg-garis-2" style={{ left: `${nol}%` }} />}
              {b.nilai !== 0 && (
                <span
                  className={`absolute inset-y-0 ${b.nilai >= 0 ? `${plus} rounded-r-[4px]` : 'rounded-l-[4px] bg-merah'}`}
                  style={{ left: `${kiri}%`, width: `${Math.max(lebar, 0.8)}%` }}
                />
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

// ---------------------------------------------------------------- kolom per hari

function useLebar<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [lebar, setLebar] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setLebar(Math.floor(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return { ref, lebar }
}

const SERI = [
  { kunci: 'jual' as const, nama: 'Penjualan', isi: 'var(--color-emas)', kelas: 'bg-emas' },
  { kunci: 'beli' as const, nama: 'Pembelian', isi: 'var(--color-teks-2)', kelas: 'bg-teks-2' },
]

/** Kolom dengan ujung atas membulat & dasar persegi (menempel garis nol). */
function kolom(x: number, lebar: number, atas: number, dasar: number): string {
  const r = Math.min(3, lebar / 2, dasar - atas)
  return `M${x},${dasar} L${x},${atas + r} Q${x},${atas} ${x + r},${atas} L${x + lebar - r},${atas} Q${x + lebar},${atas} ${x + lebar},${atas + r} L${x + lebar},${dasar} Z`
}

/**
 * Penjualan (emas) & pembelian (abu) per hari sebagai dua kolom tipis per hari, satu sumbu Rupiah.
 * Seluruh lebar satu hari adalah area sentuh: hari itu disorot dan tooltip menampilkan kedua nilai.
 * Panah kiri/kanan saat fokus. Tabel lengkap tersedia di bawahnya.
 */
export function GrafikHarian({ hari }: { hari: Hari[] }) {
  const { ref, lebar } = useLebar<HTMLDivElement>()
  const [aktif, setAktif] = useState<number | null>(null)
  const idTabel = useId()
  const TINGGI = 170
  const BAWAH = 22
  const KIRI = 46
  const KANAN = 6
  const ATAS = 8
  const maks = Math.max(0, ...hari.flatMap((h) => [h.jual, h.beli]))
  const garisY = sumbuRapi(maks, 4)
  const atas = garisY.at(-1) || 1
  const lebarPlot = Math.max(lebar - KIRI - KANAN, 10)
  const slot = lebarPlot / Math.max(hari.length, 1)
  const batang = Math.max(2, Math.min(12, (slot - 4) / 2))
  const tengah = (i: number) => KIRI + slot * (i + 0.5)
  const y = (v: number) => ATAS + (1 - v / atas) * (TINGGI - ATAS)
  const tanda = hari.length <= 8 ? hari.map((_, i) => i) : [0, Math.round((hari.length - 1) / 3), Math.round(((hari.length - 1) * 2) / 3), hari.length - 1]
  const terpilih = aktif == null ? null : hari[aktif]
  const totalJual = hari.reduce((s, h) => s + h.jual, 0)
  const totalBeli = hari.reduce((s, h) => s + h.beli, 0)

  function dariPointer(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    const i = Math.floor((e.clientX - r.left - KIRI) / slot)
    setAktif(i >= 0 && i < hari.length ? i : null)
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-teks-3">
        {SERI.map((s) => (
          <span key={s.kunci} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`size-2.5 rounded-[2px] ${s.kelas}`} />
            {s.nama} <strong className="font-bold text-teks tabular-nums">{rupiah(s.kunci === 'jual' ? totalJual : totalBeli)}</strong>
          </span>
        ))}
      </div>
      <div ref={ref} className="relative w-full" style={{ height: TINGGI + BAWAH }}>
        {lebar > 0 && (
          <svg
            width={lebar}
            height={TINGGI + BAWAH}
            role="img"
            aria-label={`Penjualan ${rupiah(totalJual)} dan pembelian ${rupiah(totalBeli)} selama ${hari.length} hari. Rincian per hari ada di tabel di bawah grafik.`}
            aria-describedby={idTabel}
            tabIndex={0}
            className="touch-pan-y outline-none focus-visible:outline-2 focus-visible:outline-emas-tua"
            onPointerMove={dariPointer}
            onPointerDown={dariPointer}
            onPointerLeave={() => setAktif(null)}
            onBlur={() => setAktif(null)}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
              e.preventDefault()
              const awal = aktif ?? hari.length - 1
              setAktif(Math.max(0, Math.min(hari.length - 1, awal + (e.key === 'ArrowRight' ? 1 : -1))))
            }}
          >
            {aktif != null && <rect x={KIRI + slot * aktif} y={ATAS} width={slot} height={TINGGI - ATAS} fill="var(--color-latar)" />}
            {garisY.map((v) => (
              <g key={v}>
                <line x1={KIRI} x2={lebar - KANAN} y1={y(v)} y2={y(v)} stroke="var(--color-garis)" strokeWidth={1} shapeRendering="crispEdges" />
                <text x={KIRI - 6} y={y(v) + 4} textAnchor="end" fontSize={11} fill="var(--color-teks-2)">
                  {rpRingkas(v)}
                </text>
              </g>
            ))}
            {tanda.map((i) => (
              // Label pertama & terakhir rata ke tepi plot supaya tidak terpotong
              <text
                key={i}
                x={hari.length > 1 && i === 0 ? KIRI : hari.length > 1 && i === hari.length - 1 ? lebar - KANAN : tengah(i)}
                y={TINGGI + 16}
                textAnchor={hari.length > 1 && i === 0 ? 'start' : hari.length > 1 && i === hari.length - 1 ? 'end' : 'middle'}
                fontSize={11}
                fill="var(--color-teks-2)"
              >
                {hariBulan(hari[i].tanggal)}
              </text>
            ))}
            {hari.map((h, i) =>
              SERI.map((s, j) => {
                const v = h[s.kunci]
                if (!(v > 0)) return null
                const x = j === 0 ? tengah(i) - batang - 1 : tengah(i) + 1
                const yAtas = Math.min(y(v), TINGGI - 2)
                return <path key={`${h.tanggal}-${s.kunci}`} data-seri={s.kunci} d={kolom(x, batang, yAtas, TINGGI)} fill={s.isi} />
              }),
            )}
          </svg>
        )}
        {terpilih && aktif != null && (
          <div
            role="status"
            className="pointer-events-none absolute top-0 z-10 flex min-w-40 flex-col gap-1 rounded-tombol border border-garis bg-putih px-3 py-2 shadow-tipis"
            style={tengah(aktif) > lebar / 2 ? { right: lebar - KIRI - slot * aktif + 8 } : { left: KIRI + slot * (aktif + 1) + 8 }}
          >
            <span className="text-[12px] font-semibold text-teks-2">{tanggalPanjangDari(terpilih.tanggal)}</span>
            {SERI.map((s) => (
              <span key={s.kunci} className="flex items-center gap-2 text-[12px] text-teks-2">
                <span aria-hidden="true" className={`h-[3px] w-3 rounded-full ${s.kelas}`} />
                <strong className="text-[14px] font-extrabold text-teks">{rupiah(terpilih[s.kunci])}</strong>
                {s.nama}
              </span>
            ))}
          </div>
        )}
      </div>
      <details className="group">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 text-[13px] font-bold text-emas-tua underline underline-offset-4 [&::-webkit-details-marker]:hidden">
          Lihat tabel per hari
        </summary>
        <div id={idTabel} className="max-h-64 overflow-y-auto">
          <table className="w-full border-collapse text-[13px] tabular-nums">
            <thead className="sticky top-0 bg-putih">
              <tr className="text-[12px] font-bold text-teks-2">
                <th scope="col" className="py-2 text-left">
                  Tanggal
                </th>
                <th scope="col" className="py-2 text-right">
                  Penjualan
                </th>
                <th scope="col" className="py-2 text-right">
                  Pembelian
                </th>
              </tr>
            </thead>
            <tbody>
              {hari
                .filter((h) => h.jual || h.beli)
                .map((h) => (
                  <tr key={h.tanggal} className="border-t border-garis">
                    <th scope="row" className="py-1.5 text-left font-semibold">
                      {hariBulan(h.tanggal)}
                    </th>
                    <td className="py-1.5 text-right">{rupiah(h.jual)}</td>
                    <td className="py-1.5 text-right">{rupiah(h.beli)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}
