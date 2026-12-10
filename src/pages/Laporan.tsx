import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { DataTerisi } from '../components/DataTerisi'
import { BarMeter, GrafikBatang, GrafikHarian } from '../components/Grafik'
import { Ikon } from '../components/Ikon'
import { usePesan } from '../components/Pesan'
import { RiwayatFoto } from '../components/RiwayatFoto'
import { StatCard } from '../components/StatCard'
import { TitikLogam } from '../components/TitikLogam'
import { Tombol } from '../components/Tombol'
import { useGrafikLaporan, useRingkasanBulan, useStokAkhir } from '../hooks/queries/buku'
import { usePengaturan } from '../hooks/queries/pengaturan'
import type { RingkasanBulan } from '../lib/buku'
import { angka, angkaKg, angkaKgBertanda, kg, rupiah, rupiahBertanda } from '../lib/format'
import { daftarBulan, labelNilaiStok, namaFileLaporan } from '../lib/laporan'
import { kirimPdf, unduhFile } from '../lib/pdf/bagikan'
import type { DataUsaha } from '../lib/pdf/dasarPdf'
import { bulanIni, namaBulan, namaBulanPendek, tanggalPanjang } from '../lib/tanggal'

const POLA_BULAN = /^\d{4}-(0[1-9]|1[0-2])$/

/**
 * /laporan — Laporan owner (SPEC 7.4, papan Laporan). Semua angka dari `ringkasan_bulan`.
 * Kartu utama "Untung penjualan" (SPEC 4), kartu pembelian/penjualan/nilai stok/selisih audit,
 * untung langsung, laba, stok per logam, riwayat foto, Simpan PDF & Kirim WhatsApp.
 */
