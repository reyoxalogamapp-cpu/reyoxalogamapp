import { bagiSorot } from '../lib/halaman'

/** Teks dengan bagian yang cocok dengan kata cari disorot krem (muncul pelan). */
export function Sorot({ teks, cari }: { teks: string; cari?: string }) {
  if (!cari?.trim()) return <>{teks}</>
  return (
    <>
      {bagiSorot(teks, cari).map((b, i) =>
        b.cocok ? (
          <mark key={i} className="animate-sorot rounded-[3px] bg-krem-garis text-inherit">
            {b.teks}
          </mark>
        ) : (
          <span key={i}>{b.teks}</span>
        ),
      )}
    </>
  )
}
