import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { AngkaInput } from '../components/AngkaInput'
import { BayarSisi } from '../components/BayarNota'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { CustomerPicker } from '../components/CustomerPicker'
import { DataTerisi } from '../components/DataTerisi'
import { HasilBox } from '../components/HasilBox'
import { Ikon } from '../components/Ikon'
import { IsianPanjang } from '../components/Isian'
import { KertasA4 } from '../components/KertasA4'
import { LogamBaru } from '../components/LogamBaru'
import { LogamCard } from '../components/LogamCard'
import { Pesan } from '../components/Pesan'
import { SegmentedTabs } from '../components/SegmentedTabs'
import { Tombol } from '../components/Tombol'
import { useBarang, type Barang } from '../hooks/queries/barang'
import type { Customer } from '../hooks/queries/customer'
import { useSimpanNota, useUbahNota } from '../hooks/queries/nota'
import { usePengaturan } from '../hooks/queries/pengaturan'
import { useSaldoCustomer } from '../hooks/queries/saldo'
import { useAkun } from '../hooks/usePeran'
import { antrean, buatClientId, type ItemAntrean } from '../lib/antrean'
import { awalDariDraft, kolomCustomer, samaOrang, tampilNota, type AwalNota } from '../lib/draftNota'
import { angka, angkaKg, rupiah } from '../lib/format'
import { pesanGalatData } from '../lib/galatData'
import {
  beratBersih,
  hitungNota,
  hppKeluar,
  hppRata,
  kaliKgHarga,
  persepuluh,
  setelahBeli,
  terapkanNota,
  type BarisMasukan,
  type JenisNota,
  type Stok,
} from '../lib/hitung'
import { BAYAR_KOSONG, cekBayar, nilaiBayar, saldoDari, type IsianBayar } from '../lib/saldo'
import { dpCetak } from '../lib/sisa'
import {
  adaPengurangan,
  barisDariItem,
  perubahanStok,
  stokTanpaNota,
  type ItemTersimpan,
  type UbahStok,
} from '../lib/ubahNota'
import { PerubahanStok, teksStokBerkurang } from '../components/PerubahanStok'
import { tanggalPanjang } from '../lib/tanggal'

const PILIHAN_JENIS: { nilai: JenisNota; teks: string }[] = [
  { nilai: 'beli', teks: 'Beli' },
  { nilai: 'jual', teks: 'Jual' },
  { nilai: 'langsung', teks: 'Langsung' },
]
const NAMA_JENIS: Record<JenisNota, string> = { beli: 'Nota Beli', jual: 'Nota Jual', langsung: 'Transaksi Langsung' }
const MAKS_BARIS = 30
/** Lebih dari ini: kolom cari muncul & kartu diringkas ("Tampilkan semua") */
const BATAS_KARTU_LOGAM = 8

interface BarisNota {
  kunci: number
  barangId: number
  kotor: number
  potongan: number
  /** Beli: harga beli. Jual & langsung: harga jual */
  harga: number
  /** Khusus langsung */
  hargaBeli?: number
}

