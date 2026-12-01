interface Pilihan<T extends string> {
  nilai: T
  teks: string
}

interface Props<T extends string> {
  label: string
  pilihan: Pilihan<T>[]
  nilai: T
  onPilih: (nilai: T) => void
  /** `gelap` = di dalam header hitam (HP), `terang` = di atas latar terang (tablet/desktop) */
  latar?: 'gelap' | 'terang'
  className?: string
}

/**
 * Tab tersegmen (SPEC 8.4 `SegmentedTabs`, mockup papan Nota): wadah gelap,
 * pilihan aktif putih tebal. Tombol 44 px. Panah kiri/kanan berpindah pilihan.
 */
export function SegmentedTabs<T extends string>({ label, pilihan, nilai, onPilih, latar = 'gelap', className = '' }: Props<T>) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className={`grid gap-1 rounded-[14px] p-1 ${latar === 'gelap' ? 'bg-hitam-2' : 'bg-hitam'} ${className}`}
      style={{ gridTemplateColumns: `repeat(${pilihan.length}, minmax(0, 1fr))` }}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
        const i = pilihan.findIndex((p) => p.nilai === nilai)
        const j = (i + (e.key === 'ArrowRight' ? 1 : -1) + pilihan.length) % pilihan.length
        onPilih(pilihan[j].nilai)
        ;(e.currentTarget.children[j] as HTMLElement | undefined)?.focus()
      }}
    >
      {pilihan.map((p) => {
        const aktif = p.nilai === nilai
        return (
          <button
            key={p.nilai}
            type="button"
            role="tab"
            aria-selected={aktif}
            tabIndex={aktif ? 0 : -1}
            onClick={() => onPilih(p.nilai)}
            className={`h-11 cursor-pointer rounded-[10px] border-0 font-sans text-[14px] ${
              aktif ? 'bg-putih font-extrabold text-hitam' : 'bg-transparent font-semibold text-putih hover:bg-putih/10'
            }`}
          >
            {p.teks}
          </button>
        )
      })}
    </div>
  )
}
