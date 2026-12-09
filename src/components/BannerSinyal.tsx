import { useState } from 'react'
import { Link } from 'react-router'
import { useAntrean, useSinyal } from '../hooks/useAntrean'
import { kirimSekarang } from '../lib/kirimAntrean'
import { statusSinyal } from '../lib/sinyal'
import { bagiAntrean, isiBanner } from '../lib/statusAntrean'
import { Ikon } from './Ikon'
import { Pesan } from './Pesan'
import { Tombol } from './Tombol'

/**
 * Banner status kiriman di atas konten (RENCANA-TABLET 3.4), hanya bila antrean tidak kosong:
 * kuning "Sinyal putus · 2 nota menunggu dikirim" / "Mengirim 2 nota…" + Kirim sekarang,
 * merah "1 nota perlu dicek" → Daftar nota.
 */
export function BannerSinyal() {
  const isi = useAntrean()
  const sinyal = useSinyal()
  const [mengirim, setMengirim] = useState(false)
  /** Kirim sekarang diketuk tapi server belum bisa dihubungi */
  const [belumTersambung, setBelumTersambung] = useState(false)

  if (!isi || isi.length === 0) return null
  const banner = isiBanner(bagiAntrean(isi), sinyal)

  async function kirim() {
    setMengirim(true)
    setBelumTersambung(false)
    try {
      await kirimSekarang()
    } finally {
      setMengirim(false)
      setBelumTersambung(statusSinyal() === 'offline')
    }
  }

  return (
    <div className="flex flex-col gap-2 px-4 pt-3 tablet:px-5 desktop:px-9">
      {banner.map((b) => {
        const keterangan = b.kirim && belumTersambung && sinyal === 'offline' ? 'Belum tersambung ke server. Dicoba lagi otomatis.' : b.keterangan
        return (
          <Pesan key={b.varian} varian={b.varian}>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
              {b.tautan ? (
                <Link to="/nota" className="inline-flex min-h-11 items-center gap-1 text-merah underline underline-offset-4">
                  {b.teks}
                  <Ikon nama="lanjut" ukuran={16} tebal={2} />
                </Link>
              ) : (
                <span className="flex min-w-0 flex-col">
                  <span>{b.teks}</span>
                  {keterangan && <span className="text-[13px] font-normal">{keterangan}</span>}
                </span>
              )}
              {b.kirim && (
                <Tombol varian="kedua" penuh={false} disabled={mengirim} onClick={kirim}>
                  {mengirim ? 'Mengirim…' : 'Kirim sekarang'}
                </Tombol>
              )}
            </div>
          </Pesan>
        )
      })}
    </div>
  )
}