/** /nota/baru?jenis=beli|jual|langsung — Tulis nota (SPEC 7.1, papan Nota / NotaTablet / NotaDesktop). */
export default function NotaBaru() {
  const [cari, setCari] = useSearchParams()
  const p = cari.get('jenis')
  const jenis: JenisNota = p === 'jual' || p === 'langsung' ? p : 'beli'
  const barang = useBarang()
  const [jenisTunda, setJenisTunda] = useState<JenisNota | null>(null)
  // HP: tombol Riwayat → Daftar nota; tanya dulu bila nota sudah berisi barang
  const [tanyaRiwayat, setTanyaRiwayat] = useState(false)
  const pindah = useNavigate()
  const [kosongkan, setKosongkan] = useState(0)
  /** Nota terakhir masuk antrean perangkat karena sinyal putus (RENCANA-TABLET 3.3). */
  const [diAntre, setDiAntre] = useState(false)
  const jumlahBaris = useRef(0)

  // ?ulang=<client_id>: draft "Perlu dicek" dibuka lagi dari Daftar nota (Ubah & kirim ulang, 3.4).
  const ulangId = cari.get('ulang')
  const [draft, setDraft] = useState<{ id: string; item: ItemAntrean | null } | null>(null)
  useEffect(() => {
    if (!ulangId) return
    let hidup = true
    antrean.ambil(ulangId).then(
      (item) => {
        if (!hidup) return
        if (item && Array.isArray(item.payload.items)) jumlahBaris.current = item.payload.items.length
        setDraft({ id: ulangId, item: item ?? null })
      },
      () => hidup && setDraft({ id: ulangId, item: null }),
    )
    return () => {
      hidup = false
    }
  }, [ulangId])
  const draftDimuat = !ulangId || draft?.id === ulangId
  const itemDraft = ulangId && draft?.id === ulangId ? draft.item : null
  // Hanya draft "Perlu dicek" (ditolak server, jadi pasti belum tersimpan) yang boleh diubah.
  const draftUlang =
    itemDraft?.status === 'perlu_dicek' && itemDraft.jenis === 'nota' && itemDraft.payload.jenis === jenis ? itemDraft : null

  function notaDiAntre() {
    jumlahBaris.current = 0
    setKosongkan((k) => k + 1) // form dikosongkan untuk nota berikutnya
    setDiAntre(true)
    if (ulangId) setCari({ jenis }, { replace: true })
    window.scrollTo({ top: 0 })
  }

  function gantiJenis(j: JenisNota) {
    setDiAntre(false)
    setJenisTunda(null)
    jumlahBaris.current = 0
    setKosongkan((k) => k + 1) // form dibuat ulang: baris & isian kosong
    setCari({ jenis: j }, { replace: true })
  }
  function mintaGanti(j: JenisNota) {
    if (j === jenis) return
    if (jumlahBaris.current > 0) setJenisTunda(j)
    else gantiJenis(j)
  }

  const tab = (latar: 'gelap' | 'terang', className: string) => (
    <SegmentedTabs label="Jenis nota" pilihan={PILIHAN_JENIS} nilai={jenis} onPilih={mintaGanti} latar={latar} className={className} />
  )

  return (
    <>
      {/* HP: header hitam + tab di dalamnya (papan Nota) */}
      <header className="area-gelap border-b-[3px] border-emas-garis bg-hitam px-4 pt-5 pb-3 tablet:hidden">
        <div className="flex items-center gap-2">
          <Link to="/" aria-label="Kembali ke beranda" className="flex size-11 shrink-0 items-center justify-center rounded-tombol text-putih">
            <Ikon nama="kembali" tebal={2} />
          </Link>
          <h1 className="m-0 min-w-0 flex-1 truncate text-[20px] font-extrabold text-putih">Nota Baru</h1>
          <Link
            to="/nota"
            aria-label="Riwayat nota (Daftar nota)"
            onClick={(e) => {
              if (jumlahBaris.current === 0) return
              e.preventDefault()
              setTanyaRiwayat(true)
            }}
            className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-putih/15 bg-hitam-2 py-1 pr-3.5 pl-1 text-[13px] font-bold text-krem no-underline transition-transform duration-150 active:scale-95"
          >
            <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-full bg-emas-gradasi text-hitam">
              <Ikon nama="riwayat" ukuran={18} tebal={2} />
            </span>
            Riwayat
          </Link>
        </div>
        {tab('gelap', 'mt-2.5')}
      </header>
      {/* Tablet/desktop: judul kiri, tab kanan (papan NotaTablet/NotaDesktop) */}
      <header className="hidden items-center justify-between gap-4 px-5 pt-[18px] tablet:flex desktop:px-9 desktop:pt-7">
        <div className="flex flex-col">
          <span className="hidden text-[13px] text-teks-2 desktop:block">{tanggalPanjang()}</span>
          <h1 className="m-0 text-[24px] leading-tight font-extrabold text-hitam desktop:text-[28px]">Nota Baru</h1>
        </div>
        {tab('terang', 'w-full max-w-[540px]')}
      </header>

      <div className="px-4 pt-3 pb-28 tablet:px-5 tablet:pt-4 tablet:pb-6 desktop:px-9 desktop:pt-5">
        {diAntre && (
          <div className="mb-3">
            <Pesan varian="info">Sinyal putus. Nota disimpan di perangkat dan dikirim otomatis saat sinyal kembali.</Pesan>
          </div>
        )}
        {draftUlang ? (
          <div className="mb-3">
            <Pesan varian="galat">
              Ditolak server: {(draftUlang.pesan_error ?? 'periksa isi nota').replace(/\.$/, '')}. Perbaiki lalu ketuk Simpan untuk mengirim ulang.
            </Pesan>
          </div>
        ) : (
          ulangId &&
          draftDimuat && (
            <div className="mb-3">
              <Pesan varian="info">Draft ini sudah tidak bisa diubah (sudah terkirim, sudah dihapus, atau masih menunggu dikirim).</Pesan>
            </div>
          )
        )}
        {draftDimuat ? (
          <DataTerisi query={barang}>
            {(semua) => (
              <FormNota
                key={`${jenis}-${kosongkan}-${draftUlang?.client_id ?? ''}`}
                jenis={jenis}
                barang={semua}
                draft={draftUlang}
                onJumlahBaris={(n) => (jumlahBaris.current = n)}
                onAntre={notaDiAntre}
              />
            )}
          </DataTerisi>
        ) : (
          <p role="status" className="m-0 text-[14px] text-teks-2">
            Memuat draft…
          </p>
        )}
      </div>

      <ConfirmDialog
        buka={jenisTunda !== null}
        judul={`Ganti ke ${jenisTunda ? NAMA_JENIS[jenisTunda] : ''}?`}
        isi="Barang yang sudah ada di nota ini akan dihapus."
        teksYa="Ganti & kosongkan"
        bahaya
        onYa={() => jenisTunda && gantiJenis(jenisTunda)}
        onBatal={() => setJenisTunda(null)}
      />
      <ConfirmDialog
        buka={tanyaRiwayat}
        judul="Buka riwayat nota?"
        isi="Barang yang sudah diisi di nota ini belum disimpan dan akan hilang."
        teksYa="Buka riwayat"
        teksBatal="Lanjut isi nota"
        bahaya
        onYa={() => pindah('/nota')}
        onBatal={() => setTanyaRiwayat(false)}
      />
    </>
  )
}

/** Nota tersimpan yang sedang diubah (0016): isi awal form, isi lama, dan saldo yang dipakai nota itu. */
export interface InfoUbahNota {
  id: number
  nomor: string
  tanggal: string
  jumlahUbah: number
  awal: AwalNota
  itemLama: ItemTersimpan[]
  /** Total tersimpan sebelum diubah (beli: ke penjual; jual & langsung: ke pembeli) */
  totalLama: number
  /** Customer sisi utama (beli → penjual, jual & langsung → pembeli) & sisi penjual langsung */
  idUtama: number | null
  idPenjualLangsung: number | null
  /** Saldo yang dipakai nota ini; dikembalikan dulu saat diubah, jadi boleh dipakai lagi */
  potong: number
  potongBeli: number
}

