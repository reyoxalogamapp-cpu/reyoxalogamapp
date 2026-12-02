import { useEffect, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { AngkaInput } from '../components/AngkaInput'
import { Badge } from '../components/Badge'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { DataTerisi } from '../components/DataTerisi'
import { Ikon } from '../components/Ikon'
import { Isian } from '../components/Isian'
import { MonthPicker } from '../components/MonthPicker'
import { Pesan, usePesan } from '../components/Pesan'
import { SegmentedTabs } from '../components/SegmentedTabs'
import { Tombol } from '../components/Tombol'
import {
  useBukuStok,
  useHapusKasLain,
  useKasLain,
  useRingkasanBulan,
  useTambahKasLain,
  type KasLain,
} from '../hooks/queries/buku'
import { usePengaturan } from '../hooks/queries/pengaturan'
import {
  barisKas,
  barisNeraca,
  nadaAngka,
  namaFileBuku,
  rumusNilaiStok,
  tanggalNeraca,
  teksRumusLaba,
  type BarisAngka,
  type BukuLogam,
  type RingkasanBulan,
} from '../lib/buku'
import { angka, angkaKg, rupiah } from '../lib/format'
import { pesanGalatData } from '../lib/galatData'
import { hppRata } from '../lib/hitung'
import { kirimPdf, unduhFile } from '../lib/pdf/bagikan'
import type { DataUsaha } from '../lib/pdf/dasarPdf'
import {
  bulanIni,
  hariIniJakarta,
  namaBulan,
  namaBulanSaja,
  tanggalHariBulan,
  tanggalPanjang,
  tanggalPanjangDari,
} from '../lib/tanggal'

type Tab = 'stok' | 'kas'
const TAB: { nilai: Tab; teks: string }[] = [
  { nilai: 'stok', teks: 'Buku stok' },
  { nilai: 'kas', teks: 'Kas & neraca' },
]
const POLA_BULAN = /^\d{4}-(0[1-9]|1[0-2])$/
/** Lebih dari ini: kolom cari muncul & pilihan logam diringkas */
const BATAS_CHIP = 8

/**
 * /buku — Buku besar & neraca (SPEC 7.3, papan BukuBesar, khusus owner).
 * Pemilih bulan; tab Buku stok (per logam, dari mutasi_stok) dan Kas & neraca
 * (dari ringkasan_bulan). Simpan PDF dan Kirim ke Owner (bagikan PDF).
 */
export default function BukuBesar() {
  const [param, setParam] = useSearchParams()
  const pengaturan = usePengaturan()
  const kini = bulanIni()
  const bulanMulai = pengaturan.data?.tanggal_mulai?.slice(0, 7)
  const p = param.get('bulan') ?? ''
  let bulan = POLA_BULAN.test(p) && p <= kini ? p : kini
  if (bulanMulai && bulan < bulanMulai) bulan = bulanMulai
  const tab: Tab = param.get('tab') === 'kas' ? 'kas' : 'stok'
  const logamId = Number(param.get('logam')) || null

  const ringkasan = useRingkasanBulan(bulan)
  const buku = useBukuStok(bulan)
  const [sibuk, setSibuk] = useState<'unduh' | 'kirim' | null>(null)
  const pesan = usePesan()

  function ubah(isi: Record<string, string | null>) {
    const n = new URLSearchParams(param)
    for (const [k, v] of Object.entries(isi)) v ? n.set(k, v) : n.delete(k)
    setParam(n, { replace: true })
  }

  // Siapkan modul PDF & font lebih awal supaya tombol terasa cepat.
  useEffect(() => {
    void import('../lib/pdf/bukuPdf').then((m) => m.siapkanPdf())
  }, [])

  const siapPdf = ringkasan.isSuccess && buku.isSuccess
  async function buatPdf(): Promise<File> {
    if (!ringkasan.data || !buku.data) throw new Error('Data belum siap')
    const s = pengaturan.data
    const usaha: DataUsaha = {
      nama: s?.nama_usaha ?? 'REYOXA LOGAM',
      alamat: s?.alamat ?? '',
      wa: s?.no_wa ?? '',
      logoUrl: s?.logo_url ?? null,
      catatan: '',
    }
    const m = await import('../lib/pdf/bukuPdf')
    return m.buatPdfBuku(
      {
        namaBulan: namaBulan(bulan),
        tanggalNeraca: tanggalNeraca(bulan),
        ringkasan: ringkasan.data,
        buku: buku.data,
        namaFile: namaFileBuku(namaBulan(bulan)),
      },
      usaha,
    )
  }
  async function simpanPdf() {
    pesan.atur(null)
    setSibuk('unduh')
    try {
      const file = await buatPdf()
      unduhFile(file)
      pesan.sukses(`${file.name} tersimpan di folder Unduhan.`)
    } catch {
      pesan.galat('PDF gagal dibuat. Periksa internet lalu coba lagi.')
    } finally {
      setSibuk(null)
    }
  }
  async function kirim() {
    pesan.atur(null)
    setSibuk('kirim')
    try {
      const h = await kirimPdf(buatPdf, `Buku besar & neraca ${namaBulan(bulan)} dari Reyoxa Logam`)
      if (h.cara === 'unduh') pesan.sukses(`${h.nama} sudah diunduh. Lampirkan file itu di WhatsApp yang terbuka.`)
    } catch {
      pesan.galat('PDF gagal dibuat. Periksa internet lalu coba lagi.')
    } finally {
      setSibuk(null)
    }
  }

  const tombolPdf = (
    <div className="flex flex-col gap-2">
      {pesan.tampil}
      <div className="grid grid-cols-2 gap-2.5">
        <Tombol varian="garisHitam" onClick={simpanPdf} disabled={!siapPdf || sibuk != null}>
          {sibuk === 'unduh' ? 'Membuat PDF…' : 'Simpan PDF'}
        </Tombol>
        <Tombol onClick={kirim} disabled={!siapPdf || sibuk != null}>
          {sibuk === 'kirim' ? 'Membuat PDF…' : 'Kirim ke Owner'}
        </Tombol>
      </div>
    </div>
  )

  const tabs = (latar: 'gelap' | 'terang', className: string) => (
    <SegmentedTabs label="Jenis buku" pilihan={TAB} nilai={tab} onPilih={(t) => ubah({ tab: t === 'stok' ? null : t })} latar={latar} className={className} />
  )

  return (
    <>
      {/* HP: header hitam + tab di dalamnya (papan BukuBesar) */}
      <header className="area-gelap border-b-[3px] border-emas-garis bg-hitam px-4 pt-[22px] pb-3.5 tablet:hidden">
        <div className="flex items-center gap-2">
          <Link to="/" aria-label="Kembali" className="flex size-11 shrink-0 items-center justify-center rounded-tombol text-putih">
            <Ikon nama="kembali" tebal={2} />
          </Link>
          <div className="flex min-w-0 flex-1 flex-col">
            <h1 className="m-0 text-[20px] leading-tight font-extrabold text-putih">Buku Besar &amp; Neraca</h1>
            <span className="text-[12px] text-krem-garis">{namaBulan(bulan)}</span>
          </div>
        </div>
        {tabs('gelap', 'mt-3')}
      </header>
      {/* Tablet/desktop: judul kiri, tab kanan */}
      <header className="hidden items-center justify-between gap-4 px-5 pt-[18px] tablet:flex desktop:px-9 desktop:pt-7">
        <div className="flex flex-col">
          <span className="text-[13px] text-teks-2">{tanggalPanjang()}</span>
          <h1 className="m-0 text-[24px] leading-tight font-extrabold text-hitam desktop:text-[28px]">Buku Besar &amp; Neraca</h1>
        </div>
        {tabs('terang', 'w-full max-w-[420px]')}
      </header>

      <div className="flex flex-col gap-3 px-4 py-3.5 tablet:px-5 tablet:pt-4 desktop:gap-[18px] desktop:px-9 desktop:pt-5">
        <MonthPicker nilai={bulan} onUbah={(b) => ubah({ bulan: b === kini ? null : b })} min={bulanMulai} className="tablet:max-w-sm" />

        {tab === 'stok' ? (
          <DataTerisi query={buku}>
            {(semua) => (
              <TabStok
                buku={semua}
                bulan={bulan}
                logamId={logamId}
                onPilih={(id) => ubah({ logam: String(id) })}
                tombolPdf={tombolPdf}
              />
            )}
          </DataTerisi>
        ) : (
          <DataTerisi query={ringkasan}>
            {(r) => <TabKas r={r} bulan={bulan} tanggalMulai={pengaturan.data?.tanggal_mulai ?? null} tombolPdf={tombolPdf} />}
          </DataTerisi>
        )}
      </div>
    </>
  )
}

const KOLOM = 'grid grid-cols-1 items-start gap-3 tablet:grid-cols-2 tablet:gap-4 desktop:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] desktop:gap-6'

// ---------------------------------------------------------------- Buku stok

function TabStok({
  buku,
  bulan,
  logamId,
  onPilih,
  tombolPdf,
}: {
  buku: BukuLogam[]
  bulan: string
  logamId: number | null
  onPilih: (id: number) => void
  tombolPdf: ReactNode
}) {
  const [cari, setCari] = useState('')
  const [semua, setSemua] = useState(false)
  if (buku.length === 0)
    return <p className="m-0 rounded-kartu bg-putih p-4 text-[14px] text-teks-2">Belum ada jenis logam. Tambahkan di Pengaturan → Jenis logam.</p>
  const b = buku.find((x) => x.barangId === logamId) ?? buku[0]
  const kosong = hppRata(b.akhir) == null

  // Pilihan logam ringkas: bila banyak, bisa dicari dan hanya 8 pertama tampil (yang terpilih ikut)
  const kata = cari.trim().toLowerCase()
  const banyak = buku.length > BATAS_CHIP
  let chip = kata ? buku.filter((x) => x.nama.toLowerCase().includes(kata)) : buku
  if (!kata && banyak && !semua) {
    const awal = buku.slice(0, BATAS_CHIP)
    chip = awal.includes(b) ? awal : [...awal.slice(0, BATAS_CHIP - 1), b]
  }
  return (
    <div className={KOLOM}>
      <div className="flex min-w-0 flex-col gap-3">
        {banyak && (
          <div>
            <label htmlFor="cari-logam-buku" className="sr-only">
              Cari jenis logam
            </label>
            <input
              id="cari-logam-buku"
              type="search"
              autoComplete="off"
              placeholder="Cari logam…"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              className="h-11 w-full rounded-tombol border border-garis-2 bg-putih px-3 font-sans text-[15px] text-teks placeholder:text-teks-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emas-tua"
            />
          </div>
        )}
        <div role="group" aria-label="Pilih logam" className="flex flex-wrap gap-1.5">
          {chip.length === 0 && <p className="m-0 text-[14px] text-teks-2">Tidak ada logam “{cari.trim()}”.</p>}
          {chip.map((x) => {
            const aktif = x.barangId === b.barangId
            return (
              <button
                key={x.barangId}
                type="button"
                aria-pressed={aktif}
                onClick={() => onPilih(x.barangId)}
                className={`flex min-h-11 max-w-full cursor-pointer items-center gap-1.5 rounded-full border px-3 font-sans text-[13px] ${
                  aktif ? 'border-emas bg-emas-gradasi font-bold text-hitam' : 'border-garis-2 bg-putih font-semibold text-teks-3 hover:bg-latar'
                }`}
              >
                <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: x.warna }} />
                <span className="truncate">{x.nama}</span>
              </button>
            )
          })}
        </div>
        {banyak && !kata && (
          <button
            type="button"
            aria-expanded={semua}
            onClick={() => setSemua((s) => !s)}
            className="-mt-1 flex min-h-11 cursor-pointer items-center gap-1 self-start border-0 bg-transparent px-1 font-sans text-[13px] font-bold text-emas-tua underline underline-offset-4"
          >
            {semua ? 'Tampilkan lebih sedikit' : `Tampilkan semua ${buku.length} logam`}
            <Ikon nama={semua ? 'naik' : 'turun'} ukuran={16} tebal={2} />
          </button>
        )}

        <section aria-label={`Kartu stok ${b.nama}`} className="rounded-kartu border border-garis bg-putih px-3 pt-1 pb-1.5 shadow-tipis">
          <table className="w-full table-fixed border-collapse text-[13px] tabular-nums">
            <colgroup>
              <col className="w-[37%]" />
              <col className="w-[20%]" />
              <col className="w-[20%]" />
              <col className="w-[23%]" />
            </colgroup>
            <thead>
              <tr className="text-[12px] font-bold text-teks-2">
                <th scope="col" className="py-2.5 pr-1 text-left">
                  Tanggal · nota
                </th>
                <th scope="col" className="px-1 py-2.5 text-right">
                  Masuk
                </th>
                <th scope="col" className="px-1 py-2.5 text-right">
                  Keluar
                </th>
                <th scope="col" className="py-2.5 pl-1 text-right">
                  Sisa kg
                </th>
              </tr>
            </thead>
            <tbody>
              {b.baris.map((x) => (
                <tr key={x.kunci} className="border-t border-garis">
                  <td className="py-2.5 pr-1">
                    <span className="block font-bold">{tanggalHariBulan(x.tanggal)}</span>
                    <span className="block text-[12px] break-words text-teks-2">{x.keterangan}</span>
                  </td>
                  <td className="px-1 py-2.5 text-right font-bold text-hijau">{x.masuk ? `+${angkaKg(x.masuk)}` : '—'}</td>
                  <td className="px-1 py-2.5 text-right font-bold text-merah">{x.keluar ? `−${angkaKg(x.keluar)}` : '—'}</td>
                  <td className="py-2.5 pl-1 text-right font-extrabold">{angkaKg(x.sisa)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {b.baris.length <= 1 && (
            <p className="m-0 border-t border-garis py-2.5 text-[12px] text-teks-2">
              Belum ada barang {b.nama} masuk atau keluar di {namaBulan(bulan)}.
            </p>
          )}
        </section>
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex items-center justify-between gap-2.5 rounded-kartu bg-krem px-4 py-3.5">
          <div className="flex min-w-0 flex-col text-[12px] text-emas-gelap">
            <span>Nilai stok {b.nama}</span>
            <span className="tabular-nums">{kosong ? 'Stok kosong' : rumusNilaiStok(b.akhir)}</span>
          </div>
          <span className="shrink-0 text-[18px] font-extrabold text-emas-gelap tabular-nums">{rupiah(b.akhir.nilai)}</span>
        </div>
        <p className="m-0 text-[12px] leading-normal text-teks-2">
          Transaksi langsung tidak masuk buku stok karena barang tidak lewat gudang. Untungnya tercatat di Audit &amp; keuntungan.
        </p>
        {tombolPdf}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- Kas & neraca

function BarisRp({ b, besar = false }: { b: BarisAngka; besar?: boolean }) {
  const nada = nadaAngka(b)
  return (
    <div
      className={`flex items-baseline justify-between gap-3 tabular-nums ${
        b.jumlah ? `border-t-2 border-hitam font-extrabold ${besar ? 'py-3 text-[15px]' : 'py-2 text-[14px]'}` : 'border-t border-garis py-2.5 text-[14px]'
      }`}
    >
      <span className="min-w-0">{b.label}</span>
      <span className={`shrink-0 ${b.jumlah ? '' : 'font-bold'} ${nada === 'hijau' ? 'text-hijau' : nada === 'merah' ? 'text-merah' : ''}`}>
        {angka(b.nilai)}
      </span>
    </div>
  )
}

function TabKas({
  r,
  bulan,
  tanggalMulai,
  tombolPdf,
}: {
  r: RingkasanBulan
  bulan: string
  tanggalMulai: string | null
  tombolPdf: ReactNode
}) {
  const n = barisNeraca(r)
  return (
    <div className={KOLOM}>
      <div className="flex min-w-0 flex-col gap-3">
        <section aria-labelledby="judul-kas" className="rounded-kartu border border-garis bg-putih px-4 pt-1.5 pb-1 shadow-tipis">
          <h2 id="judul-kas" className="m-0 mt-2.5 mb-1 text-[15px] font-extrabold">
            Kas {namaBulanSaja(bulan)}
          </h2>
          {barisKas(r).map((b, i, semua) => (
            <BarisRp key={b.label} b={b} besar={i === semua.length - 1} />
          ))}
        </section>
        <KasLainBulan bulan={bulan} tanggalMulai={tanggalMulai} />
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <section aria-labelledby="judul-neraca" className="rounded-kartu border border-garis bg-putih px-4 pt-1.5 pb-3 shadow-tipis">
          <div className="mt-2.5 mb-1 flex items-center justify-between gap-2">
            <h2 id="judul-neraca" className="m-0 text-[15px] font-extrabold">
              Neraca per {tanggalPanjangDari(tanggalNeraca(bulan))}
            </h2>
            {r.seimbang ? <Badge varian="hijau">Seimbang</Badge> : <Badge varian="merah">Tidak seimbang</Badge>}
          </div>
          <span className="block pt-1.5 text-[12px] font-bold text-teks-2">HARTA</span>
          {n.harta.map((b, i) => (
            <BarisNeraca key={b.label} b={b} pertama={i === 0} />
          ))}
          <span className="block pt-2.5 text-[12px] font-bold text-teks-2">MODAL &amp; LABA</span>
          {n.modal.map((b, i) => (
            <BarisNeraca key={b.label} b={b} pertama={i === 0} />
          ))}
          <p className="m-0 mt-2 text-[12px] leading-normal text-teks-2 tabular-nums">{teksRumusLaba(r)}</p>
        </section>
        {tombolPdf}
      </div>
    </div>
  )
}

function BarisNeraca({ b, pertama }: { b: BarisAngka; pertama: boolean }) {
  return (
    <div
      className={`flex items-baseline justify-between gap-3 py-2 text-[14px] tabular-nums ${
        b.jumlah ? 'border-t border-hitam font-extrabold' : pertama ? '' : 'border-t border-garis'
      }`}
    >
      <span className="min-w-0">{b.label}</span>
      <span className={`shrink-0 ${b.jumlah ? '' : 'font-bold'} ${b.label === 'Laba bulan ini' && b.nilai < 0 ? 'text-merah' : ''}`}>
        {angka(b.nilai)}
      </span>
    </div>
  )
}

// ---------------------------------------------------------------- Tambah modal / ambil uang

const NAMA_JENIS = { tambah_modal: 'Tambah modal', ambil_uang: 'Ambil uang' } as const

function KasLainBulan({ bulan, tanggalMulai }: { bulan: string; tanggalMulai: string | null }) {
  const daftar = useKasLain(bulan)
  const hapus = useHapusKasLain()
  const [form, setForm] = useState(false)
  const [akanHapus, setAkanHapus] = useState<KasLain | null>(null)
  const pesan = usePesan()

  return (
    <section aria-labelledby="judul-kas-lain" className="flex flex-col gap-2 rounded-kartu border border-garis bg-putih p-4 shadow-tipis">
      <h2 id="judul-kas-lain" className="m-0 text-[15px] font-extrabold">
        Tambah modal &amp; ambil uang
      </h2>
      <p className="m-0 text-[12px] text-teks-2">Uang masuk/keluar di luar nota. Mengubah kas, tidak mengubah laba.</p>
      {daftar.isSuccess && daftar.data.length > 0 && (
        <ul className="m-0 flex list-none flex-col p-0">
          {daftar.data.map((k) => (
            <li key={k.id} className="flex items-center gap-2 border-t border-garis py-1.5">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[14px] font-bold">
                  {tanggalHariBulan(`${k.tanggal}T12:00:00+07:00`)} · {NAMA_JENIS[k.jenis as keyof typeof NAMA_JENIS]}
                </span>
                {k.keterangan && <span className="truncate text-[12px] text-teks-2">{k.keterangan}</span>}
              </span>
              <span className={`shrink-0 font-extrabold tabular-nums ${k.jenis === 'ambil_uang' ? 'text-merah' : 'text-hijau'}`}>
                {k.jenis === 'ambil_uang' ? '−' : '+'}
                {angka(k.jumlah)}
              </span>
              <Tombol varian="teks" onClick={() => setAkanHapus(k)} aria-label={`Hapus ${NAMA_JENIS[k.jenis as keyof typeof NAMA_JENIS]} ${angka(k.jumlah)}`}>
                Hapus
              </Tombol>
            </li>
          ))}
        </ul>
      )}
      {daftar.isSuccess && daftar.data.length === 0 && <p className="m-0 text-[13px] text-teks-3">Belum ada catatan di {namaBulan(bulan)}.</p>}
      {pesan.tampil}
      <Tombol varian="kedua" onClick={() => setForm(true)}>
        Catat tambah modal / ambil uang
      </Tombol>

      <FormKasLain
        buka={form}
        tanggalMulai={tanggalMulai}
        onTutup={() => setForm(false)}
        onTersimpan={(teks) => {
          setForm(false)
          pesan.sukses(teks)
        }}
      />
      <ConfirmDialog
        buka={akanHapus != null}
        judul="Hapus catatan ini?"
        isi={
          akanHapus && (
            <p className="m-0">
              {NAMA_JENIS[akanHapus.jenis as keyof typeof NAMA_JENIS]} {rupiah(akanHapus.jumlah)} ·{' '}
              {tanggalPanjangDari(akanHapus.tanggal)}
            </p>
          )
        }
        teksYa={hapus.isPending ? 'Menghapus…' : 'Ya, hapus'}
        bahaya
        sibuk={hapus.isPending}
        onBatal={() => setAkanHapus(null)}
        onYa={() =>
          akanHapus &&
          hapus.mutate(akanHapus.id, {
            onSuccess: () => pesan.sukses('Catatan dihapus.'),
            onError: (e) => pesan.galat(pesanGalatData(e)),
            onSettled: () => setAkanHapus(null),
          })
        }
      />
    </section>
  )
}

function FormKasLain({
  buka,
  tanggalMulai,
  onTutup,
  onTersimpan,
}: {
  buka: boolean
  tanggalMulai: string | null
  onTutup: () => void
  onTersimpan: (teks: string) => void
}) {
  const tambah = useTambahKasLain()
  const hariIni = hariIniJakarta()
  const [jenis, setJenis] = useState<'tambah_modal' | 'ambil_uang'>('tambah_modal')
  const [jumlah, setJumlah] = useState<number | null>(null)
  const [tanggal, setTanggal] = useState(hariIni)
  const [keterangan, setKeterangan] = useState('')
  const [galat, setGalat] = useState<string | null>(null)

  const tanggalSah = /^\d{4}-\d{2}-\d{2}$/.test(tanggal) && tanggal <= hariIni && (!tanggalMulai || tanggal >= tanggalMulai)
  const bisa = jumlah != null && jumlah > 0 && tanggalSah

  function kosongkan() {
    setJenis('tambah_modal')
    setJumlah(null)
    setTanggal(hariIniJakarta())
    setKeterangan('')
    setGalat(null)
  }

  return (
    <ConfirmDialog
      buka={buka}
      judul="Catat tambah modal / ambil uang"
      teksYa={tambah.isPending ? 'Menyimpan…' : 'Simpan'}
      yaNonaktif={!bisa}
      sibuk={tambah.isPending}
      onBatal={() => {
        kosongkan()
        onTutup()
      }}
      onYa={() => {
        if (!bisa || jumlah == null) return
        setGalat(null)
        tambah.mutate(
          { jenis, jumlah, tanggal, keterangan: keterangan.trim() || null },
          {
            onSuccess: () => {
              onTersimpan(`${NAMA_JENIS[jenis]} ${rupiah(jumlah)} tercatat pada ${tanggalPanjangDari(tanggal)}.`)
              kosongkan()
            },
            onError: (e) => setGalat(pesanGalatData(e)),
          },
        )
      }}
      isi={
        <>
          <fieldset className="m-0 flex flex-col border-0 p-0">
            <legend className="mb-1.5 p-0 text-[13px] font-semibold text-teks-2">Jenis</legend>
            <div className="grid grid-cols-2 gap-2">
              {(['tambah_modal', 'ambil_uang'] as const).map((x) => (
                <label
                  key={x}
                  className="flex min-h-11 cursor-pointer items-center justify-center rounded-tombol border border-garis-2 bg-putih text-[15px] font-bold text-teks has-checked:border-emas has-checked:bg-emas-gradasi has-checked:text-hitam has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-emas-tua"
                >
                  <input type="radio" name="jenis-kas" value={x} checked={jenis === x} onChange={() => setJenis(x)} className="sr-only" />
                  {NAMA_JENIS[x]}
                </label>
              ))}
            </div>
          </fieldset>
          <AngkaInput id="kas-jumlah" label="Jumlah" jenis="rp" nilai={jumlah} onUbah={setJumlah} />
          <Isian
            id="kas-tanggal"
            label="Tanggal"
            type="date"
            value={tanggal}
            min={tanggalMulai ?? undefined}
            max={hariIni}
            onChange={(e) => setTanggal(e.target.value)}
          />
          <Isian
            id="kas-keterangan"
            label="Keterangan (boleh kosong)"
            maxLength={100}
            autoComplete="off"
            value={keterangan}
            onChange={(e) => setKeterangan(e.target.value)}
          />
          {galat && <Pesan varian="galat">{galat}</Pesan>}
        </>
      }
    />
  )
}
