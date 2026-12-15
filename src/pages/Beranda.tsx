import { useState } from 'react'
import { Link } from 'react-router'
import { Badge } from '../components/Badge'
import { DataTerisi } from '../components/DataTerisi'
import { BarMeter, MiniBatang } from '../components/Grafik'
import { Ikon } from '../components/Ikon'
import { LogoUsaha } from '../components/Logo'
import { StatCard } from '../components/StatCard'
import { TitikLogam } from '../components/TitikLogam'
import { useBarang } from '../hooks/queries/barang'
import { useNota7Hari, useNotaTerakhir } from '../hooks/queries/nota'
import { usePengaturan } from '../hooks/queries/pengaturan'
import { useSisaHutangPiutang } from '../hooks/queries/hutangPiutang'
import { useSisaBelumLunas } from '../hooks/queries/sisa'
import { useSaldoCustomer } from '../hooks/queries/saldo'
import { kelompokkanSaldo, NAMA_SALDO } from '../lib/saldo'
import { usePeran } from '../hooks/usePeran'
import { useAntrean } from '../hooks/useAntrean'
import { bagiAntrean, teksJumlah } from '../lib/statusAntrean'
import { angka, angkaBertanda, kg, rupiah } from '../lib/format'
import type { JenisNota } from '../lib/hitung'
import { NAMA_JENIS, namaCustomer, namaLogam } from '../lib/notaRingkas'
import { belumLunas, HARI_LAMA, JUDUL_PIHAK, kelompokkanSisa, teksJumlahSisa } from '../lib/sisa'
import { TandaBelumLunas } from '../components/TandaBelumLunas'
import { tanggalPanjang, tanggalPendek } from '../lib/tanggal'

/**
 * / — Beranda (SPEC 7, papan Main): beli & jual hari ini, tombol Nota Beli / Nota Jual /
 * Transaksi Langsung, stok gudang, dan 5 nota terakhir (untung langsung khusus owner).
 */
/** Stok gudang: sekian logam teratas dulu, sisanya lewat "Tampilkan semua" */
const BATAS_STOK = 6