export function FormNota({
  jenis,
  barang,
  draft,
  ubah,
  onJumlahBaris,
  onAntre,
}: {
  jenis: JenisNota
  barang: Barang[]
  /** Draft "Perlu dicek" yang dibuka lagi: form terisi dan memakai client_id yang sama */
  draft?: ItemAntrean | null
  /** Mengubah nota tersimpan: form terisi, disimpan lewat ubah_nota (nomor tetap) */
  ubah?: InfoUbahNota
  onJumlahBaris: (n: number) => void
  /** Sinyal putus: nota masuk antrean perangkat (belum punya nomor) */
  onAntre: () => void
}) {
  const qc = useQueryClient()
  // Dibaca sekali saat form dibuat. Customer dari cache (bila sudah dimuat), selain itu nama di draft.
  const [awal] = useState<AwalNota | null>(() =>
    ubah ? ubah.awal : draft ? awalDariDraft(draft, qc.getQueryData<Customer[]>(['customer'])) : null,
  )
  const navigate = useNavigate()
  const akun = useAkun()
  const usaha = usePengaturan().data
  const simpanNota = useSimpanNota()
  const ubahNota = useUbahNota()
  /** Dialog konfirmasi sebelum simpan (stok berkurang / simpan perubahan) */
  const [tanya, setTanya] = useState(false)
  const langsung = jenis === 'langsung'

  const [penjual, setPenjual] = useState<Customer | null>(awal?.penjual ?? null)
  const [pembeli, setPembeli] = useState<Customer | null>(awal?.pembeli ?? null)
  const [barangId, setBarangId] = useState<number | null>(null)
  const [kotor, setKotor] = useState<number | null>(null)
  const [potongan, setPotongan] = useState<number | null>(null)
  const [harga, setHarga] = useState<number | null>(null)
  const [hargaBeli, setHargaBeli] = useState<number | null>(null)
  const [baris, setBarisAsli] = useState<BarisNota[]>(() => awal?.baris.map((r, i) => ({ kunci: i + 1, ...r })) ?? [])
  const [pembayaran, setPembayaran] = useState<'tunai' | 'transfer'>(awal?.pembayaran ?? 'tunai')
  const [catatan, setCatatan] = useState(awal?.catatan ?? '')
  // Pembayaran per sisi: potong saldo (0013) dan DP (0012). Langsung: bayarBeli = sisi penjual.
  const [bayar, setBayar] = useState<IsianBayar>(awal?.bayar ?? BAYAR_KOSONG)
  const [bayarBeli, setBayarBeli] = useState<IsianBayar>(awal?.bayarBeli ?? BAYAR_KOSONG)
  const daftarSaldo = useSaldoCustomer().data
  const [cariLogam, setCariLogam] = useState('')
  const [semuaLogam, setSemuaLogam] = useState(false)
  /** Dialog logam baru: null = tertutup, teks = nama awal */
  const [logamBaru, setLogamBaru] = useState<string | null>(null)
  const [galat, setGalat] = useState<string | null>(null)
  const kunci = useRef((awal?.baris.length ?? 0) + 1)
  const sedangSimpan = useRef(false)
  /**
   * 0014: dibuat sekali per penekanan Simpan; kiriman ulang dari antrean memakai id yang sama.
   * Draft "Perlu dicek" memakai id draft itu (ditolak server = belum tersimpan, jadi aman).
   */
  const clientId = useRef<string | null>(awal?.clientId ?? null)
  const kotorRef = useRef<HTMLInputElement>(null)

  function setBaris(baru: BarisNota[]) {
    setBarisAsli(baru)
    onJumlahBaris(baru.length)
    setGalat(null)
  }

  const aktif = barang.filter((b) => b.aktif)
  const peta = new Map(barang.map((b) => [b.id, b]))
  const stokSekarang = new Map<number, Stok>(barang.map((b) => [b.id, { kg: b.stok_kg, nilai: b.nilai_stok }]))
  // Mengubah nota: hitung dari stok sebelum nota itu (isi lama dikembalikan dulu, seperti ubah_nota).
  const stokAwal = ubah ? stokTanpaNota(jenis, ubah.itemLama, stokSekarang) : stokSekarang
  const keMasukan = (r: BarisNota): BarisMasukan => ({
    barangId: r.barangId,
    nama: peta.get(r.barangId)?.nama ?? 'Logam',
    kotor: r.kotor,
    potongan: r.potongan,
    harga: r.harga,
    hargaBeli: r.hargaBeli,
  })
  const masukan = baris.map(keMasukan)
  const nota = hitungNota(jenis, masukan, stokAwal)
  // Sisi utama: beli → penjual, jual & langsung → pembeli. Langsung punya sisi penjual (bayarBeli).
  const pihakUtama = jenis === 'beli' ? 'penjual' : 'pembeli'
  const idUtama = (jenis === 'beli' ? penjual : pembeli)?.id
  // Saldo yang dipakai nota yang sedang diubah ikut tersedia lagi (dikembalikan dulu oleh ubah_nota).
  const saldoUtama =
    saldoDari(daftarSaldo, idUtama, pihakUtama) + (ubah && idUtama != null && idUtama === ubah.idUtama ? ubah.potong : 0)
  const saldoBeli = langsung
    ? saldoDari(daftarSaldo, penjual?.id, 'penjual') +
      (ubah && penjual != null && penjual.id === ubah.idPenjualLangsung ? ubah.potongBeli : 0)
    : 0
  const nilai = nilaiBayar(nota.total, bayar)
  const nilaiBeli = langsung ? nilaiBayar(nota.totalBeli, bayarBeli) : { potong: 0, dp: 0, belum: false }
  const galatDp =
    cekBayar(pihakUtama, nota.total, bayar, saldoUtama) ?? (langsung ? cekBayar('penjual', nota.totalBeli, bayarBeli, saldoBeli) : null)

  /** Ganti customer: potongan saldo sisi itu dikosongkan (saldonya bisa berbeda). */
  function pilihPenjual(c: Customer) {
    setPenjual(c)
    if (jenis === 'beli') setBayar({ ...bayar, potong: null })
    if (langsung) setBayarBeli({ ...bayarBeli, potong: null })
    setGalat(null)
  }
  function pilihPembeli(c: Customer) {
    setPembeli(c)
    if (jenis !== 'beli') setBayar({ ...bayar, potong: null })
    setGalat(null)
  }

  // Kartu logam: bila lebih dari 8, bisa dicari dan hanya 8 pertama yang tampil
  // (logam terpilih selalu ikut) sampai "Tampilkan semua" diketuk, supaya form tidak terdorong jauh.
  const kataLogam = cariLogam.trim().toLowerCase()
  const banyakLogam = aktif.length > BATAS_KARTU_LOGAM
  const dipilih = barangId ?? aktif[0]?.id
  let tampilLogam = kataLogam ? aktif.filter((x) => x.nama.toLowerCase().includes(kataLogam)) : aktif
  if (!kataLogam && banyakLogam && !semuaLogam) {
    const awal = aktif.slice(0, BATAS_KARTU_LOGAM)
    const terpilih = aktif.find((x) => x.id === dipilih)
    tampilLogam = terpilih && !awal.includes(terpilih) ? [...awal.slice(0, BATAS_KARTU_LOGAM - 1), terpilih] : awal
  }

  // ----- baris yang sedang diisi -----
  const b = peta.get(barangId ?? aktif[0]?.id ?? -1)
  const bersih = beratBersih(kotor ?? 0, potongan ?? 0)
  const stokSebelum = b ? (terapkanNota(jenis, masukan, stokAwal).get(b.id) ?? { kg: 0, nilai: 0 }) : { kg: 0, nilai: 0 }
  const jumlah = kaliKgHarga(Math.max(bersih, 0), harga ?? 0)
  const jumlahBeli = kaliKgHarga(Math.max(bersih, 0), hargaBeli ?? 0)
  const stokKurang = jenis === 'jual' && persepuluh(bersih) > persepuluh(stokSebelum.kg)
  const bersihSalah = (kotor ?? 0) > 0 && persepuluh(bersih) <= 0n

  let alasan: string | null = null
  if (!b) alasan = 'Pilih jenis logam.'
  else if (!((kotor ?? 0) > 0)) alasan = 'Isi berat timbang.'
  else if (bersihSalah) alasan = 'Potongan harus lebih kecil dari berat timbang.'
  else if (langsung && !((hargaBeli ?? 0) > 0)) alasan = 'Isi harga beli.'
  else if (!((harga ?? 0) > 0)) alasan = langsung ? 'Isi harga jual.' : 'Isi harga per kg.'
  else if (stokKurang) alasan = `Stok ${b.nama} tidak cukup.`
  else if (baris.length >= MAKS_BARIS) alasan = `Maksimal ${MAKS_BARIS} barang per nota.`

  const hasil = (() => {
    if (!b) return { rumus: 'Pilih jenis logam dulu', hasil: rupiah(0) }
    if (bersihSalah)
      return {
        rumus: `Bersih ${angkaKg(bersih)} kg`,
        hasil: rupiah(0),
        info1: 'Potongan harus lebih kecil dari berat timbang.',
        peringatan: true,
      }
    if (langsung)
      return {
        rumus: `Untung = ${angkaKg(bersih)} kg × (${angka(harga ?? 0)} − ${angka(hargaBeli ?? 0)})`,
        hasil: rupiah(jumlah - jumlahBeli),
        info1: `Bayar ke penjual ${rupiah(jumlahBeli)} · tagih ke pembeli ${rupiah(jumlah)}`,
        info2: 'Stok gudang tidak berubah',
      }
    const rumus = `Bersih ${angkaKg(bersih)} kg × ${rupiah(harga ?? 0)}`
    const lengkap = bersih > 0 && (harga ?? 0) > 0
    const hppLama = hppRata(stokSebelum)
    if (jenis === 'beli') {
      const sesudah = setelahBeli(stokSebelum, bersih, jumlah)
      const hppBaru = hppRata(sesudah)
      return {
        rumus,
        hasil: rupiah(jumlah),
        info1: `Stok ${b.nama} jadi ${angkaKg(sesudah.kg)} kg`,
        info2:
          lengkap && hppBaru != null
            ? `HPP rata-rata jadi ${rupiah(Math.round(hppBaru))}/kg (sebelumnya ${hppLama != null ? angka(Math.round(hppLama)) : 'belum ada'})`
            : `HPP rata-rata sekarang ${hppLama != null ? rupiah(Math.round(hppLama)) + '/kg' : 'belum ada'}`,
      }
    }
    if (stokKurang) return { rumus, hasil: rupiah(jumlah), info1: `Stok tidak cukup! Sisa ${angkaKg(stokSebelum.kg)} kg`, peringatan: true }
    const untung = jumlah - hppKeluar(stokSebelum, Math.max(bersih, 0))
    return {
      rumus,
      hasil: rupiah(jumlah),
      info1: `Stok ${b.nama} jadi ${angkaKg(stokSebelum.kg - Math.max(bersih, 0))} kg`,
      info2: lengkap ? `Perkiraan untung (jual − HPP ${angka(Math.round(hppLama ?? 0))}): ${rupiah(untung)}` : undefined,
    }
  })()

  function pilihBarang(id: number) {
    setBarangId(id)
    setHarga(null)
    setHargaBeli(null)
    requestAnimationFrame(() => kotorRef.current?.focus())
  }

  function tambah() {
    if (alasan || !b) return
    setBaris([
      ...baris,
      {
        kunci: kunci.current++,
        barangId: b.id,
        kotor: kotor!,
        potongan: potongan ?? 0,
        harga: harga!,
        hargaBeli: langsung ? hargaBeli! : undefined,
      },
    ])
    // Berat dikosongkan; harga tetap untuk timbangan berikutnya dengan logam yang sama.
    setKotor(null)
    setPotongan(null)
    kotorRef.current?.focus()
  }

  // ----- simpan -----
  function cekSiap(): string | null {
    if (jenis !== 'jual' && !penjual) return 'Pilih penjual dulu.'
    if (jenis !== 'beli' && !pembeli) return 'Pilih pembeli dulu.'
    if (langsung && samaOrang(penjual!, pembeli!)) return 'Penjual dan pembeli harus orang yang berbeda.'
    if (baris.length === 0) return 'Nota belum berisi barang. Isi berat dan harga, lalu ketuk + Tambah ke Nota.'
    return nota.galat ?? galatDp
  }

  // Perubahan stok gudang bila disimpan (nota baru: isi nota; ubah: isi lama → isi baru), dari stok sekarang.
  const stokBerubah = perubahanStok(
    jenis,
    ubah ? barisDariItem(ubah.itemLama) : [],
    baris.map((r, i) => ({ barangId: r.barangId, bersih: nota.baris[i]?.bersih ?? 0 })),
    barang,
  )

  /** Simpan: periksa isian, lalu minta persetujuan bila stok berkurang (atau nota diubah). */
  function simpan() {
    if (sedangSimpan.current) return // ketuk dua kali cepat → tetap satu nota (skenario 12)
    const salah = cekSiap()
    if (salah) {
      setGalat(salah)
      return
    }
    setGalat(null)
    if (ubah || adaPengurangan(stokBerubah)) setTanya(true)
    else kirim()
  }

  function kirim() {
    if (sedangSimpan.current) return
    sedangSimpan.current = true
    // Customer baru yang diketik saat sinyal putus dikirim sebagai nama (0014).
    const sisiPenjual = jenis !== 'jual' ? penjual : null
    const sisiPembeli = jenis !== 'beli' ? pembeli : null
    const pj = kolomCustomer(sisiPenjual)
    const pb = kolomCustomer(sisiPembeli)
    const isi = {
      penjual_id: pj.id,
      pembeli_id: pb.id,
      ...(pj.nama ? { penjual_nama: pj.nama } : {}),
      ...(pb.nama ? { pembeli_nama: pb.nama } : {}),
      pembayaran,
      catatan: catatan.trim() || null,
      dp: nilai.dp,
      potong_saldo: nilai.potong,
      belum_lunas: nilai.belum,
      ...(langsung ? { dp_beli: nilaiBeli.dp, potong_saldo_beli: nilaiBeli.potong, belum_lunas_beli: nilaiBeli.belum } : {}),
      items: baris.map((r) => ({
        barang_id: r.barangId,
        kotor_kg: r.kotor,
        potongan_kg: r.potongan,
        harga: r.harga,
        ...(langsung ? { harga_beli: r.hargaBeli } : {}),
      })),
    }
    setGalat(null)

    if (ubah) {
      // Ubah nota butuh sinyal (tidak lewat antrean): stok & total dihitung ulang di database.
      ubahNota.mutate(
        { ...isi, nota_id: ubah.id, jumlah_ubah: ubah.jumlahUbah },
        {
          onSuccess: () => {
            setTanya(false)
            navigate(`/nota/${ubah.id}`, {
              replace: true,
              state: { pesan: `${ubah.nomor} sudah diubah. Stok, total, dan kas sudah dihitung ulang.` },
            })
          },
          onError: (g) => {
            sedangSimpan.current = false
            setTanya(false)
            setGalat(pesanGalatData(g))
          },
        },
      )
      return
    }

    clientId.current ??= buatClientId()
    const kirimUlang = awal !== null && clientId.current === awal.clientId
    simpanNota.mutate(
      {
        client_id: clientId.current,
        kirimUlang,
        tampil: tampilNota(
          sisiPenjual,
          sisiPembeli,
          baris.map((r) => peta.get(r.barangId)?.nama ?? 'Logam'),
          nota.totalBerat,
          nota.total,
        ),
        jenis,
        ...isi,
      },
      {
        onSuccess: (r) => {
          setTanya(false)
          if (r.antre) {
            sedangSimpan.current = false
            clientId.current = null
            onAntre()
            return
          }
          navigate(`/nota/${r.id}`, { replace: true })
        },
        onError: (g) => {
          sedangSimpan.current = false
          setTanya(false)
          // Ditolak dan tidak tersimpan: penekanan berikutnya = nota baru. Draft yang dikirim ulang
          // tetap di antrean ("Perlu dicek"), jadi Simpan berikutnya menimpa draft yang sama.
          if (!kirimUlang) clientId.current = null
          setGalat(pesanGalatData(g))
        },
      },
    )
  }

  const kepada = jenis === 'beli' ? penjual : pembeli
  const dpKertas = galatDp ? 0 : dpCetak(nota.total, nilai.potong, nilai.dp)
  const ringkasBayar = langsung ? '' : nilai.belum && !galatDp ? ' · belum lunas' : dpKertas > 0 ? ` · DP ${angka(dpKertas)}` : ''
  const ringkas = `${langsung ? 'Untung · ' : ''}${baris.length} barang · ${angkaKg(nota.totalBerat)} kg${ringkasBayar}`
  const totalLabel = langsung ? rupiah(nota.untung ?? 0) : rupiah(nota.total)
  const teksSimpan =
    simpanNota.isPending || ubahNota.isPending ? 'Menyimpan…' : ubah ? 'Simpan Perubahan' : langsung ? 'Simpan 2 Nota' : 'Simpan Nota'
  const sibuk = simpanNota.isPending || simpanNota.isSuccess || ubahNota.isPending || ubahNota.isSuccess
  const pesanGalat = galat && <Pesan varian="galat">{galat}</Pesan>

  const hargaTerakhir = (nilai: number, sekarang: number | null, pakai: (n: number) => void) =>
    nilai > 0 && sekarang !== nilai ? (
      <button
        type="button"
        onClick={() => pakai(nilai)}
        aria-label={`Pakai harga terakhir ${rupiah(nilai)}`}
        className="flex min-h-11 cursor-pointer items-center self-start border-0 bg-transparent p-0 text-left font-sans text-[13px] font-semibold whitespace-nowrap text-emas-tua underline underline-offset-4"
      >
        Terakhir {rupiah(nilai)}
      </button>
    ) : undefined

  const dialogLogamBaru = (
    <LogamBaru
      namaAwal={logamBaru}
      barang={barang}
      onTutup={() => setLogamBaru(null)}
      onTersimpan={(id) => {
        setLogamBaru(null)
        setCariLogam('')
        pilihBarang(id)
      }}
    />
  )

  if (aktif.length === 0) {
    return (
      <div className="flex flex-col gap-3">
        <Pesan varian="info">Belum ada jenis logam aktif.</Pesan>
        <Tombol varian="kedua" onClick={() => setLogamBaru('')}>
          + Tambah jenis logam
        </Tombol>
        {dialogLogamBaru}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 items-start gap-4 tablet:grid-cols-[minmax(360px,1fr)_minmax(0,430px)] desktop:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] desktop:gap-6">
      {/* ---------------- Form ---------------- */}
      <div className="flex min-w-0 flex-col gap-3">
        <section aria-label="Customer" className="flex flex-col gap-2 rounded-kartu bg-putih p-3.5 tablet:p-4">
          {langsung ? (
            <div className="grid grid-cols-2 gap-2">
              <CustomerPicker label="Penjual" judul="Pilih penjual" terpilih={penjual} onPilih={pilihPenjual} kecuali={pembeli?.id} ringkas />
              <CustomerPicker label="Pembeli" judul="Pilih pembeli" terpilih={pembeli} onPilih={pilihPembeli} kecuali={penjual?.id} ringkas />
            </div>
          ) : jenis === 'beli' ? (
            <CustomerPicker label="Penjual (dari daftar customer)" judul="Pilih penjual" terpilih={penjual} onPilih={pilihPenjual} labelSamping />
          ) : (
            <CustomerPicker label="Pembeli (dari daftar customer)" judul="Pilih pembeli" terpilih={pembeli} onPilih={pilihPembeli} labelSamping />
          )}
        </section>

        <section aria-label="Pilih jenis logam" className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-bold text-teks-3">Jenis logam</span>
            <button
              type="button"
              onClick={() => setLogamBaru(kataLogam && tampilLogam.length === 0 ? cariLogam.trim() : '')}
              className="flex min-h-11 cursor-pointer items-center border-0 bg-transparent px-1 font-sans text-[13px] font-bold text-emas-tua underline underline-offset-4"
            >
              + Logam baru
            </button>
          </div>
          {banyakLogam && (
            <div>
              <label htmlFor="cari-logam" className="sr-only">
                Cari jenis logam
              </label>
              <input
                id="cari-logam"
                type="search"
                autoComplete="off"
                placeholder="Cari logam…"
                value={cariLogam}
                onChange={(e) => setCariLogam(e.target.value)}
                className="h-11 w-full rounded-tombol border border-garis-2 bg-putih px-3 font-sans text-[15px] text-teks placeholder:text-teks-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emas-tua"
              />
            </div>
          )}
          {tampilLogam.length === 0 ? (
            <div className="flex flex-col items-start gap-1 rounded-[14px] border-2 border-dashed border-garis-2 bg-putih px-3 py-2.5">
              <span className="text-[14px] text-teks-2">Tidak ada logam “{cariLogam.trim()}”.</span>
              <button
                type="button"
                onClick={() => setLogamBaru(cariLogam.trim())}
                className="flex min-h-11 cursor-pointer items-center border-0 bg-transparent p-0 text-left font-sans text-[14px] font-bold text-emas-tua underline underline-offset-4"
              >
                + Tambah “{cariLogam.trim()}” sebagai logam baru
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 min-[480px]:grid-cols-3 tablet:grid-cols-[repeat(auto-fill,minmax(140px,1fr))]">
              {tampilLogam.map((x) => (
                <LogamCard
                  key={x.id}
                  nama={x.nama}
                  stokKg={stokAwal.get(x.id)?.kg ?? 0}
                  hpp={x.hpp}
                  terpilih={x.id === b?.id}
                  onPilih={() => pilihBarang(x.id)}
                />
              ))}
            </div>
          )}
          {banyakLogam && !kataLogam && (
            <button
              type="button"
              aria-expanded={semuaLogam}
              onClick={() => setSemuaLogam((s) => !s)}
              className="flex min-h-11 cursor-pointer items-center gap-1 self-start border-0 bg-transparent px-1 font-sans text-[13px] font-bold text-emas-tua underline underline-offset-4"
            >
              {semuaLogam ? 'Tampilkan lebih sedikit' : `Tampilkan semua ${aktif.length} logam`}
              <Ikon nama={semuaLogam ? 'naik' : 'turun'} ukuran={16} tebal={2} />
            </button>
          )}
        </section>
        {dialogLogamBaru}

        <section aria-label="Berat dan harga" className="flex flex-col gap-3 rounded-kartu bg-putih p-3.5 tablet:p-4">
          <div className="grid grid-cols-2 gap-2.5">
            <AngkaInput
              id="berat-timbang"
              label="Berat timbang (kg)"
              jenis="kg"
              nilai={kotor}
              onUbah={setKotor}
              besar
              tegas
              satuan={false}
              placeholder="0"
              masukanRef={kotorRef}
            />
            <AngkaInput id="potongan" label="Potongan kotor (kg)" jenis="kg" nilai={potongan} onUbah={setPotongan} besar satuan={false} placeholder="0" />
          </div>
          {langsung ? (
            <div className="grid grid-cols-2 gap-2.5">
              <AngkaInput
                id="harga-beli"
                label="Harga beli /kg (Rp)"
                jenis="rp"
                nilai={hargaBeli}
                onUbah={setHargaBeli}
                besar
                satuan={false}
                placeholder="0"
                keterangan={b && hargaTerakhir(b.harga_beli, hargaBeli, setHargaBeli)}
              />
              <AngkaInput
                id="harga-jual"
                label="Harga jual /kg (Rp)"
                jenis="rp"
                nilai={harga}
                onUbah={setHarga}
                besar
                satuan={false}
                placeholder="0"
                keterangan={b && hargaTerakhir(b.harga_jual, harga, setHarga)}
              />
            </div>
          ) : (
            <AngkaInput
              id="harga"
              label={jenis === 'beli' ? 'Harga beli per kg (Rp)' : 'Harga jual per kg (Rp)'}
              jenis="rp"
              nilai={harga}
              onUbah={setHarga}
              besar
              satuan={false}
              placeholder="0"
              keterangan={b && hargaTerakhir(jenis === 'beli' ? b.harga_beli : b.harga_jual, harga, setHarga)}
            />
          )}
          <HasilBox {...hasil} />
          <button
            type="button"
            onClick={tambah}
            disabled={alasan !== null}
            className="h-[50px] cursor-pointer rounded-[14px] border-2 border-emas-tua bg-putih font-sans text-[15px] font-extrabold text-emas-tua disabled:cursor-not-allowed disabled:opacity-50"
          >
            + Tambah ke Nota
          </button>
          {alasan && ((kotor ?? 0) > 0 || (harga ?? 0) > 0) && (
            <p className="-mt-1 mb-0 text-center text-[13px] text-teks-2">{alasan}</p>
          )}
        </section>

        <section aria-label="Isi nota" className="flex flex-col rounded-kartu bg-putih px-3.5 py-1">
          {baris.length === 0 ? (
            <p className="my-2.5 text-[13px] text-teks-2">Belum ada barang di nota ini.</p>
          ) : (
            baris.map((r, i) => {
              const h = nota.baris[i]
              const nama = peta.get(r.barangId)?.nama ?? 'Logam'
              return (
                <div key={r.kunci} className="flex items-center gap-2 border-b border-garis py-2.5 last:border-b-0">
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="font-bold">{nama}</span>
                    <span className="text-[12px] text-teks-2 tabular-nums">
                      {langsung
                        ? `${angkaKg(h.bersih)} kg · beli ${angka(r.hargaBeli ?? 0)} → jual ${angka(r.harga)}`
                        : `${angkaKg(r.kotor)} − ${angkaKg(r.potongan)} = ${angkaKg(h.bersih)} kg × ${angka(r.harga)}`}
                    </span>
                    {h.galat && <span className="text-[12px] font-bold text-merah">{h.galat}</span>}
                  </div>
                  <span className="text-right font-extrabold tabular-nums">
                    {langsung ? `untung ${angka(h.jumlah - h.jumlahBeli)}` : angka(h.jumlah)}
                  </span>
                  <button
                    type="button"
                    aria-label={`Hapus baris ${i + 1}: ${nama}`}
                    onClick={() => setBaris(baris.filter((x) => x.kunci !== r.kunci))}
                    className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-tombol border-0 bg-transparent font-sans text-[22px] text-merah hover:bg-merah-bg"
                  >
                    ×
                  </button>
                </div>
              )
            })
          )}
        </section>

        <section aria-label="Pembayaran" className="flex flex-col gap-2 rounded-kartu bg-putih p-3.5 tablet:p-4">
          {langsung ? (
            <div className="grid grid-cols-1 gap-3.5">
              <BayarSisi
                id="dp-pembeli"
                pihak="pembeli"
                judul="Dari pembeli"
                tagihan={nota.total}
                nama={pembeli?.nama ?? null}
                saldo={saldoUtama}
                nilai={bayar}
                onUbah={(b) => {
                  setBayar(b)
                  setGalat(null)
                }}
              />
              <BayarSisi
                id="dp-penjual"
                pihak="penjual"
                judul="Ke penjual"
                tagihan={nota.totalBeli}
                nama={penjual?.nama ?? null}
                saldo={saldoBeli}
                nilai={bayarBeli}
                onUbah={(b) => {
                  setBayarBeli(b)
                  setGalat(null)
                }}
              />
            </div>
          ) : (
            <BayarSisi
              id="dp"
              pihak={pihakUtama}
              tagihan={nota.total}
              nama={kepada?.nama ?? null}
              saldo={saldoUtama}
              nilai={bayar}
              onUbah={(b) => {
                setBayar(b)
                setGalat(null)
              }}
            />
          )}
          {galatDp ? (
            <p role="alert" className="m-0 text-[13px] font-bold text-merah">
              {galatDp}
            </p>
          ) : (
            <p className="m-0 text-[12px] text-teks-2">
              Belum lunas: kas hanya menghitung uang yang dibayar sekarang; sisanya masuk Hutang &amp; piutang dan dilunasi dari
              halaman nota.
              {saldoUtama > 0 || saldoBeli > 0 ? ' Potongan saldo ditambah uang yang dibayar tercetak sebagai DP di nota.' : ''}
            </p>
          )}
        </section>

        <details className="group rounded-kartu bg-putih px-3.5">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 font-bold [&::-webkit-details-marker]:hidden">
            Lainnya
            <span className="text-[13px] font-semibold text-teks-2">pembayaran & catatan</span>
            <span className="ml-auto text-[13px] font-semibold text-teks-2">{pembayaran === 'transfer' ? 'Transfer' : 'Tunai'}</span>
            <Ikon nama="turun" ukuran={18} className="shrink-0 text-teks-2 transition-transform group-open:rotate-180" />
          </summary>
          <div className="flex flex-col gap-3 pb-3.5">
            <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
              <legend className="mb-1.5 p-0 text-[13px] font-semibold text-teks-2">Pembayaran</legend>
              <div className="grid grid-cols-2 gap-2">
                {(['tunai', 'transfer'] as const).map((x) => (
                  <label
                    key={x}
                    className="flex min-h-11 cursor-pointer items-center justify-center rounded-tombol border border-garis-2 bg-putih text-[15px] font-bold text-teks has-checked:border-emas has-checked:bg-emas-gradasi has-checked:text-hitam has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-emas-tua"
                  >
                    <input
                      type="radio"
                      name="pembayaran"
                      value={x}
                      checked={pembayaran === x}
                      onChange={() => setPembayaran(x)}
                      className="sr-only"
                    />
                    {x === 'tunai' ? 'Tunai' : 'Transfer'}
                  </label>
                ))}
              </div>
            </fieldset>
            <IsianPanjang
              id="catatan-nota"
              label="Catatan (boleh kosong)"
              rows={2}
              maxLength={300}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
            />
          </div>
        </details>
      </div>

      {/* ---------------- Pratinjau A4 (tablet/desktop) ---------------- */}
      <aside
        aria-label="Pratinjau nota A4"
        className="hidden min-w-0 flex-col gap-3 tablet:sticky tablet:top-4 tablet:flex tablet:max-h-[calc(100dvh-2rem)] tablet:overflow-y-auto desktop:max-w-[700px]"
      >
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[14px] font-extrabold text-teks-3">Pratinjau nota · A4</span>
          <span className="text-[12px] text-teks-2">ikut berubah saat mengetik</span>
        </div>
        <div className="rounded-kartu bg-garis p-2.5 desktop:p-3.5">
          <KertasA4
            usaha={{
              nama: usaha?.nama_usaha ?? 'REYOXA LOGAM',
              alamat: usaha?.alamat ?? '',
              wa: usaha?.no_wa ?? '',
              logoUrl: usaha?.logo_url ?? null,
              catatan: usaha?.catatan_nota ?? '',
            }}
            judul={jenis === 'beli' ? 'NOTA BELI' : 'NOTA JUAL'}
            nomor={ubah?.nomor ?? null}
            waktu={ubah ? new Date(ubah.tanggal) : new Date()}
            pihak={{
              label: jenis === 'beli' ? 'Penjual' : 'Pembeli',
              nama: kepada?.nama ?? null,
              detail: [kepada?.alamat, kepada?.no_hp].filter(Boolean).join(' · ') || null,
            }}
            pembayaran={pembayaran}
            dicatatOleh={akun.nama}
            baris={baris.map((r, i) => ({
              nama: peta.get(r.barangId)?.nama ?? 'Logam',
              kotor: r.kotor,
              potongan: r.potongan,
              bersih: nota.baris[i].bersih,
              harga: r.harga,
              jumlah: nota.baris[i].jumlah,
            }))}
            totalBerat={nota.totalBerat}
            total={nota.total}
            dp={dpKertas}
            belumLunas={!galatDp && nilai.belum}
          />
        </div>
        {langsung && (
          <p className="m-0 rounded-[6px] bg-hijau-bg px-2.5 py-2 text-[13px] font-bold text-hijau tabular-nums">
            Nota beli ke {penjual?.nama ?? 'penjual'}: {rupiah(nota.totalBeli)} · untung {rupiah(nota.untung ?? 0)}
          </p>
        )}
        {pesanGalat}
        <Tombol onClick={simpan} disabled={sibuk}>
          {teksSimpan}
        </Tombol>
      </aside>

      {/* ---------------- Bar bawah menempel (HP) ---------------- */}
      <div
        className="fixed inset-x-0 z-20 flex flex-col gap-2 border-t border-garis bg-putih px-4 py-2.5 tablet:hidden"
        // Nav bawah = 68 px + garis atas 1 px
        style={{ bottom: 'calc(var(--spacing-nav-bawah) + 1px + env(safe-area-inset-bottom))' }}
      >
        {pesanGalat}
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-[12px] text-teks-2 tabular-nums">{ringkas}</span>
            <span className="text-[20px] font-extrabold tabular-nums">{totalLabel}</span>
          </div>
          <Tombol onClick={simpan} disabled={sibuk} penuh={false} className="shrink-0">
            {teksSimpan}
          </Tombol>
        </div>
      </div>

      <KonfirmasiSimpan
        buka={tanya}
        ubah={ubah}
        jenis={jenis}
        stokBerubah={stokBerubah}
        totalBaru={nota.total}
        totalLama={ubah?.totalLama ?? 0}
        sibuk={simpanNota.isPending || ubahNota.isPending}
        onYa={kirim}
        onBatal={() => setTanya(false)}
      />
    </div>
  )
}