export default function Laporan() {
  const [param, setParam] = useSearchParams()
  const pengaturan = usePengaturan()
  const kini = bulanIni()
  const bulanMulai = pengaturan.data?.tanggal_mulai?.slice(0, 7)
  const p = param.get('bulan') ?? ''
  let bulan = POLA_BULAN.test(p) && p <= kini ? p : kini
  if (bulanMulai && bulan < bulanMulai) bulan = bulanMulai
  const berjalan = bulan === kini
  const pilihanBulan = daftarBulan(bulanMulai, kini)

  const ringkasan = useRingkasanBulan(bulan)
  const stok = useStokAkhir(bulan, berjalan)
  const grafik = useGrafikLaporan(bulan)
  const r = ringkasan.data
  const [sibuk, setSibuk] = useState<'unduh' | 'kirim' | null>(null)
  const pesan = usePesan()

  useEffect(() => {
    void import('../lib/pdf/laporanPdf').then((m) => m.siapkanPdf())
  }, [])

  const pilihBulan = (gelap: boolean) => (
    <div className="relative shrink-0">
      <label htmlFor={gelap ? 'bulan-laporan-hp' : 'bulan-laporan'} className="sr-only">
        Bulan laporan
      </label>
      <select
        id={gelap ? 'bulan-laporan-hp' : 'bulan-laporan'}
        value={bulan}
        onChange={(e) => setParam(e.target.value === kini ? {} : { bulan: e.target.value }, { replace: true })}
        className={`h-11 cursor-pointer appearance-none rounded-full pr-9 pl-4 font-sans text-[14px] font-semibold ${
          gelap ? 'border-0 bg-hitam-2 text-putih' : 'border border-garis-2 bg-putih text-teks'
        }`}
      >
        {pilihanBulan.map((b) => (
          <option key={b} value={b}>
            {namaBulanPendek(b)}
          </option>
        ))}
      </select>
      <Ikon nama="turun" ukuran={16} tebal={2.2} className={`pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 ${gelap ? 'text-putih' : 'text-teks'}`} />
    </div>
  )

  const untungPenjualan = (
    <>
      <span className="text-[13px] text-krem-garis">Untung penjualan</span>
      <span className="text-[30px] leading-tight font-extrabold text-putih tabular-nums desktop:text-[34px]">
        {r ? rupiah(r.untung_penjualan) : '…'}
      </span>
      <span className="text-[12px] text-krem-garis">penjualan − modal (HPP) barang terjual</span>
    </>
  )

  async function buatPdf(): Promise<File> {
    if (!r || !stok.data) throw new Error('Data belum siap')
    const s = pengaturan.data
    const usaha: DataUsaha = {
      nama: s?.nama_usaha ?? 'REYOXA LOGAM',
      alamat: s?.alamat ?? '',
      wa: s?.no_wa ?? '',
      logoUrl: s?.logo_url ?? null,
      catatan: '',
    }
    const m = await import('../lib/pdf/laporanPdf')
    return m.buatPdfLaporan(
      { namaBulan: namaBulan(bulan), bulanBerjalan: berjalan, ringkasan: r, stok: stok.data, namaFile: namaFileLaporan(namaBulan(bulan)) },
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
      const h = await kirimPdf(buatPdf, `Laporan owner ${namaBulan(bulan)} dari Reyoxa Logam`)
      if (h.cara === 'unduh') pesan.sukses(`${h.nama} sudah diunduh. Lampirkan file itu di WhatsApp yang terbuka.`)
    } catch {
      pesan.galat('PDF gagal dibuat. Periksa internet lalu coba lagi.')
    } finally {
      setSibuk(null)
    }
  }
  const siapPdf = ringkasan.isSuccess && stok.isSuccess

  return (
    <>
      {/* HP: header hitam, pilihan bulan, dan untung penjualan (papan Laporan) */}
      <header className="area-gelap border-b-[3px] border-emas-garis bg-hitam px-4 pt-[22px] pb-[18px] tablet:hidden">
        <div className="flex items-center gap-2">
          <Link to="/" aria-label="Kembali" className="flex size-11 shrink-0 items-center justify-center rounded-tombol text-putih">
            <Ikon nama="kembali" tebal={2} />
          </Link>
          <h1 className="m-0 min-w-0 flex-1 truncate text-[20px] font-extrabold text-putih">Laporan Owner</h1>
          {pilihBulan(true)}
        </div>
        <div className="mt-3.5 flex flex-col gap-0.5 px-1">{untungPenjualan}</div>
      </header>

      {/* Tablet/desktop */}
      <header className="hidden items-center justify-between gap-4 px-5 pt-[18px] tablet:flex desktop:px-9 desktop:pt-7">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[13px] text-teks-2">{tanggalPanjang()}</span>
          <h1 className="m-0 text-[24px] leading-tight font-extrabold text-hitam desktop:text-[28px]">Laporan Owner</h1>
        </div>
        {pilihBulan(false)}
      </header>

      <div className="grid grid-cols-1 items-start gap-3 px-4 py-3.5 tablet:grid-cols-2 tablet:gap-4 tablet:px-5 tablet:pt-4 desktop:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] desktop:gap-6 desktop:px-9 desktop:pt-5">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="area-gelap hidden flex-col gap-0.5 rounded-kartu bg-hitam px-5 py-4 tablet:flex">{untungPenjualan}</div>
          <DataTerisi query={ringkasan}>{(x) => <KartuLaporan r={x} berjalan={berjalan} />}</DataTerisi>

          <section aria-labelledby="judul-untung-logam" className="flex flex-col gap-2 rounded-kartu border border-garis bg-putih px-4 py-3.5 shadow-tipis">
            <div className="flex flex-col">
              <h2 id="judul-untung-logam" className="m-0 text-[15px] font-extrabold">
                Untung per logam
              </h2>
              <span className="text-[12px] text-teks-2">penjualan − modal (HPP) + untung transaksi langsung</span>
            </div>
            <DataTerisi query={grafik}>
              {(g) =>
                g.perLogam.length === 0 ? (
                  <p className="m-0 py-1 text-[14px] text-teks-2">Belum ada penjualan atau transaksi langsung di {namaBulan(bulan)}.</p>
                ) : (
                  <GrafikBatang baris={g.perLogam.map((u) => ({ kunci: String(u.barangId ?? 'lain'), label: u.nama, nilai: u.untung, titik: u.warna }))} />
                )
              }
            </DataTerisi>
          </section>

          <Link
            to={bulan === kini ? '/buku' : `/buku?bulan=${bulan}`}
            className="flex min-h-11 items-center justify-between gap-2.5 rounded-kartu border border-garis bg-putih px-4 py-3.5 text-teks no-underline hover:border-garis-2"
          >
            <span className="flex min-w-0 flex-col">
              <span className="text-[14px] font-extrabold">Buku besar &amp; neraca</span>
              <span className="text-[12px] text-teks-2">Buku stok per logam, kas, neraca sederhana</span>
            </span>
            <Ikon nama="lanjut" tebal={2.4} className="shrink-0 text-emas-tua" />
          </Link>
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <section aria-labelledby="judul-harian" className="flex flex-col gap-2 rounded-kartu border border-garis bg-putih px-4 py-3.5 shadow-tipis">
            <h2 id="judul-harian" className="m-0 text-[15px] font-extrabold">
              Penjualan &amp; pembelian per hari
            </h2>
            <DataTerisi query={grafik}>
              {(g) =>
                g.harian.every((h) => !h.jual && !h.beli) ? (
                  <p className="m-0 py-1 text-[14px] text-teks-2">Belum ada pembelian atau penjualan di {namaBulan(bulan)}.</p>
                ) : (
                  <GrafikHarian hari={g.harian} />
                )
              }
            </DataTerisi>
          </section>

          <section aria-labelledby="judul-stok-logam" className="flex flex-col rounded-kartu border border-garis bg-putih shadow-tipis">
            <div className="flex items-baseline justify-between gap-2 px-3.5 pt-3">
              <h2 id="judul-stok-logam" className="m-0 text-[15px] font-extrabold">
                Stok per logam
              </h2>
              {stok.isSuccess && <span className="text-[12px] text-teks-2">{stok.data.length} logam · nilai terbesar di atas</span>}
            </div>
            {/* Memuat / galat / sinyal putus butuh jarak dari tepi kartu; tabel sudah punya jaraknya sendiri. */}
            <div className={stok.data === undefined ? 'px-3.5 pt-2 pb-3' : 'contents'}>
              <DataTerisi query={stok}>
                {(daftar) => {
                  const urut = [...daftar].sort((a, b) => b.nilai - a.nilai || b.kg - a.kg)
                  const maksNilai = Math.max(0, ...urut.map((b) => b.nilai))
                  return (
                    // Blok pendek: daftar logam bisa di-scroll di dalam kotak, kepala & total tetap terlihat
                    <div className="max-h-[340px] overflow-y-auto px-3.5" tabIndex={0} aria-label="Daftar stok per logam (bisa di-scroll)">
                      <table className="w-full table-fixed border-collapse text-[14px] tabular-nums">
                        <colgroup>
                          <col className="w-[42%]" />
                          <col className="w-[26%]" />
                          <col className="w-[32%]" />
                        </colgroup>
                        <thead className="sticky top-0 z-[1] bg-putih">
                          <tr className="text-[12px] font-bold text-teks-2">
                            <th scope="col" className="py-2.5 text-left">
                              Logam
                            </th>
                            <th scope="col" className="px-1 py-2.5 text-right">
                              Stok
                            </th>
                            <th scope="col" className="py-2.5 text-right">
                              Nilai
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {urut.length === 0 && (
                            <tr className="border-t border-garis">
                              <td colSpan={3} className="py-3 text-[14px] text-teks-2">
                                Belum ada jenis logam.
                              </td>
                            </tr>
                          )}
                          {urut.map((b) => (
                            <tr key={b.barangId} className="border-t border-garis">
                              <th scope="row" className="py-2 pr-2 text-left font-bold">
                                <span className="flex min-w-0 items-center gap-2">
                                  <TitikLogam warna={b.warna} />
                                  <span className="truncate">{b.nama}</span>
                                </span>
                                {maksNilai > 0 && (
                                  <span className="mt-1.5 block pl-5">
                                    <BarMeter nilai={b.nilai} maks={maksNilai} warna={b.warna} />
                                  </span>
                                )}
                              </th>
                              <td className="px-1 py-2 text-right align-top whitespace-nowrap">{kg(b.kg)}</td>
                              <td className="py-2 text-right align-top">{angka(b.nilai)}</td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="sticky bottom-0 bg-putih">
                          <tr className="border-t-2 border-hitam font-extrabold">
                            <th scope="row" className="py-2.5 text-left">
                              Total
                            </th>
                            <td />
                            <td className="py-2.5 text-right">{angka(urut.reduce((s, b) => s + b.nilai, 0))}</td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )
                }}
              </DataTerisi>
            </div>
          </section>

          <RiwayatFoto bulan={bulan} />

          <div className="flex flex-col gap-2">
            {pesan.tampil}
            <div className="grid grid-cols-2 gap-2.5">
              <Tombol varian="garisHitam" onClick={simpanPdf} disabled={!siapPdf || sibuk != null}>
                {sibuk === 'unduh' ? 'Membuat PDF…' : 'Simpan PDF'}
              </Tombol>
              <Tombol onClick={kirim} disabled={!siapPdf || sibuk != null}>
                {sibuk === 'kirim' ? 'Membuat PDF…' : 'Kirim WhatsApp'}
              </Tombol>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

function KartuLaporan({ r, berjalan }: { r: RingkasanBulan; berjalan: boolean }) {
  const nadaAudit = r.selisih_audit_rp < 0 ? 'merah' : r.selisih_audit_rp > 0 ? 'hijau' : undefined
  const warnaAudit = nadaAudit === 'merah' ? 'text-merah' : nadaAudit === 'hijau' ? 'text-hijau' : 'text-teks-2'
  return (
    <>
      <div className="grid grid-cols-2 gap-2.5">
        <StatCard ukuran="sedang" label="Pembelian" nilai={rupiah(r.pembelian)} keterangan={`${angkaKg(r.kg_masuk)} kg masuk`} />
        <StatCard ukuran="sedang" label="Penjualan" nilai={rupiah(r.penjualan)} keterangan={`${angkaKg(r.kg_keluar)} kg keluar`} />
        <StatCard ukuran="sedang" label={labelNilaiStok(berjalan)} nilai={rupiah(r.nilai_stok_akhir)} keterangan="dihitung dari HPP rata-rata" />
        <Link to="/audit" className="flex rounded-kartu text-teks no-underline [&>div]:flex-1">
          <StatCard
            ukuran="sedang"
            label="Selisih audit"
            nilai={`${angkaKgBertanda(r.selisih_audit_kg)} kg`}
            nada={nadaAudit}
            keterangan={<span className={warnaAudit}>{rupiahBertanda(r.selisih_audit_rp)}</span>}
          />
        </Link>
      </div>

      <Link
        to="/audit"
        className={`flex items-center justify-between gap-2.5 rounded-kartu px-4 py-3.5 no-underline ${r.untung_langsung < 0 ? 'bg-merah-bg text-merah' : 'bg-hijau-bg text-hijau'}`}
      >
        <span className="flex min-w-0 flex-col text-[12px]">
          <span>Untung transaksi langsung</span>
          <span>tanpa lewat stok gudang</span>
        </span>
        <span className="shrink-0 text-[22px] font-extrabold tabular-nums">{rupiah(r.untung_langsung)}</span>
      </Link>

      <section aria-labelledby="judul-laba" className="flex flex-col gap-0.5 rounded-kartu border border-garis bg-putih px-4 py-3.5 shadow-tipis">
        <h2 id="judul-laba" className="m-0 text-[13px] font-semibold text-teks-2">
          Laba bulan ini
        </h2>
        <span className={`text-[24px] leading-tight font-extrabold ${r.laba < 0 ? 'text-merah' : 'text-hijau'}`}>{rupiah(r.laba)}</span>
        <span className="mt-2 mb-1.5 text-[12px] font-bold text-teks-2">Dari mana laba ini</span>
        {/* Grafik asal laba: tiap bagian plus (hijau) atau minus (merah) dari garis nol */}
        <GrafikBatang
          warnaPlus="hijau"
          baris={[
            { kunci: 'jual', label: 'Untung penjualan', nilai: r.untung_penjualan },
            { kunci: 'langsung', label: 'Untung transaksi langsung', nilai: r.untung_langsung },
            { kunci: 'audit', label: 'Selisih audit', nilai: r.selisih_audit_rp },
          ]}
        />
      </section>
    </>
  )
}
