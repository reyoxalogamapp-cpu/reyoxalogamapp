import { useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router'
import { AngkaNaik } from '../components/AngkaNaik'
import { Badge } from '../components/Badge'
import { DataTerisi } from '../components/DataTerisi'
import { BarMeter, MiniBatang } from '../components/Grafik'
import { Ikon, type NamaIkon } from '../components/Ikon'
import { GAYA_JENIS } from '../components/KartuNota'
import { LogoUsaha } from '../components/Logo'
import { PanahBulat, TautanPil } from '../components/TautanPil'
import { TitikLogam } from '../components/TitikLogam'
import { useBarang } from '../hooks/queries/barang'
import { useNota7Hari, useNotaTerakhir } from '../hooks/queries/nota'
import { usePengaturan } from '../hooks/queries/pengaturan'
import { useSisaHutangPiutang } from '../hooks/queries/hutangPiutang'
import { useSisaBelumLunas } from '../hooks/queries/sisa'
import { useSaldoCustomer } from '../hooks/queries/saldo'
import { kelompokkanSaldo, NAMA_SALDO } from '../lib/saldo'
import { useAkun } from '../hooks/usePeran'
import { useAntrean } from '../hooks/useAntrean'
import { bagiAntrean, teksJumlah } from '../lib/statusAntrean'
import { angka, angkaBertanda, kg, rupiah } from '../lib/format'
import { persenBanding } from '../lib/grafik'
import type { JenisNota } from '../lib/hitung'
import { NAMA_JENIS, namaCustomer, namaLogam } from '../lib/notaRingkas'
import { belumLunas, HARI_LAMA, JUDUL_PIHAK, kelompokkanSisa, teksJumlahSisa } from '../lib/sisa'
import { gerakSorot } from '../lib/sorot'
import { TandaBelumLunas } from '../components/TandaBelumLunas'
import { sapaan, tanggalPanjang, tanggalPendek } from '../lib/tanggal'

/**
 * / — Beranda (SPEC 7, papan Main): beli & jual hari ini, tombol Nota Beli / Nota Jual /
 * Transaksi Langsung, stok gudang, dan 5 nota terakhir (untung langsung khusus owner).
 * Panel atas hitam-emas dengan sapaan; angka menghitung naik, grafik tumbuh, kartu muncul
 * bertahap (semua mati bila perangkat memilih "kurangi gerakan").
 */
/** Stok gudang: sekian logam teratas dulu, sisanya lewat "Tampilkan semua" */
const BATAS_STOK = 6

/** Muncul bertahap: jeda animasi `masuk` dalam ms */
const jeda = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` })

/** Kilau di panel hitam dibuat samar */
const KILAU_SAMAR = { '--kilau': 'rgb(255 255 255 / 0.07)' } as CSSProperties

interface AngkaHariIni {
  label: string
  nama: string
  ikon: NamaIkon
  rp: number | undefined
  kg: number | undefined
  kemarin: number | undefined
  seri: number[] | undefined
}

export default function Beranda() {
  const akun = useAkun()
  const owner = akun.peran === 'owner'
  const tujuhHari = useNota7Hari()
  const barang = useBarang()
  const terakhir = useNotaTerakhir()
  const namaUsaha = usePengaturan().data?.nama_usaha?.trim()
  const [semuaStok, setSemuaStok] = useState(false)

  const hari = tujuhHari.data
  const h = hari?.at(-1) // hari ini
  const kmr = hari?.at(-2) // kemarin
  const kartuHariIni: AngkaHariIni[] = [
    { label: 'Beli hari ini', nama: 'Beli', ikon: 'masuk', rp: h?.beli, kg: h?.kgBeli, kemarin: kmr?.beli, seri: hari?.map((x) => x.beli) },
    { label: 'Jual hari ini', nama: 'Jual', ikon: 'keluarBarang', rp: h?.jual, kg: h?.kgJual, kemarin: kmr?.jual, seri: hari?.map((x) => x.jual) },
  ]
  // Stok gudang: terbanyak di atas; bar tipis = stok dibanding logam terbanyak (warna logam)
  const stokUrut = (barang.data ?? []).filter((b) => b.aktif || b.stok_kg !== 0).sort((a, b) => b.stok_kg - a.stok_kg)
  const totalKg = stokUrut.reduce((s, b) => s + Math.round(b.stok_kg * 10), 0) / 10

  const sapa = sapaan()
  const nama = akun.nama?.trim()
  const salam = (
    <>
      {sapa}
      {nama ? ',' : ''}
      {nama && (
        <>
          {' '}
          <span className="teks-emas">{nama}</span>
        </>
      )}
    </>
  )

  return (
    <>
      {/* HP: header hitam dengan logo, tanggal, sapaan, dan beli/jual hari ini (papan Main) */}
      <header
        className="area-gelap kilau border-b-[3px] border-emas-garis bg-hitam px-5 pt-[26px] pb-[52px] tablet:hidden"
        style={KILAU_SAMAR}
      >
        <PolaTitik />
        <div className="flex items-center gap-3">
          <LogoUsaha ukuran={52} hiasan />
          <div className="flex min-w-0 flex-1 flex-col">
            <h1 className="m-0 truncate text-[16px] font-extrabold text-putih">{namaUsaha || 'Reyoxa Logam'}</h1>
            <span className="text-[12px] text-krem-garis">{tanggalPendek()}</span>
          </div>
          <Link
            to="/pengaturan"
            aria-label="Pengaturan"
            className="flex size-11 shrink-0 items-center justify-center rounded-tombol text-krem-garis transition-transform duration-500 hover:rotate-90"
          >
            <Ikon nama="pengaturan" />
          </Link>
        </div>
        <p className="m-0 mt-4 flex animate-masuk items-center gap-2 truncate text-[15px] font-bold text-putih">
          <TitikHidup />
          <span className="truncate">{salam}</span>
        </p>
        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          {kartuHariIni.map((k, i) => (
            <KartuHariIni key={k.label} k={k} hari={hari?.map((x) => x.tanggal)} urutan={i} ringkas />
          ))}
        </div>
      </header>

      {/* Tablet/desktop: panel hitam-emas */}
      <header
        className="area-gelap kilau mx-5 mt-[18px] hidden rounded-kartu border-b-[3px] border-emas-garis bg-hitam p-5 shadow-tipis tablet:block desktop:mx-9 desktop:mt-7 desktop:p-7"
        style={KILAU_SAMAR}
      >
        <PolaTitik />
        <div className="grid gap-5 desktop:grid-cols-[minmax(0,1fr)_minmax(0,1.55fr)] desktop:items-center desktop:gap-8">
          <div className="flex min-w-0 animate-masuk flex-col gap-1.5">
            <span className="flex items-center gap-2 text-[13px] font-semibold text-krem-garis">
              <TitikHidup />
              {tanggalPanjang()}
            </span>
            <h1 className="m-0 text-[22px] leading-tight font-extrabold text-putih desktop:text-[24px]">
              <span className="sr-only">Beranda. </span>
              {salam}
            </h1>
            <span className="text-[13px] text-krem-garis">Ringkasan beli &amp; jual hari ini.</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {kartuHariIni.map((k, i) => (
              <KartuHariIni key={k.label} k={k} hari={hari?.map((x) => x.tanggal)} urutan={i} />
            ))}
          </div>
        </div>
      </header>

      <div className="-mt-8 flex flex-col gap-3.5 px-4 pb-5 tablet:mt-0 tablet:px-5 tablet:pt-4 desktop:gap-[18px] desktop:px-9 desktop:pt-5">
        <div role="group" aria-label="Tulis nota" className="grid grid-cols-2 gap-2.5 desktop:grid-cols-3 desktop:gap-3">
          <AksiCepat to="/nota/baru?jenis=beli" judul="Nota Beli" sub="Barang masuk" ikon="masuk" gaya="emas" urutan={0} />
          <AksiCepat to="/nota/baru?jenis=jual" judul="Nota Jual" sub="Barang keluar" ikon="keluarBarang" gaya="hitam" urutan={1} />
          <AksiCepat
            to="/nota/baru?jenis=langsung"
            judul="Transaksi Langsung"
            sub="Beli & jual sekaligus"
            ikon="tukar"
            gaya="krem"
            urutan={2}
            className="col-span-2 desktop:col-span-1"
          />
        </div>

        <KartuBelumTerkirim />
        <div className="grid grid-cols-1 items-stretch gap-3.5 tablet:grid-cols-2 tablet:gap-4 desktop:gap-6">
          <KartuHutangPiutang />
          <KartuSaldo />
        </div>

        <div className="grid grid-cols-1 items-start gap-3.5 tablet:grid-cols-2 tablet:gap-4 desktop:gap-6">
          {/* Stok gudang */}
          <section
            aria-labelledby="judul-stok"
            onPointerMove={gerakSorot}
            className="sorot-kursor flex animate-masuk flex-col gap-1 rounded-kartu border border-garis bg-putih p-4 shadow-tipis"
            style={jeda(380)}
          >
            <JudulKartu
              id="judul-stok"
              ikon="kotak"
              judul="Stok gudang"
              sub={stokUrut.length > 0 ? <AngkaNaik nilai={totalKg} format={(n) => `Total ${kg(n)} di gudang`} desimal={1} /> : undefined}
              aksi={<TautanPil to="/audit">Audit stok</TautanPil>}
            />
            <DataTerisi query={barang}>
              {() => {
                const urut = stokUrut
                const maksKg = Math.max(0, ...urut.map((b) => b.stok_kg))
                const tampil = semuaStok ? urut : urut.slice(0, BATAS_STOK)
                return (
                  <>
                    {urut.length === 0 ? (
                      <p className="m-0 border-t border-garis py-3 text-[14px] text-teks-2">Belum ada jenis logam.</p>
                    ) : (
                      <>
                        <ul className="m-0 mt-1 flex list-none flex-col p-0">
                          {tampil.map((b, i) => (
                            <li
                              key={b.id}
                              className="flex animate-masuk flex-col gap-1.5 border-t border-garis py-2.5"
                              style={jeda(i < BATAS_STOK ? 440 + i * 50 : (i - BATAS_STOK) * 40)}
                            >
                              <span className="flex items-center justify-between gap-3">
                                <span className="flex min-w-0 items-center gap-2.5">
                                  <TitikLogam warna={b.warna} />
                                  <span className="truncate font-semibold">{b.nama}</span>
                                </span>
                                <span className="shrink-0 font-extrabold tabular-nums">{kg(b.stok_kg)}</span>
                              </span>
                              <span className="pl-[22px]">
                                <BarMeter
                                  nilai={b.stok_kg}
                                  maks={maksKg}
                                  warna={b.warna}
                                  animasi
                                  jeda={i < BATAS_STOK ? 560 + i * 60 : (i - BATAS_STOK) * 40 + 120}
                                />
                              </span>
                            </li>
                          ))}
                        </ul>
                        {urut.length > BATAS_STOK && (
                          <button
                            type="button"
                            aria-expanded={semuaStok}
                            onClick={() => setSemuaStok((s) => !s)}
                            className="group mt-1 inline-flex min-h-11 cursor-pointer items-center gap-1.5 self-start rounded-full border border-garis bg-latar py-1 pr-1 pl-3.5 font-sans text-[13px] font-bold text-teks-3 transition-[border-color,background-color,transform] duration-200 hover:border-krem-garis hover:bg-krem active:scale-[0.97]"
                          >
                            {semuaStok ? 'Tampilkan lebih sedikit' : `Tampilkan semua ${urut.length} logam`}
                            <span
                              aria-hidden="true"
                              className="flex size-8 items-center justify-center rounded-full bg-putih text-emas-tua transition-colors duration-300 group-hover:bg-emas-gradasi group-hover:text-hitam"
                            >
                              <Ikon nama="turun" ukuran={16} tebal={2.4} className={`transition-transform duration-300 ${semuaStok ? 'rotate-180' : ''}`} />
                            </span>
                          </button>
                        )}
                      </>
                    )}
                  </>
                )
              }}
            </DataTerisi>
            <p className="m-0 mt-1.5 text-[12px] text-teks-2">Stok bertambah otomatis dari nota beli dan berkurang dari nota jual.</p>
          </section>

          {/* Nota terakhir */}
          <section
            aria-labelledby="judul-terakhir"
            onPointerMove={gerakSorot}
            className="sorot-kursor flex animate-masuk flex-col gap-1 rounded-kartu border border-garis bg-putih p-4 shadow-tipis"
            style={jeda(440)}
          >
            <JudulKartu id="judul-terakhir" ikon="nota" judul="Nota terakhir" aksi={<TautanPil to="/nota">Lihat semua</TautanPil>} />
            <DataTerisi query={terakhir}>
              {(daftar) =>
                daftar.length === 0 ? (
                  <p className="m-0 mt-1 border-t border-garis py-3 text-[14px] text-teks-2">Belum ada nota. Ketuk Nota Beli untuk mulai.</p>
                ) : (
                  <ul className="m-0 mt-1 flex list-none flex-col p-0">
                    {daftar.map((n, i) => {
                      const batal = n.status === 'batal'
                      const untung = owner && n.jenis === 'langsung' && !batal
                      const gaya = GAYA_JENIS[n.jenis as JenisNota] ?? GAYA_JENIS.beli
                      return (
                        <li key={n.id} className="animate-masuk border-t border-garis" style={jeda(520 + i * 60)}>
                          <Link
                            to={`/nota/${n.id}`}
                            className="group -mx-2 flex min-h-11 items-center gap-3 rounded-tombol px-2 py-2.5 text-teks no-underline transition-colors duration-200 hover:bg-latar"
                          >
                            <span
                              aria-hidden="true"
                              className={`flex size-9 shrink-0 items-center justify-center rounded-full transition-transform duration-300 group-hover:scale-110 ${gaya.kelas} ${
                                batal ? 'opacity-50' : ''
                              }`}
                            >
                              <Ikon nama={gaya.ikon} ukuran={17} tebal={2} />
                            </span>
                            <span className="flex min-w-0 flex-1 flex-col">
                              <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                                <span className="truncate font-bold">
                                  {n.nomor} · {namaCustomer(n)}
                                </span>
                                {batal && <Badge varian="merah">Dibatalkan</Badge>}
                                {belumLunas(n, n.pelunasan) && <TandaBelumLunas tanggal={n.tanggal} />}
                              </span>
                              <span className="truncate text-[12px] text-teks-2 tabular-nums">
                                {NAMA_JENIS[n.jenis as JenisNota]} · {namaLogam(n)} · {kg(n.total_berat)}
                              </span>
                            </span>
                            <span
                              className={`shrink-0 font-extrabold tabular-nums ${
                                batal ? 'text-teks-2 line-through' : untung ? (n.untung < 0 ? 'text-merah' : 'text-hijau') : ''
                              }`}
                            >
                              {untung ? angkaBertanda(n.untung) : angka(n.total)}
                            </span>
                            <Ikon
                              nama="lanjut"
                              ukuran={16}
                              tebal={2.2}
                              className="hidden shrink-0 text-emas-tua opacity-0 transition-[opacity,transform] duration-200 group-hover:translate-x-0.5 group-hover:opacity-100 tablet:block"
                            />
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                )
              }
            </DataTerisi>
          </section>
        </div>
      </div>
    </>
  )
}

/** Pola titik emas samar di pojok kanan atas panel hitam, memudar ke kiri bawah */
function PolaTitik() {
  return (
    <span
      aria-hidden="true"
      className="pola-titik pointer-events-none absolute inset-0 -z-10"
      style={{ maskImage: 'radial-gradient(110% 100% at 100% 0%, #000 0%, transparent 62%)', WebkitMaskImage: 'radial-gradient(110% 100% at 100% 0%, #000 0%, transparent 62%)' }}
    />
  )
}

/** Titik emas berdenyut di samping tanggal / sapaan */
function TitikHidup() {
  return (
    <span aria-hidden="true" className="relative flex size-2 shrink-0">
      <span className="absolute inline-flex size-full animate-denyut rounded-full bg-emas-terang opacity-70" />
      <span className="relative inline-flex size-2 rounded-full bg-emas-terang" />
    </span>
  )
}

/**
 * Kartu beli/jual hari ini di panel hitam: ikon, perubahan dibanding kemarin, angka yang menghitung
 * naik, berat, dan batang 7 hari yang tumbuh. `ringkas` = ukuran HP.
 */
function KartuHariIni({ k, hari, urutan, ringkas = false }: { k: AngkaHariIni; hari: string[] | undefined; urutan: number; ringkas?: boolean }) {
  const persen = k.rp != null && k.kemarin != null ? persenBanding(k.rp, k.kemarin) : null
  return (
    <div
      onPointerMove={gerakSorot}
      className={`sorot-kursor flex min-w-0 animate-masuk flex-col rounded-tombol border border-putih/10 bg-hitam-2/70 [--sorot:color-mix(in_srgb,var(--color-emas-terang)_16%,transparent)] ${
        ringkas ? 'gap-0.5 px-3 py-2.5' : 'gap-1 p-4'
      }`}
      style={jeda(120 + urutan * 90)}
    >
      <span className="flex items-center justify-between gap-1.5">
        <span className="flex min-w-0 items-center gap-1.5">
          {!ringkas && (
            <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emas-terang/15 text-emas-terang">
              <Ikon nama={k.ikon} ukuran={15} tebal={2.2} />
            </span>
          )}
          <span className={`truncate text-krem-garis ${ringkas ? 'text-[12px]' : 'text-[13px] font-semibold'}`}>{k.label}</span>
        </span>
        {persen != null && <BandingKemarin persen={persen} />}
      </span>
      <span className={`truncate leading-tight font-extrabold text-putih ${ringkas ? 'text-[18px]' : 'text-[24px] desktop:text-[26px]'}`}>
        {k.rp == null ? '…' : <AngkaNaik nilai={k.rp} format={rupiah} />}
      </span>
      <span className="text-[12px] text-krem-garis tabular-nums">{k.kg == null ? '' : <AngkaNaik nilai={k.kg} format={kg} desimal={1} />}</span>
      {k.seri && hari && (
        <span className="mt-2 flex flex-col gap-1">
          <MiniBatang nilai={k.seri} tanggal={hari} label={k.nama} gelap animasi jeda={350 + urutan * 120} />
          <span className="text-[11px] text-krem-garis/80">7 hari terakhir</span>
        </span>
      )}
    </div>
  )
}

/** "▲ 25%" / "▼ 10%" / "= 0%" dibanding kemarin (netral: naik belum tentu baik untuk beli) */
function BandingKemarin({ persen }: { persen: number }) {
  const arah = persen > 0 ? 'naik' : persen < 0 ? 'turun' : null
  const teks = `${Math.abs(persen) > 999 ? '999+' : Math.abs(persen)}%`
  return (
    <span
      title={arah ? `${arah === 'naik' ? 'Naik' : 'Turun'} ${teks} dibanding kemarin` : 'Sama dengan kemarin'}
      className="inline-flex shrink-0 animate-pop items-center gap-0.5 rounded-full bg-putih/10 py-0.5 pr-1.5 pl-1 text-[11px] font-bold text-krem tabular-nums"
      style={jeda(700)}
    >
      {arah ? <Ikon nama={arah} ukuran={11} tebal={3} /> : <span aria-hidden="true">=</span>}
      <span className="sr-only">{arah ? `${arah} ` : 'sama, '}</span>
      {teks}
      <span className="sr-only"> dibanding kemarin</span>
    </span>
  )
}

/** Tombol tulis nota: ikon dalam lingkaran, judul, keterangan kecil; terangkat sedikit saat diarahkan. */
function AksiCepat({
  to,
  judul,
  sub,
  ikon,
  gaya,
  urutan,
  className = '',
}: {
  to: string
  judul: string
  sub: string
  ikon: NamaIkon
  gaya: 'emas' | 'hitam' | 'krem'
  urutan: number
  className?: string
}) {
  const kelas = {
    emas: { kartu: 'kilau bg-emas-gradasi text-hitam', ikon: 'bg-hitam text-emas-terang', sub: 'text-hitam/75', panah: 'text-hitam' },
    hitam: {
      kartu: 'area-gelap sorot-kursor bg-hitam text-putih [--sorot:color-mix(in_srgb,var(--color-emas-terang)_22%,transparent)]',
      ikon: 'bg-emas-gradasi text-hitam',
      sub: 'text-krem-garis',
      panah: 'text-emas-terang',
    },
    krem: { kartu: 'sorot-kursor border border-krem-garis bg-krem text-emas-gelap', ikon: 'border border-krem-garis bg-putih text-emas-tua', sub: 'text-emas-gelap', panah: 'text-emas-tua' },
  }[gaya]
  return (
    <Link
      to={to}
      onPointerMove={gaya === 'emas' ? undefined : gerakSorot}
      className={`group flex min-h-[68px] animate-masuk items-center gap-2.5 rounded-kartu px-3 py-3 no-underline shadow-tipis transition-transform duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] tablet:gap-3 tablet:px-4 ${kelas.kartu} ${className}`}
      style={jeda(200 + urutan * 70)}
    >
      <span
        aria-hidden="true"
        className={`flex size-9 shrink-0 items-center justify-center rounded-full transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6 tablet:size-10 ${kelas.ikon}`}
      >
        <Ikon nama={ikon} ukuran={18} tebal={2.2} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[16px] leading-tight font-extrabold">{judul}</span>
        <span className={`truncate text-[12px] font-semibold ${kelas.sub}`}>{sub}</span>
      </span>
      <Ikon
        nama="lanjut"
        ukuran={18}
        tebal={2.4}
        className={`shrink-0 transition-transform duration-300 group-hover:translate-x-1 ${kelas.panah} ${gaya === 'krem' ? '' : 'hidden tablet:block'}`}
      />
    </Link>
  )
}

/** Judul kartu: ikon dalam lingkaran krem, judul (+ keterangan kecil), dan aksi di kanan. */
function JudulKartu({ id, ikon, judul, sub, aksi }: { id: string; ikon: NamaIkon; judul: string; sub?: ReactNode; aksi?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2.5">
        <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-krem text-emas-tua">
          <Ikon nama={ikon} ukuran={18} tebal={2} />
        </span>
        <div className="flex min-w-0 flex-col">
          <h2 id={id} className="m-0 text-[16px] leading-tight font-extrabold">
            {judul}
          </h2>
          {sub && <span className="text-[12px] text-teks-2 tabular-nums">{sub}</span>}
        </div>
      </div>
      {aksi}
    </div>
  )
}

/**
 * Nota/audit di antrean perangkat yang belum sampai ke server (RENCANA-TABLET 3.4).
 * Hanya tampil bila ada; ketuk → Daftar nota (bagian Belum terkirim / Perlu dicek).
 */
function KartuBelumTerkirim() {
  const isi = useAntrean()
  if (!isi || isi.length === 0) return null
  const dicek = bagiAntrean(isi).perluDicek.length
  return (
    <Link
      to="/nota"
      className="group flex min-h-14 animate-masuk items-center justify-between gap-3 rounded-kartu border border-krem-garis bg-krem px-4 py-3 text-teks no-underline shadow-tipis transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-emas"
      style={jeda(260)}
    >
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <span className="text-[15px] font-extrabold text-emas-gelap">Belum terkirim: {teksJumlah(isi)}</span>
        {dicek > 0 && <Badge varian="merah">{dicek} perlu dicek</Badge>}
      </span>
      <PanahBulat latar="gelap" />
    </Link>
  )
}

/** Kartu ringkas yang seluruhnya bisa diketuk (Hutang & piutang, Saldo customer). */
function KartuTautan({ to, aksen, urutan, children }: { to: string; aksen: boolean; urutan: number; children: ReactNode }) {
  return (
    <Link
      to={to}
      onPointerMove={gerakSorot}
      className={`group sorot-kursor flex animate-masuk flex-col gap-3 rounded-kartu border p-4 text-teks no-underline shadow-tipis transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-emas ${
        aksen ? 'border-krem-garis bg-krem' : 'border-garis bg-putih'
      }`}
      style={jeda(280 + urutan * 60)}
    >
      {children}
    </Link>
  )
}

/** Baris judul kartu tautan: ikon, judul, panah bulat */
function KepalaKartu({ ikon, judul, aksen }: { ikon: NamaIkon; judul: string; aksen: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span
        aria-hidden="true"
        className={`flex size-9 shrink-0 items-center justify-center rounded-full ${aksen ? 'border border-krem-garis bg-putih text-emas-tua' : 'bg-krem text-emas-tua'}`}
      >
        <Ikon nama={ikon} ukuran={18} tebal={2} />
      </span>
      <span className={`min-w-0 flex-1 text-[15px] font-extrabold ${aksen ? 'text-emas-gelap' : ''}`}>{judul}</span>
      <PanahBulat latar={aksen ? 'gelap' : 'abu'} />
    </span>
  )
}

/** Saldo customer (0013): selalu tampil supaya halaman saldo mudah ditemukan. */
function KartuSaldo() {
  const saldo = useSaldoCustomer()
  if (!saldo.data) return null
  const kolom = (['pembeli', 'penjual'] as const).map((p) => ({ label: NAMA_SALDO[p], r: kelompokkanSaldo(saldo.data, p) }))
  const kosong = kolom.every((k) => k.r.customer.length === 0)
  return (
    <KartuTautan to="/saldo" aksen={false} urutan={1}>
      <KepalaKartu ikon="dompet" judul="Saldo customer" aksen={false} />
      {kosong ? (
        <span className="text-[13px] text-teks-2">Titipan pembeli atau uang yang Anda berikan lebih dulu ke penjual. Bisa memotong nota.</span>
      ) : (
        <span className="grid grid-cols-2 gap-3">
          {kolom.map((k) => (
            <span key={k.label} className="flex min-w-0 flex-col">
              <span className="text-[12px] text-teks-2">{k.label}</span>
              <span className="truncate text-[18px] font-extrabold tabular-nums">
                <AngkaNaik nilai={k.r.total} format={rupiah} />
              </span>
              <span className="text-[12px] text-teks-2">{k.r.customer.length} customer</span>
            </span>
          ))}
        </span>
      )}
    </KartuTautan>
  )
}

/**
 * Hutang & piutang = sisa nota yang belum lunas (0012/0015) + hutang/piutang uang tanpa nota (0015).
 * Selalu tampil supaya mudah ditemukan; yang belum lunas lebih dari HARI_LAMA hari dihitung dengan
 * tanda merah. Ketuk → /sisa.
 */
function KartuHutangPiutang() {
  const sisa = useSisaBelumLunas()
  const manual = useSisaHutangPiutang()
  if (!sisa.data) return null
  const kolom = (['pembeli', 'penjual'] as const).map((p) => ({
    label: `${JUDUL_PIHAK[p]} · ${p === 'pembeli' ? 'uang masuk' : 'uang keluar'}`,
    r: kelompokkanSisa(sisa.data, p, new Date(), manual.data ?? []),
  }))
  const kosong = kolom.every((k) => k.r.total === 0)
  const lama = kolom.reduce((s, k) => s + k.r.lama, 0)
  return (
    <KartuTautan to="/sisa" aksen={!kosong} urutan={0}>
      <KepalaKartu ikon="tukar" judul="Hutang & piutang" aksen={!kosong} />
      {kosong ? (
        <span className="text-[13px] text-teks-2">Tidak ada. Nota yang belum lunas dan hutang/piutang tanpa nota akan muncul di sini.</span>
      ) : (
        <>
          <span className="grid grid-cols-2 gap-3">
            {kolom.map((k) => (
              <span key={k.label} className="flex min-w-0 flex-col">
                <span className="text-[12px] text-teks-2">{k.label}</span>
                <span className="truncate text-[18px] font-extrabold tabular-nums">
                  <AngkaNaik nilai={k.r.total} format={rupiah} />
                </span>
                <span className="text-[12px] text-teks-2">{teksJumlahSisa(k.r)}</span>
              </span>
            ))}
          </span>
          {lama > 0 && (
            <span className="flex">
              <Badge varian="merah">
                {lama} belum lunas lewat {HARI_LAMA} hari
              </Badge>
            </span>
          )}
        </>
      )}
    </KartuTautan>
  )
}
