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
import { useSimpanHutangPiutang } from '../hooks/queries/hutangPiutang'
import { usePengaturan } from '../hooks/queries/pengaturan'
import { usePeran } from '../hooks/usePeran'
import { sementara } from '../lib/draftNota'
import { rupiah } from '../lib/format'
import { pesanGalatData } from '../lib/galatData'
import { ARTI_ARAH, NAMA_ARAH, arahKasCatat, cekCatatHutang, teksCaraCatat, type ArahHutang } from '../lib/hutangPiutang'
import { hariIniJakarta, tanggalPanjangDari } from '../lib/tanggal'

const PILIHAN_ARAH: { nilai: ArahHutang; teks: string }[] = [
  { nilai: 'piutang', teks: 'Piutang' },
  { nilai: 'hutang', teks: 'Hutang' },
]

/**
 * /sisa/catat — catat hutang/piutang uang TANPA nota (0015, owner & admin):
 * uang dipinjamkan/dipinjam sekarang (kas berubah), atau hutang/piutang lama (khusus owner, kas tetap).
 * Isian awal dari ?arah=&customer=. Setelah tersimpan pindah ke halaman catatan itu.
 */
export default function CatatHutangPiutang() {
  const [param] = useSearchParams()
  const navigate = useNavigate()
  const owner = usePeran() === 'owner'
  const daftarCustomer = useCustomer().data
  const mulai = usePengaturan().data?.tanggal_mulai ?? null
  const simpan = useSimpanHutangPiutang()
  const hariIni = hariIniJakarta()

  const idAwal = Number(param.get('customer')) || null
  const [arah, setArah] = useState<ArahHutang>(param.get('arah') === 'hutang' ? 'hutang' : 'piutang')
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [customerAwalDipasang, setCustomerAwalDipasang] = useState(idAwal == null)
  const [lewatKas, setLewatKas] = useState(true)
  const [jumlah, setJumlah] = useState<number | null>(null)
  const [tanggal, setTanggal] = useState(hariIni)
  const [keterangan, setKeterangan] = useState('')
  const [galat, setGalat] = useState<string | null>(null)

  // Customer dari tautan (?customer=) dipasang setelah daftar customer dimuat.
  if (!customerAwalDipasang && daftarCustomer) {
    setCustomerAwalDipasang(true)
    setCustomer(daftarCustomer.find((c) => c.id === idAwal) ?? null)
  }

  const salah = sementara(customer)
    ? 'Nama baru belum tersimpan karena sinyal putus. Coba lagi saat sinyal kembali.'
    : cekCatatHutang(customer != null, jumlah)
  const formatSah = /^\d{4}-\d{2}-\d{2}$/.test(tanggal) && tanggal <= hariIni
  const tanggalSah = formatSah && (!lewatKas || !mulai || tanggal >= mulai)
  const kas = arahKasCatat(arah, lewatKas)
  const pilihanCara = owner ? [true, false] : [true]

  function kirim(e: FormEvent) {
    e.preventDefault()
    if (salah || !tanggalSah || !customer || jumlah == null || simpan.isPending) {
      setGalat(
        salah ??
          (!formatSah
            ? 'Tanggal tidak boleh lewat hari ini.'
            : `Tanggal sebelum mulai pembukuan${mulai ? ` (${tanggalPanjangDari(mulai)})` : ''}: catat sebagai ${teksCaraCatat(arah, false).judul.toLowerCase()}.`),
      )
      return
    }
    setGalat(null)
    simpan.mutate(
      { customer_id: customer.id, arah, jumlah, tanggal, lewat_kas: lewatKas, keterangan: keterangan.trim() || null },
      {
        onSuccess: (id) =>
          navigate(`/sisa/hp/${id}`, {
            replace: true,
            state: {
              pesan: `${NAMA_ARAH[arah]} ${customer.nama} ${rupiah(jumlah)} tercatat.${
                kas === 'masuk' ? ' Kas bertambah.' : kas === 'keluar' ? ' Kas berkurang.' : ''
              }`,
            },
          }),
        onError: (g) => setGalat(pesanGalatData(g)),
      },
    )
  }

  return (
    <>
      <PageHeader judul="Catat hutang/piutang" sub="Uang tanpa nota" kembali="/sisa" />
      <IsiHalaman>
        <form onSubmit={kirim} className="flex max-w-xl flex-col gap-4 rounded-kartu border border-garis bg-putih p-4 shadow-tipis">
          <SegmentedTabs
            label="Jenis catatan"
            pilihan={PILIHAN_ARAH}
            nilai={arah}
            onPilih={(a) => {
              setArah(a)
              setGalat(null)
            }}
            latar="terang"
          />
          <p className="m-0 -mt-2 text-[12px] text-teks-2">{ARTI_ARAH[arah]}</p>
          <CustomerPicker
            label={arah === 'piutang' ? 'Yang berhutang ke Anda' : 'Anda berhutang ke'}
            judul="Pilih nama"
            terpilih={customer}
            onPilih={(c) => {
              setCustomer(c)
              setGalat(null)
            }}
          />

          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
            <legend className="mb-1.5 p-0 text-[13px] font-semibold text-teks-2">Uangnya</legend>
            {pilihanCara.map((x) => {
              const t = teksCaraCatat(arah, x)
              return (
                <label
                  key={String(x)}
                  className="flex min-h-12 cursor-pointer items-center gap-3 rounded-tombol border border-garis-2 bg-putih px-3 py-2 has-checked:border-emas has-checked:bg-krem has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-emas-tua"
                >
                  <input
                    type="radio"
                    name="cara-catat"
                    checked={lewatKas === x}
                    onChange={() => {
                      setLewatKas(x)
                      setGalat(null)
                    }}
                    className="size-5 shrink-0 accent-emas-tua"
                  />
                  <span className="flex flex-col">
                    <span className="text-[15px] font-bold">{t.judul}</span>
                    <span className="text-[12px] text-teks-2">{t.keterangan}</span>
                  </span>
                </label>
              )
            })}
          </fieldset>

          <div className="grid gap-3 tablet:grid-cols-2">
            <AngkaInput
              id="hp-jumlah"
              label="Jumlah"
              jenis="rp"
              nilai={jumlah}
              onUbah={(n) => {
                setJumlah(n)
                setGalat(null)
              }}
            />
            <Isian
              id="hp-tanggal"
              label={lewatKas ? 'Tanggal' : 'Tanggal hutang dibuat'}
              type="date"
              value={tanggal}
              min={lewatKas ? (mulai ?? undefined) : undefined}
              max={hariIni}
              onChange={(e) => {
                setTanggal(e.target.value)
                setGalat(null)
              }}
            />
          </div>
          <Isian
            id="hp-keterangan"
            label="Keterangan (boleh kosong)"
            maxLength={200}
            autoComplete="off"
            placeholder={arah === 'piutang' ? 'Contoh: pinjam untuk modal' : 'Contoh: pinjam untuk beli tembaga'}
            value={keterangan}
            onChange={(e) => setKeterangan(e.target.value)}
          />
          {jumlah != null && jumlah > 0 && !salah && (
            <p className="m-0 text-[13px] font-semibold text-teks-2 tabular-nums">
              {kas === 'masuk' ? `Kas bertambah ${rupiah(jumlah)}.` : kas === 'keluar' ? `Kas berkurang ${rupiah(jumlah)}.` : 'Kas tidak berubah.'} Saat
              dibayar nanti, kas {arah === 'piutang' ? 'bertambah' : 'berkurang'}.
            </p>
          )}
          {galat && <Pesan varian="galat">{galat}</Pesan>}
          <Tombol type="submit" disabled={simpan.isPending}>
            {simpan.isPending ? 'Menyimpan…' : `Simpan ${NAMA_ARAH[arah].toLowerCase()}`}
          </Tombol>
        </form>
      </IsiHalaman>
    </>
  )
}
