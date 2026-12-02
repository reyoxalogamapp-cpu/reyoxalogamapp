/** Warna titik logam dari SPEC 8.2 (data `barang.warna`). */
export const WARNA_LOGAM = [
  { nama: 'tembaga', warna: '#B4632F' },
  { nama: 'kuningan', warna: '#C9A227' },
  { nama: 'aluminium', warna: '#9AA3AD' },
  { nama: 'besi', warna: '#4B5563' },
  { nama: 'stainless', warna: '#7C8B99' },
]

/** Pesan bila nama logam sudah dipakai (indeks barang_nama_unik, besar/kecil huruf dianggap sama). */
export const NAMA_LOGAM_KEMBAR = 'Nama logam ini sudah ada.'

/** Pilih warna titik logam: 5 warna SPEC atau warna lain. Tombol 44 px. */
export function PilihWarna({ id, nilai, onUbah }: { id: string; nilai: string; onUbah: (w: string) => void }) {
  const sama = (w: string) => w.toLowerCase() === nilai.toLowerCase()
  const lain = !WARNA_LOGAM.some((w) => sama(w.warna))
  return (
    <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
      <legend className="mb-1.5 p-0 text-[13px] font-semibold text-teks-2">Warna titik</legend>
      <div className="flex flex-wrap items-center gap-1">
        {WARNA_LOGAM.map((w) => (
          <button
            key={w.warna}
            type="button"
            aria-label={`Warna ${w.nama}`}
            aria-pressed={sama(w.warna)}
            onClick={() => onUbah(w.warna)}
            className={`flex size-11 cursor-pointer items-center justify-center rounded-full border-2 bg-transparent ${
              sama(w.warna) ? 'border-hitam' : 'border-transparent'
            }`}
          >
            <span className="size-7 rounded-full" style={{ background: w.warna }} />
          </button>
        ))}
        <label
          htmlFor={id}
          className={`flex cursor-pointer items-center gap-1 rounded-full border-2 pr-3 text-[13px] font-semibold text-teks-2 ${
            lain ? 'border-hitam' : 'border-transparent'
          }`}
        >
          <input
            id={id}
            type="color"
            value={nilai.toLowerCase()}
            onChange={(e) => onUbah(e.target.value.toUpperCase())}
            className="size-11 cursor-pointer rounded-full border-0 bg-transparent p-0 [&::-moz-color-swatch]:rounded-full [&::-moz-color-swatch]:border-0 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-2"
          />
          Lainnya
        </label>
      </div>
    </fieldset>
  )
}