/**
 * Persetujuan sebelum menyimpan (permintaan owner: verifikasi 2 langkah untuk mengurangi stok):
 * - nota baru yang mengurangi stok (nota jual): "Yakin mengurangi stok?";
 * - ubah nota: selalu ditanya, dengan perubahan stok & total.
 */
function KonfirmasiSimpan({
  buka,
  ubah,
  jenis,
  stokBerubah,
  totalBaru,
  totalLama,
  sibuk,
  onYa,
  onBatal,
}: {
  buka: boolean
  ubah?: InfoUbahNota
  jenis: JenisNota
  stokBerubah: UbahStok[]
  totalBaru: number
  totalLama: number
  sibuk: boolean
  onYa: () => void
  onBatal: () => void
}) {
  const berkurang = teksStokBerkurang(stokBerubah)
  const judul = ubah ? `Simpan perubahan ${ubah.nomor}?` : 'Yakin mengurangi stok?'
  const teksYa = sibuk ? 'Menyimpan…' : ubah ? 'Ya, simpan perubahan' : 'Ya, kurangi stok & simpan'
  return (
    <ConfirmDialog
      buka={buka}
      judul={judul}
      teksYa={teksYa}
      teksBatal="Periksa lagi"
      bahaya={berkurang != null}
      sibuk={sibuk}
      onYa={onYa}
      onBatal={onBatal}
      isi={
        <>
          {ubah && (
            <p className="m-0 tabular-nums">
              Total {jenis === 'langsung' ? 'tagihan ' : ''}
              {totalLama !== totalBaru ? (
                <>
                  {rupiah(totalLama)} → <strong className="text-teks">{rupiah(totalBaru)}</strong>
                </>
              ) : (
                <strong className="text-teks">{rupiah(totalBaru)} (tetap)</strong>
              )}
              . Nomor nota tetap {ubah.nomor}; isi lama disimpan untuk owner.
            </p>
          )}
          {stokBerubah.length > 0 ? (
            <>
              {berkurang && <p className="m-0 font-bold text-merah">{berkurang} Pastikan berat sudah benar.</p>}
              <PerubahanStok data={stokBerubah} />
            </>
          ) : (
            <p className="m-0">{jenis === 'langsung' ? 'Transaksi langsung tidak mengubah stok gudang.' : 'Stok gudang tidak berubah.'}</p>
          )}
          {!ubah && (
            <p className="m-0 text-[13px]">
              Nota yang sudah disimpan hanya bisa diubah selama stok logamnya belum dipakai nota atau audit lain.
            </p>
          )}
        </>
      }
    />
  )
}
