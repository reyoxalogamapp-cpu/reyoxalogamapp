import { useId } from 'react'
import { CAP, ISI_CAP as I } from '../lib/capLunas'
import { tanggalCap } from '../lib/tanggal'

/**
 * Cap "LUNAS" bergaya stempel karet: hijau, miring, bingkai ganda, tinta sedikit berbintik.
 * Dipasang di atas tempat tanda tangan "Hormat kami" pada kertas nota (KertasA4).
 * Ukuran memakai satuan --mm dari KertasA4 supaya ikut mengecil bersama kertas.
 * `animasi` = cap "dihentakkan" ke kertas sekali saat muncul (hanya di pratinjau layar).
 */
export function CapLunas({ tanggal, animasi = false }: { tanggal: string; animasi?: boolean }) {
  const id = `tinta-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const teks = tanggalCap(tanggal)
  const { lebar: w, tinggi: h } = CAP
  return (
    <svg
      role="img"
      aria-label={`Lunas, ${teks}`}
      viewBox={`0 0 ${w} ${h}`}
      className={`block text-hijau ${animasi ? 'animate-cap' : ''}`}
      style={{
        width: `calc(var(--mm) * ${w})`,
        height: `calc(var(--mm) * ${h})`,
        rotate: `-${CAP.miring}deg`,
        mixBlendMode: 'multiply',
        opacity: 0.9,
        overflow: 'visible',
      }}
    >
      <defs>
        {/* Bintik kecil tanpa tinta, seperti stempel karet sungguhan */}
        <filter id={id} x="-4%" y="-8%" width="108%" height="116%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="11" result="bintik" />
          <feColorMatrix in="bintik" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -10 7.9" result="lubang" />
          <feComposite in="SourceGraphic" in2="lubang" operator="in" />
        </filter>
      </defs>
      <g filter={`url(#${id})`}>
        <g fill="none" stroke="currentColor">
          {[I.luar, I.dalam].map((b) => (
            <rect key={b.tepi} x={b.tepi} y={b.tepi} width={w - 2 * b.tepi} height={h - 2 * b.tepi} rx={b.sudut} strokeWidth={b.tebal} />
          ))}
          <path
            d={`M${I.garis.kiri[0]} ${I.garis.y}H${I.garis.kiri[1]}M${I.garis.kanan[0]} ${I.garis.y}H${I.garis.kanan[1]}`}
            strokeWidth={I.garis.tebal}
            strokeLinecap="round"
          />
        </g>
        {/* letter-spacing menambah jarak setelah huruf terakhir juga, jadi titik tengah digeser setengahnya */}
        <g fill="currentColor" textAnchor="middle" fontFamily="inherit">
          <text x={w / 2 + I.lunas.jarak / 2} y={I.lunas.y} fontSize={I.lunas.ukuran} fontWeight="800" letterSpacing={I.lunas.jarak}>
            LUNAS
          </text>
          <text x={w / 2 + I.tanggal.jarak / 2} y={I.tanggal.y} fontSize={I.tanggal.ukuran} fontWeight="700" letterSpacing={I.tanggal.jarak}>
            {teks}
          </text>
        </g>
      </g>
    </svg>
  )
}
