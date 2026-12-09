import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { AngkaInput } from '../components/AngkaInput'
import { CustomerPicker } from '../components/CustomerPicker'
import { Isian } from '../components/Isian'
import { IsiHalaman } from '../components/IsiHalaman'
import { PageHeader } from '../components/PageHeader'
import { Pesan } from '../components/Pesan'
import { SegmentedTabs } from '../components/SegmentedTabs'
import { Tombol } from '../components/Tombol'
import { useCustomer, type Customer } from '../hooks/queries/customer'
import { usePengaturan } from '../hooks/queries/pengaturan'
import { useSaldoCustomer, useSimpanSaldo } from '../hooks/queries/saldo'
import { usePeran } from '../hooks/usePeran'
import { rupiah } from '../lib/format'
import { pesanGalatData } from '../lib/galatData'
import { arahKasSaldo, cekCatatSaldo, NAMA_SALDO, namaJenisSaldo, saldoDari, type JenisSaldo, type PihakSaldo } from '../lib/saldo'
import { hariIniJakarta, tanggalPanjangDari } from '../lib/tanggal'

const PILIHAN_PIHAK: { nilai: PihakSaldo; teks: string }[] = [
  { nilai: 'pembeli', teks: 'Saldo pembeli' },
  { nilai: 'penjual', teks: 'Saldo di penjual' },
]

/**
 * /saldo/catat — catat saldo customer tanpa nota (0013, owner & admin):
 * setor (pembeli menitip / diberikan ke penjual), kembalikan, atau saldo lama (khusus owner, kas tidak berubah).
 * Isian awal dari ?pihak=&customer=&jenis=. Setelah tersimpan pindah ke halaman saldo customer itu.
 */
