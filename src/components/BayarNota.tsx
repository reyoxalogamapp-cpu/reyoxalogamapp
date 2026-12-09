import { rupiah } from '../lib/format'
import { hasilBayar, NAMA_SALDO, type IsianBayar, type PihakSaldo } from '../lib/saldo'
import { AngkaInput } from './AngkaInput'

interface Props {
  /** Awalan id isian: "dp", "dp-pembeli", "dp-penjual" */
  id: string
  pihak: PihakSaldo
  /** Judul kecil (transaksi langsung): "Dari pembeli" / "Ke penjual" */
  judul?: string
  tagihan: number
  /** Nama customer yang dipilih (untuk teks saldo) */
  nama: string | null
  /** Saldo customer di pihak ini (0 = tidak ada saldo / belum pilih customer) */
  saldo: number
  nilai: IsianBayar
  onUbah: (b: IsianBayar) => void
}

/**
 * Pembayaran satu sisi nota (0012 + 0013):
 * - customer punya saldo → isian "Potong dari saldo" + tombol "Pakai Rp …" (dipilih manual);
 * - dengan saldo & masih ada sisa → pilih "Dibayar sekarang" (lunas) atau "Belum lunas" + uang yang dibayar;
 * - tanpa saldo → DP seperti biasa (kosong = lunas).
 */
export function BayarSisi({ id, pihak, judul, tagihan, nama, saldo, nilai, onUbah }: Props) {
  const potong = nilai.potong ?? 0
  const pakai = Math.min(saldo, tagihan)
  const h = hasilBayar(tagihan, nilai)
  const labelDp = pihak === 'penjual' ? 'DP ke penjual (Rp)' : 'DP dari pembeli (Rp)'

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {judul && <span className="text-[12px] font-bold text-teks-2">{judul}</span>}
      {saldo > 0 && (
        <div className="flex flex-col gap-1.5 rounded-[8px] border border-krem-garis bg-krem px-3 py-2.5">
          <span className="text-[13px] font-semibold text-emas-gelap">
            {NAMA_SALDO[pihak]}
            {nama ? ` · ${nama}` : ''}: <strong className="tabular-nums">{rupiah(saldo)}</strong>
          </span>
          <AngkaInput
            id={`${id}-saldo`}
            label="Potong dari saldo (Rp)"
            jenis="rp"
            nilai={nilai.potong}
            onUbah={(n) => onUbah({ ...nilai, potong: n })}
            satuan={false}
            placeholder="0"
            keterangan={
              pakai > 0 && potong !== pakai ? (
                <button
                  type="button"
                  onClick={() => onUbah({ ...nilai, potong: pakai })}
                  aria-label={`Pakai saldo ${rupiah(pakai)}`}
                  className="flex min-h-11 cursor-pointer items-center self-start border-0 bg-transparent p-0 text-left font-sans text-[13px] font-semibold text-emas-tua underline underline-offset-4"
                >
                  Pakai {rupiah(pakai)}
                </button>
              ) : undefined
            }
          />
        </div>
      )}

      {potong > 0 && tagihan > potong ? (
        <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
          <legend className="mb-1.5 p-0 text-[13px] font-semibold text-teks-2">
            Sisa setelah saldo <span className="tabular-nums">{rupiah(tagihan - potong)}</span>
          </legend>
          <div className="grid grid-cols-2 gap-2">
            {([true, false] as const).map((lunas) => (
              <label
                key={String(lunas)}
                className="flex min-h-11 cursor-pointer items-center justify-center rounded-tombol border border-garis-2 bg-putih px-2 text-center text-[14px] font-bold text-teks has-checked:border-emas has-checked:bg-emas-gradasi has-checked:text-hitam has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-emas-tua"
              >
                <input
                  type="radio"
                  name={`${id}-sisa`}
                  checked={nilai.lunas === lunas}
                  onChange={() => onUbah({ ...nilai, lunas })}
                  className="sr-only"
                />
                {lunas ? 'Dibayar sekarang' : 'Belum lunas'}
              </label>
            ))}
          </div>
          {!nilai.lunas && (
            <AngkaInput
              id={id}
              label="Dibayar sekarang (boleh kosong)"
              jenis="rp"
              nilai={nilai.dp}
              onUbah={(n) => onUbah({ ...nilai, dp: n })}
              satuan={false}
              placeholder="0"
            />
          )}
        </fieldset>
      ) : potong === 0 ? (
        <AngkaInput
          id={id}
          label={labelDp}
          jenis="rp"
          nilai={nilai.dp}
          onUbah={(n) => onUbah({ ...nilai, dp: n })}
          satuan={false}
          placeholder="0"
          keterangan={
            (nilai.dp ?? 0) > 0 ? (
              <span className="text-[12px] font-semibold text-teks-2 tabular-nums">Sisa {rupiah(Math.max(tagihan - (nilai.dp ?? 0), 0))}</span>
            ) : undefined
          }
        />
      ) : null}

      {potong > 0 && tagihan > 0 && potong <= tagihan && (
        <p className="m-0 text-[12px] font-semibold text-teks-2 tabular-nums">
          {h.sisa > 0 ? (
            <>
              Saldo <Uang n={h.potong} /> · dibayar <Uang n={h.tunai} /> · belum lunas <Uang n={h.sisa} />
            </>
          ) : h.tunai > 0 ? (
            <>
              Saldo <Uang n={h.potong} /> + dibayar <Uang n={h.tunai} /> = lunas
            </>
          ) : (
            'Lunas dengan saldo'
          )}
        </p>
      )}
    </div>
  )
}

/** Nominal yang tidak terpotong di tengah ("Rp" tetap menempel pada angkanya). */
function Uang({ n }: { n: number }) {
  return <span className="whitespace-nowrap">{rupiah(n)}</span>
}
