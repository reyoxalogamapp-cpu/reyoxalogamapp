import { useState, type ReactNode } from 'react'
import type { FotoTampil } from '../hooks/queries/foto'

/** Gambar mini: foto kecil, atau foto besar bila foto kecil tidak ada/gagal dimuat. */
export function FotoKecil({ foto }: { foto: FotoTampil }) {
  const [pakaiBesar, setPakaiBesar] = useState(false)
  const src = pakaiBesar || !foto.urlKecil ? foto.url : foto.urlKecil
  if (!src) return null
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setPakaiBesar(true)}
      className="absolute inset-0 size-full object-cover"
    />
  )
}

interface Props {
  foto: FotoTampil[]
  /** Ketuk foto ke-i: buka galeri */
  onBuka: (i: number) => void
  /** Petak tambahan di akhir grid (mis. tombol Foto) */
  children?: ReactNode
}

/** Grid foto stok persegi dengan label logam (SPEC 8.4 `FotoGrid`, papan Audit). */
export function FotoGrid({ foto, onBuka, children }: Props) {
  return (
    <ul className="m-0 grid list-none grid-cols-4 gap-2 p-0 tablet:grid-cols-3 desktop:grid-cols-4">
      {foto.map((f, i) => (
        <li key={f.id} className="aspect-square min-w-0">
          <button
            type="button"
            onClick={() => onBuka(i)}
            aria-label={`Lihat foto ${i + 1}${f.barang ? ` (${f.barang.nama})` : ''}`}
            className="relative flex size-full cursor-pointer items-end overflow-hidden rounded-[10px] border-0 bg-garis p-0"
          >
            <FotoKecil foto={f} />
            {f.barang && (
              <span className="relative m-1.5 max-w-[calc(100%-12px)] truncate rounded-[6px] bg-putih/85 px-1.5 py-0.5 text-[11px] font-bold text-teks">
                {f.barang.nama}
              </span>
            )}
          </button>
        </li>
      ))}
      {children && <li className="aspect-square min-w-0">{children}</li>}
    </ul>
  )
}