export default function CatatSaldo() {
  const [param] = useSearchParams()
  const navigate = useNavigate()
  const owner = usePeran() === 'owner'
  const daftarCustomer = useCustomer().data
  const daftarSaldo = useSaldoCustomer().data
  const mulai = usePengaturan().data?.tanggal_mulai ?? null
  const simpan = useSimpanSaldo()
  const hariIni = hariIniJakarta()

  const idAwal = Number(param.get('customer')) || null
  const [pihak, setPihak] = useState<PihakSaldo>(param.get('pihak') === 'penjual' ? 'penjual' : 'pembeli')
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [customerAwalDipasang, setCustomerAwalDipasang] = useState(idAwal == null)
  const jenisAwal = param.get('jenis')
  const [jenis, setJenis] = useState<JenisSaldo>(jenisAwal === 'kembali' ? 'kembali' : jenisAwal === 'awal' && owner ? 'awal' : 'setor')
  const [jumlah, setJumlah] = useState<number | null>(null)
  const [tanggal, setTanggal] = useState(hariIni)
  const [keterangan, setKeterangan] = useState('')
  const [galat, setGalat] = useState<string | null>(null)

  // Customer dari tautan (?customer=) dipasang setelah daftar customer dimuat.
  if (!customerAwalDipasang && daftarCustomer) {
    setCustomerAwalDipasang(true)
    setCustomer(daftarCustomer.find((c) => c.id === idAwal) ?? null)
  }

  const saldo = saldoDari(daftarSaldo, customer?.id, pihak)
  const salah = !customer ? 'Pilih customer dulu.' : cekCatatSaldo(jenis, jumlah, saldo)
  const tanggalSah = jenis === 'awal' || (/^\d{4}-\d{2}-\d{2}$/.test(tanggal) && tanggal <= hariIni && (!mulai || tanggal >= mulai))
  const arah = arahKasSaldo(pihak, jenis)
  const saldoJadi = jumlah && jumlah > 0 ? saldo + (jenis === 'kembali' ? -jumlah : jumlah) : null
  const kembaliKe = customer ? `/saldo/${pihak}/${customer.id}` : '/saldo'

  const pilihanJenis: { nilai: JenisSaldo; keterangan: string; mati?: boolean }[] = [
    { nilai: 'setor', keterangan: pihak === 'pembeli' ? 'Uang masuk ke kas' : 'Uang keluar dari kas' },
    {
      nilai: 'kembali',
      keterangan: saldo > 0 ? (pihak === 'pembeli' ? 'Uang keluar dari kas' : 'Uang masuk ke kas') : 'Saldo masih kosong',
      mati: saldo <= 0,
    },
    ...(owner
      ? [{ nilai: 'awal' as const, keterangan: `Sudah ada sebelum mulai pakai aplikasi${mulai ? ` (${tanggalPanjangDari(mulai)})` : ''}. Kas tidak berubah.` }]
      : []),
  ]

  function kirim(e: FormEvent) {
    e.preventDefault()
    if (salah || !tanggalSah || !customer || jumlah == null || simpan.isPending) {
      setGalat(salah ?? (tanggalSah ? null : 'Tanggal tidak boleh lewat hari ini atau sebelum tanggal mulai pembukuan.'))
      return
    }
    setGalat(null)
    simpan.mutate(
      { customer_id: customer.id, pihak, jenis, jumlah, tanggal: jenis === 'awal' ? (mulai ?? hariIni) : tanggal, keterangan: keterangan.trim() || null },
      {
        onSuccess: () =>
          navigate(`/saldo/${pihak}/${customer.id}`, {
            replace: true,
            state: { pesan: `${namaJenisSaldo(pihak, jenis)} ${rupiah(jumlah)} tercatat. Saldo sekarang ${rupiah(saldoJadi ?? saldo)}.` },
          }),
        onError: (g) => setGalat(pesanGalatData(g)),
      },
    )
  }

  return (
    <>
      <PageHeader judul="Catat saldo" sub="Tanpa nota · bisa dipakai memotong nota" kembali={kembaliKe} />
      <IsiHalaman>
        <form onSubmit={kirim} className="flex max-w-xl flex-col gap-4 rounded-kartu border border-garis bg-putih p-4 shadow-tipis">
          <SegmentedTabs
            label="Jenis saldo"
            pilihan={PILIHAN_PIHAK}
            nilai={pihak}
            onPilih={(p) => {
              setPihak(p)
              if (jenis === 'kembali') setJenis('setor')
              setGalat(null)
            }}
            latar="terang"
          />
          <p className="m-0 -mt-2 text-[12px] text-teks-2">
            {pihak === 'pembeli' ? 'Uang pembeli yang dititipkan di Anda.' : 'Uang Anda yang diberikan lebih dulu ke penjual.'}
          </p>
          <CustomerPicker
            label={pihak === 'pembeli' ? 'Pembeli' : 'Penjual'}
            judul={pihak === 'pembeli' ? 'Pilih pembeli' : 'Pilih penjual'}
            terpilih={customer}
            onPilih={(c) => {
              setCustomer(c)
              setGalat(null)
            }}
          />
          {customer && (
            <p className="m-0 text-[14px]">
              {NAMA_SALDO[pihak]} sekarang: <strong className="tabular-nums">{rupiah(saldo)}</strong>
            </p>
          )}

          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
            <legend className="mb-1.5 p-0 text-[13px] font-semibold text-teks-2">Catatan</legend>
            {pilihanJenis.map((x) => (
              <label
                key={x.nilai}
                className={`flex min-h-12 items-center gap-3 rounded-tombol border border-garis-2 bg-putih px-3 py-2 has-checked:border-emas has-checked:bg-krem has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-emas-tua ${
                  x.mati ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                }`}
              >
                <input
                  type="radio"
                  name="jenis-saldo"
                  value={x.nilai}
                  checked={jenis === x.nilai}
                  disabled={x.mati}
                  onChange={() => {
                    setJenis(x.nilai)
                    setGalat(null)
                  }}
                  className="size-5 shrink-0 accent-emas-tua"
                />
                <span className="flex flex-col">
                  <span className="text-[15px] font-bold">{namaJenisSaldo(pihak, x.nilai)}</span>
                  <span className="text-[12px] text-teks-2">{x.keterangan}</span>
                </span>
              </label>
            ))}
          </fieldset>

          <div className="grid gap-3 tablet:grid-cols-2">
            <AngkaInput
              id="saldo-jumlah"
              label="Jumlah"
              jenis="rp"
              nilai={jumlah}
              onUbah={(n) => {
                setJumlah(n)
                setGalat(null)
              }}
              keterangan={
                saldoJadi != null ? (
                  <span className={`text-[12px] font-semibold tabular-nums ${saldoJadi < 0 ? 'text-merah' : 'text-teks-2'}`}>
                    {saldoJadi < 0 ? `Lebih dari saldo (${rupiah(saldo)})` : `Saldo jadi ${rupiah(saldoJadi)}`}
                  </span>
                ) : undefined
              }
            />
            {jenis !== 'awal' && (
              <Isian
                id="saldo-tanggal"
                label="Tanggal"
                type="date"
                value={tanggal}
                min={mulai ?? undefined}
                max={hariIni}
                onChange={(e) => setTanggal(e.target.value)}
              />
            )}
          </div>
          <Isian
            id="saldo-keterangan"
            label="Keterangan (boleh kosong)"
            maxLength={100}
            autoComplete="off"
            placeholder="Contoh: transfer BCA"
            value={keterangan}
            onChange={(e) => setKeterangan(e.target.value)}
          />
          {jumlah != null && jumlah > 0 && !salah && (
            <p className="m-0 text-[13px] font-semibold text-teks-2 tabular-nums">
              {arah === 'masuk' ? `Kas bertambah ${rupiah(jumlah)}.` : arah === 'keluar' ? `Kas berkurang ${rupiah(jumlah)}.` : 'Kas tidak berubah.'}
            </p>
          )}
          {galat && <Pesan varian="galat">{galat}</Pesan>}
          <Tombol type="submit" disabled={simpan.isPending}>
            {simpan.isPending ? 'Menyimpan…' : 'Simpan saldo'}
          </Tombol>
        </form>
      </IsiHalaman>
    </>
  )
}