export default function Beranda() {
  const owner = usePeran() === 'owner'
  const tujuhHari = useNota7Hari()
  const barang = useBarang()
  const terakhir = useNotaTerakhir()
  const namaUsaha = usePengaturan().data?.nama_usaha?.trim()
  const [semuaStok, setSemuaStok] = useState(false)

  const nilai = (rp: number | undefined) => (rp == null ? '…' : rupiah(rp))
  const berat = (b: number | undefined) => (b == null ? '' : kg(b))
  const hari = tujuhHari.data
  const h = hari?.at(-1) // hari ini
  const kartuHariIni = [
    { label: 'Beli hari ini', rp: h?.beli, kg: h?.kgBeli, seri: hari?.map((x) => x.beli), nama: 'Beli' },
    { label: 'Jual hari ini', rp: h?.jual, kg: h?.kgJual, seri: hari?.map((x) => x.jual), nama: 'Jual' },
  ]
  const mini = (k: (typeof kartuHariIni)[number], gelap: boolean) =>
    k.seri && hari ? (
      <div className="mt-2 flex flex-col gap-1">
        <MiniBatang nilai={k.seri} tanggal={hari.map((x) => x.tanggal)} label={k.nama} gelap={gelap} />
        <span className={`text-[11px] ${gelap ? 'text-krem-garis/80' : 'text-teks-2'}`}>7 hari terakhir</span>
      </div>
    ) : null

  return (
    <>
      {/* HP: header hitam dengan logo, tanggal, dan beli/jual hari ini (papan Main) */}
      <header className="area-gelap border-b-[3px] border-emas-garis bg-hitam px-5 pt-[26px] pb-[52px] tablet:hidden">
        <div className="flex items-center gap-3">
          <LogoUsaha ukuran={52} hiasan />
          <div className="flex min-w-0 flex-1 flex-col">
            <h1 className="m-0 truncate text-[16px] font-extrabold text-putih">{namaUsaha || 'Reyoxa Logam'}</h1>
            <span className="text-[12px] text-krem-garis">{tanggalPendek()}</span>
          </div>
          <Link to="/pengaturan" aria-label="Pengaturan" className="flex size-11 shrink-0 items-center justify-center rounded-tombol text-krem-garis">
            <Ikon nama="pengaturan" />
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          {kartuHariIni.map((k) => (
            <div key={k.label} className="flex min-w-0 flex-col gap-0.5 rounded-tombol bg-hitam-2/70 px-3 py-2.5">
              <span className="text-[12px] text-krem-garis">{k.label}</span>
              <span className="truncate text-[18px] font-extrabold text-putih">{nilai(k.rp)}</span>
              <span className="text-[12px] text-krem-garis tabular-nums">{berat(k.kg)}</span>
              {mini(k, true)}
            </div>
          ))}
        </div>
      </header>

      {/* Tablet/desktop */}
      <header className="hidden flex-col gap-0.5 px-5 pt-[18px] tablet:flex desktop:px-9 desktop:pt-7">
        <span className="text-[13px] text-teks-2">{tanggalPanjang()}</span>
        <h1 className="m-0 text-[24px] leading-tight font-extrabold text-hitam desktop:text-[28px]">Beranda</h1>
      </header>

      <div className="-mt-8 flex flex-col gap-3.5 px-4 pb-5 tablet:mt-0 tablet:px-5 tablet:pt-4 desktop:gap-[18px] desktop:px-9 desktop:pt-5">
        <div className="hidden grid-cols-2 gap-3 tablet:grid">
          {kartuHariIni.map((k) => (
            <StatCard key={k.label} label={k.label} nilai={nilai(k.rp)} keterangan={berat(k.kg)} tambahan={mini(k, false)} />
          ))}
        </div>

        <div role="group" aria-label="Tulis nota" className="grid grid-cols-2 gap-2.5 desktop:grid-cols-3">
          <Link
            to="/nota/baru?jenis=beli"
            className="flex h-16 items-center justify-center gap-2 rounded-kartu bg-emas-gradasi text-[16px] font-extrabold text-hitam no-underline shadow-tipis"
          >
            <Ikon nama="tambah" tebal={2.2} />
            Nota Beli
          </Link>
          <Link
            to="/nota/baru?jenis=jual"
            className="flex h-16 items-center justify-center gap-2 rounded-kartu border-2 border-hitam bg-putih text-[16px] font-extrabold text-hitam no-underline"
          >
            <Ikon nama="tambah" tebal={2.2} />
            Nota Jual
          </Link>
          <Link
            to="/nota/baru?jenis=langsung"
            className="col-span-2 flex min-h-14 flex-wrap items-center justify-center gap-x-2 rounded-kartu border border-krem-garis bg-krem px-3 py-2 text-[15px] font-extrabold text-emas-gelap no-underline desktop:col-span-1 desktop:h-16"
          >
            <Ikon nama="tukar" tebal={2} />
            Transaksi Langsung
            <span className="text-[12px] font-semibold">(beli &amp; jual sekaligus)</span>
          </Link>
        </div>

        <KartuBelumTerkirim />
        <KartuHutangPiutang />
        <KartuSaldo />

        <div className="grid grid-cols-1 items-start gap-3.5 tablet:grid-cols-2 tablet:gap-4 desktop:gap-6">
          {/* Stok gudang */}
          <section aria-labelledby="judul-stok" className="flex flex-col gap-1 rounded-kartu border border-garis bg-putih p-4 shadow-tipis">
            <div className="flex items-center justify-between gap-2">
              <h2 id="judul-stok" className="m-0 text-[16px] font-extrabold">
                Stok gudang
              </h2>
              <Link to="/audit" className="inline-flex min-h-11 items-center text-[13px] font-bold text-emas-tua underline underline-offset-4">
                Audit stok
              </Link>
            </div>
            <DataTerisi query={barang}>
              {(semua) => {
                // Terbanyak di atas; bar tipis = stok dibanding logam terbanyak (warna logam)
                const urut = semua.filter((b) => b.aktif || b.stok_kg !== 0).sort((a, b) => b.stok_kg - a.stok_kg)
                const maksKg = Math.max(0, ...urut.map((b) => b.stok_kg))
                const totalKg = urut.reduce((s, b) => s + Math.round(b.stok_kg * 10), 0) / 10
                const tampil = semuaStok ? urut : urut.slice(0, BATAS_STOK)
                return urut.length === 0 ? (
                  <p className="m-0 border-t border-garis py-3 text-[14px] text-teks-2">Belum ada jenis logam.</p>
                ) : (
                  <>
                    <p className="m-0 mb-1 text-[12px] text-teks-2 tabular-nums">
                      Total {kg(totalKg)} di gudang · terbanyak di atas
                    </p>
                    <ul className="m-0 flex list-none flex-col p-0">
                      {tampil.map((b) => (
                        <li key={b.id} className="flex flex-col gap-1.5 border-t border-garis py-2.5">
                          <span className="flex items-center justify-between gap-3">
                            <span className="flex min-w-0 items-center gap-2.5">
                              <TitikLogam warna={b.warna} />
                              <span className="truncate font-semibold">{b.nama}</span>
                            </span>
                            <span className="shrink-0 font-extrabold tabular-nums">{kg(b.stok_kg)}</span>
                          </span>
                          <span className="pl-[22px]">
                            <BarMeter nilai={b.stok_kg} maks={maksKg} warna={b.warna} />
                          </span>
                        </li>
                      ))}
                    </ul>
                    {urut.length > BATAS_STOK && (
                      <button
                        type="button"
                        aria-expanded={semuaStok}
                        onClick={() => setSemuaStok((s) => !s)}
                        className="flex min-h-11 cursor-pointer items-center gap-1 self-start border-0 bg-transparent px-0 font-sans text-[13px] font-bold text-emas-tua underline underline-offset-4"
                      >
                        {semuaStok ? 'Tampilkan lebih sedikit' : `Tampilkan semua ${urut.length} logam`}
                        <Ikon nama={semuaStok ? 'naik' : 'turun'} ukuran={16} tebal={2} />
                      </button>
                    )}
                  </>
                )
              }}
            </DataTerisi>
            <p className="m-0 mt-1.5 text-[12px] text-teks-2">Stok bertambah otomatis dari nota beli dan berkurang dari nota jual.</p>
          </section>

          {/* Nota terakhir */}
          <section aria-labelledby="judul-terakhir" className="flex flex-col gap-1 rounded-kartu border border-garis bg-putih p-4 shadow-tipis">
            <h2 id="judul-terakhir" className="m-0 mb-1.5 text-[16px] font-extrabold">
              Nota terakhir
            </h2>
            <DataTerisi query={terakhir}>
              {(daftar) =>
                daftar.length === 0 ? (
                  <p className="m-0 border-t border-garis py-3 text-[14px] text-teks-2">Belum ada nota. Ketuk Nota Beli untuk mulai.</p>
                ) : (
                  <ul className="m-0 flex list-none flex-col p-0">
                    {daftar.map((n) => {
                      const batal = n.status === 'batal'
                      const untung = owner && n.jenis === 'langsung' && !batal
                      return (
                        <li key={n.id} className="border-t border-garis">
                          <Link
                            to={`/nota/${n.id}`}
                            className="flex min-h-11 items-center justify-between gap-2.5 py-2.5 text-teks no-underline hover:bg-latar"
                          >
                            <span className="flex min-w-0 flex-col">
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
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                )
              }
            </DataTerisi>
            <Link
              to="/nota"
              className="mt-1 inline-flex min-h-11 items-center gap-1 self-start text-[13px] font-bold text-emas-tua underline underline-offset-4"
            >
              Lihat semua nota
              <Ikon nama="lanjut" ukuran={16} tebal={2} />
            </Link>
          </section>
        </div>
      </div>
    </>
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
      className="flex min-h-14 items-center justify-between gap-3 rounded-kartu border border-krem-garis bg-krem px-4 py-3 text-teks no-underline shadow-tipis hover:border-emas"
    >
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <span className="text-[15px] font-extrabold text-emas-gelap">Belum terkirim: {teksJumlah(isi)}</span>
        {dicek > 0 && <Badge varian="merah">{dicek} perlu dicek</Badge>}
      </span>
      <span className="flex shrink-0 items-center gap-1 text-[13px] font-bold text-emas-gelap underline underline-offset-4">
        Lihat
        <Ikon nama="lanjut" ukuran={16} tebal={2} />
      </span>
    </Link>
  )
}

/** Saldo customer (0013): selalu tampil supaya halaman saldo mudah ditemukan. */
function KartuSaldo() {
  const saldo = useSaldoCustomer()
  if (!saldo.data) return null
  const kolom = (['pembeli', 'penjual'] as const).map((p) => ({ label: NAMA_SALDO[p], r: kelompokkanSaldo(saldo.data, p) }))
  const kosong = kolom.every((k) => k.r.customer.length === 0)
  return (
    <Link
      to="/saldo"
      className="flex flex-col gap-2 rounded-kartu border border-garis bg-putih px-4 py-3 text-teks no-underline shadow-tipis hover:border-emas"
    >
      <span className="flex items-center justify-between gap-2">
        <span className="text-[15px] font-extrabold">Saldo customer</span>
        <span className="flex items-center gap-1 text-[13px] font-bold text-emas-tua underline underline-offset-4">
          {kosong ? 'Catat saldo' : 'Rincian'}
          <Ikon nama="lanjut" ukuran={16} tebal={2} />
        </span>
      </span>
      {kosong ? (
        <span className="text-[13px] text-teks-2">Titipan pembeli atau uang yang Anda berikan lebih dulu ke penjual. Bisa memotong nota.</span>
      ) : (
        <span className="grid grid-cols-2 gap-3">
          {kolom.map((k) => (
            <span key={k.label} className="flex min-w-0 flex-col">
              <span className="text-[12px] text-teks-2">{k.label}</span>
              <span className="truncate text-[17px] font-extrabold tabular-nums">{rupiah(k.r.total)}</span>
              <span className="text-[12px] text-teks-2">{k.r.customer.length} customer</span>
            </span>
          ))}
        </span>
      )}
    </Link>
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
    <Link
      to="/sisa"
      className={`flex flex-col gap-2 rounded-kartu border px-4 py-3 text-teks no-underline shadow-tipis hover:border-emas ${
        kosong ? 'border-garis bg-putih' : 'border-krem-garis bg-krem'
      }`}
    >
      <span className="flex items-center justify-between gap-2">
        <span className={`text-[15px] font-extrabold ${kosong ? '' : 'text-emas-gelap'}`}>Hutang &amp; piutang</span>
        <span
          className={`flex items-center gap-1 text-[13px] font-bold underline underline-offset-4 ${kosong ? 'text-emas-tua' : 'text-emas-gelap'}`}
        >
          Rincian
          <Ikon nama="lanjut" ukuran={16} tebal={2} />
        </span>
      </span>
      {kosong ? (
        <span className="text-[13px] text-teks-2">Tidak ada. Nota yang belum lunas dan hutang/piutang tanpa nota akan muncul di sini.</span>
      ) : (
        <>
          <span className="grid grid-cols-2 gap-3">
            {kolom.map((k) => (
              <span key={k.label} className="flex min-w-0 flex-col">
                <span className="text-[12px] text-teks-2">{k.label}</span>
                <span className="truncate text-[17px] font-extrabold tabular-nums">{rupiah(k.r.total)}</span>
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
    </Link>
  )
}
