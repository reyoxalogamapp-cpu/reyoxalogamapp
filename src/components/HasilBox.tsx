interface Props {
  rumus: string
  hasil: string
  info1?: string
  info2?: string
  /** Merah (mis. stok tidak cukup) */
  peringatan?: boolean
}

/**
 * Kotak hasil hitungan (SPEC 7.1 & 8.4 `HasilBox`): krem, berubah merah bila ada masalah.
 * Dibacakan pembaca layar saat berubah.
 */
export function HasilBox({ rumus, hasil, info1, info2, peringatan = false }: Props) {
  return (
    <div
      aria-live="polite"
      className={`flex min-w-0 flex-col gap-0.5 rounded-tombol px-3.5 py-3 tabular-nums ${
        peringatan ? 'bg-merah-bg text-merah' : 'bg-krem text-emas-gelap'
      }`}
    >
      <span className="text-[13px] font-semibold">{rumus}</span>
      <span className="text-[26px] leading-tight font-extrabold">{hasil}</span>
      {info1 && <span className="text-[12px] font-bold">{info1}</span>}
      {info2 && <span className="text-[12px]">{info2}</span>}
    </div>
  )
}
