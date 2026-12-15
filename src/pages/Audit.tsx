import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { AngkaInput } from '../components/AngkaInput'
import { Badge } from '../components/Badge'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { PerubahanStok, teksStokBerkurang } from '../components/PerubahanStok'
import type { UbahStok } from '../lib/ubahNota'
import { DataTerisi } from '../components/DataTerisi'
import { EmptyState } from '../components/EmptyState'
import { FotoStokHariIni } from '../components/FotoStokHariIni'
import { Ikon } from '../components/Ikon'
import { MonthPicker } from '../components/MonthPicker'
import { usePesan } from '../components/Pesan'
import { StatCard } from '../components/StatCard'
import { Tombol, kelasTombol } from '../components/Tombol'
import { buatClientId } from '../lib/antrean'
import { GalatStokBerubah, useSimpanAudit, useUntungLangsung } from '../hooks/queries/audit'
import { useBarang, type Barang } from '../hooks/queries/barang'
import { usePeran } from '../hooks/usePeran'
import { angka, angkaBertanda, angkaKg, angkaKgBertanda, rupiah, rupiahBertanda } from '../lib/format'
import { PESAN_TERTAHAN, pesanGalatData, pesanGalatMuat } from '../lib/galatData'
import { persepuluh, ringkasAudit } from '../lib/hitung'
import { bulanIni, namaBulan, namaBulanSaja, tanggalHariBulan, tanggalPanjang, tanggalPendek } from '../lib/tanggal'

const SUB = 'timbang ulang isi gudang'

/**
 * /audit — Audit & keuntungan (SPEC 7.2, papan Audit).
 * Timbang ulang stok → selisih kg & Rupiah → `simpan_audit` menyesuaikan stok sistem.
 * Owner juga melihat untung transaksi langsung per bulan. Semua bisa mengambil foto stok.
 */
export default function Audit() {
  const owner = usePeran() === 'owner'
  const barang = useBarang()
  const simpan = useSimpanAudit()
  const [fisik, setFisik] = useState<Record<number, number | null>>({})
  const [tanya, setTanya] = useState(false)
  const sedangSimpan = useRef(false)
  /** 0014: dibuat sekali per penekanan Simpan; kiriman ulang dari antrean memakai id yang sama */
  const clientId = useRef<string | null>(null)
  const pesan = usePesan()

  // Logam aktif, ditambah logam nonaktif yang masih punya stok (supaya bisa dinolkan).
  const daftar = (barang.data ?? []).filter((b) => b.aktif || b.stok_kg !== 0)
  const ringkas = ringkasAudit(
    daftar.map((b) => ({ stok: { kg: b.stok_kg, nilai: b.nilai_stok }, fisik: fisik[b.id] ?? null, hpp: b.hpp })),
  )
  const totalKg = `${angkaKgBertanda(ringkas.selisihKg)} kg`
  // Perubahan stok per logam untuk persetujuan (yang berkurang ditandai merah)
  const ubahStok: UbahStok[] = daftar.flatMap((b) => {
    const f = fisik[b.id]
    if (f == null) return []
    const selisih = Number(persepuluh(f) - persepuluh(b.stok_kg)) / 10
    return selisih === 0 ? [] : [{ barangId: b.id, nama: b.nama, warna: b.warna, sebelum: b.stok_kg, sesudah: f, selisih }]
  })
  const jumlahPas = ringkas.ditimbang - ubahStok.length
  const berkurang = teksStokBerkurang(ubahStok)
  const totalRp = rupiahBertanda(ringkas.nilaiSelisih)

  function ubahFisik(id: number, n: number | null) {
    pesan.atur(null)
    setFisik((f) => ({ ...f, [id]: n }))
  }

  function mintaSimpan() {
    if (ringkas.ditimbang === 0) {
      pesan.galat('Isi hasil timbang minimal satu logam.')
      return
    }
    pesan.atur(null)
    setTanya(true)
  }

  function lakukanSimpan() {
    // Ketukan ganda: hanya satu audit yang tersimpan
    if (sedangSimpan.current) return
    sedangSimpan.current = true
    clientId.current ??= buatClientId()
    const ditimbang = daftar.filter((b) => fisik[b.id] != null)
    simpan.mutate(
      {
        client_id: clientId.current,
        items: ditimbang.map((b) => ({ barang_id: b.id, fisik_kg: fisik[b.id] as number })),
        sistem: new Map(ditimbang.map((b) => [b.id, b.stok_kg])),
        tampil: {
          logam: ditimbang.map((b) => b.nama).join(', '),
          berat: ditimbang.reduce((s, b) => s + Math.round((fisik[b.id] as number) * 10), 0) / 10,
          total: 0,
        },
      },
      {
        onSuccess: (r) => {
          setFisik({})
          if (r.antre)
            pesan.atur({
              varian: 'info',
              teks: 'Sinyal putus. Audit disimpan di perangkat dan dikirim otomatis saat sinyal kembali.',
            })
          else pesan.sukses('Audit tersimpan. Stok sistem sudah disesuaikan ke hasil timbang.')
        },
        onError: (e) => pesan.galat(e instanceof GalatStokBerubah ? e.message : pesanGalatData(e)),
        onSettled: () => {
          clientId.current = null
          sedangSimpan.current = false
          setTanya(false)
        },
      },
    )
  }

  const tombolSimpan = (
    <Tombol onClick={mintaSimpan} disabled={simpan.isPending || !barang.isSuccess || daftar.length === 0}>
      {simpan.isPending ? 'Menyimpan…' : 'Simpan Audit'}
    </Tombol>
  )

  return (
    <>
      {/* HP: header hitam dengan dua kartu ringkasan (papan Audit) */}
      <header className="area-gelap border-b-[3px] border-emas-garis bg-hitam px-4 pt-[22px] pb-4 tablet:hidden">
        <div className="flex items-center gap-2">
          <Link to="/" aria-label="Kembali" className="flex size-11 shrink-0 items-center justify-center rounded-tombol text-putih">
            <Ikon nama="kembali" tebal={2} />
          </Link>
          <div className="flex min-w-0 flex-1 flex-col">
            <h1 className="m-0 text-[20px] leading-tight font-extrabold text-putih">Audit &amp; Keuntungan</h1>
            <span className="text-[12px] text-krem-garis">
              {tanggalPendek()} · {SUB}
            </span>
          </div>
        </div>
        <div className="mt-3.5 grid grid-cols-2 gap-2">
          <StatCard gelap label="Total selisih" nilai={totalKg} />
          <StatCard gelap label="Nilai selisih" nilai={totalRp} />
        </div>
      </header>

      {/* Tablet/desktop: judul di atas latar terang */}
      <header className="hidden flex-col gap-0.5 px-5 pt-[18px] tablet:flex desktop:px-9 desktop:pt-7">
        <span className="text-[13px] text-teks-2">
          {tanggalPanjang()} · {SUB}
        </span>
        <h1 className="m-0 text-[24px] leading-tight font-extrabold text-hitam desktop:text-[28px]">Audit &amp; Keuntungan</h1>
      </header>

      <div className="flex flex-col gap-3 px-4 pt-3.5 pb-28 tablet:grid tablet:grid-cols-[minmax(340px,1.1fr)_minmax(0,1fr)] tablet:items-start tablet:gap-4 tablet:px-5 tablet:pt-4 tablet:pb-6 desktop:gap-6 desktop:px-9 desktop:pt-5">
        {/* Kolom kiri: timbang ulang */}
        <div className="flex min-w-0 flex-col gap-3">
          <div className="hidden grid-cols-2 gap-3 tablet:grid">
            <StatCard
              label="Total selisih"
              nilai={totalKg}
              nada={ringkas.selisihKg < 0 ? 'merah' : ringkas.selisihKg > 0 ? 'hijau' : undefined}
            />
            <StatCard
              label="Nilai selisih"
              nilai={totalRp}
              nada={ringkas.nilaiSelisih < 0 ? 'merah' : ringkas.nilaiSelisih > 0 ? 'hijau' : undefined}
            />
          </div>

          <DataTerisi query={barang}>
            {() =>
              daftar.length === 0 ? (
                <EmptyState judul="Belum ada jenis logam" keterangan="Tambahkan jenis logam dulu di Pengaturan.">
                  {owner && (
                    <Link to="/pengaturan/logam" className={kelasTombol('kedua', 'mt-2 max-w-xs')}>
                      Buka Jenis logam
                    </Link>
                  )}
                </EmptyState>
              ) : (
                <TabelTimbang daftar={daftar} fisik={fisik} hasil={ringkas.hasil} onUbah={ubahFisik} />
              )
            }
          </DataTerisi>

          <div className="hidden flex-col gap-2 tablet:flex">
            {pesan.tampil}
            {tombolSimpan}
          </div>
        </div>

        {/* Kolom kanan: untung langsung (owner) & foto stok */}
        <div className="flex min-w-0 flex-col gap-3">
          {owner && <UntungLangsung />}
          <FotoStokHariIni barang={barang.data ?? []} />
        </div>
      </div>

      {/* HP: tombol simpan menempel di atas nav bawah */}
      <div
        className="fixed inset-x-0 z-20 flex flex-col gap-2 border-t border-garis bg-latar px-4 py-2.5 tablet:hidden"
        style={{ bottom: 'calc(var(--spacing-nav-bawah) + 1px + env(safe-area-inset-bottom))' }}
      >
        {pesan.tampil}
        {tombolSimpan}
      </div>

      <ConfirmDialog
        buka={tanya}
        judul={berkurang ? 'Yakin mengurangi stok?' : 'Simpan audit?'}
        teksYa={simpan.isPending ? 'Menyimpan…' : berkurang ? 'Ya, kurangi stok & simpan' : 'Ya, simpan'}
        teksBatal="Periksa lagi"
        bahaya={berkurang != null}
        sibuk={simpan.isPending}
        onBatal={() => setTanya(false)}
        onYa={lakukanSimpan}
        isi={
          <>
            <p className="m-0">
              Stok sistem {ringkas.ditimbang} logam disesuaikan ke hasil timbang. Kalau ada salah timbang, koreksi dengan audit
              berikutnya.
            </p>
            {berkurang && <p className="m-0 font-bold text-merah">{berkurang} Pastikan hasil timbang sudah benar.</p>}
            <PerubahanStok data={ubahStok} label="Perubahan stok audit" />
            {jumlahPas > 0 && (
              <p className="m-0 text-[13px]">
                {ubahStok.length === 0 ? 'Semua' : jumlahPas} logam pas dengan stok sistem (tidak berubah).
              </p>
            )}
            <p className="m-0 font-bold text-teks tabular-nums">
              Selisih {totalKg} · {totalRp}
            </p>
          </>
        }
      />
    </>
  )
}

function TabelTimbang({
  daftar,
  fisik,
  hasil,
  onUbah,
}: {
  daftar: Barang[]
  fisik: Record<number, number | null>
  hasil: ReturnType<typeof ringkasAudit>['hasil']
  onUbah: (id: number, n: number | null) => void
}) {
  return (
    <section aria-label="Hasil timbang" className="rounded-kartu border border-garis bg-putih px-3.5 pt-1.5 pb-2.5 shadow-tipis">
      <table className="w-full table-fixed border-collapse tabular-nums">
        <colgroup>
          <col className="w-[29%]" />
          <col className="w-[23%]" />
          <col className="w-[26%]" />
          <col className="w-[22%]" />
        </colgroup>
        <thead>
          <tr className="text-[12px] font-bold text-teks-2">
            <th scope="col" className="py-2 pr-1 text-left">
              Logam
            </th>
            <th scope="col" className="px-1 py-2 text-right">
              Sistem
            </th>
            <th scope="col" className="px-1 py-2 text-center">
              Timbang
            </th>
            <th scope="col" className="py-2 pl-1 text-right">
              Selisih
            </th>
          </tr>
        </thead>
        <tbody>
          {daftar.map((b, i) => {
            const h = hasil[i]
            return (
              <tr key={b.id} className="border-t border-garis">
                <th scope="row" className="py-2 pr-1 text-left text-[14px] font-bold break-words">
                  {b.nama}
                  {!b.aktif && <span className="block text-[11px] font-semibold text-teks-2">nonaktif</span>}
                </th>
                <td className="px-1 py-2 text-right text-[13px] text-teks-3">{angkaKg(b.stok_kg)}</td>
                <td className="px-1 py-2">
                  <AngkaInput
                    id={`timbang-${b.id}`}
                    label={`Hasil timbang ${b.nama} dalam kg`}
                    jenis="kg"
                    ringkas
                    satuan={false}
                    nilai={fisik[b.id] ?? null}
                    onUbah={(n) => onUbah(b.id, n)}
                  />
                </td>
                <td className="py-2 pl-1 text-right">
                  {h == null ? (
                    <span className="text-[13px] text-teks-2" aria-label="belum ditimbang">
                      —
                    </span>
                  ) : h.selisihKg === 0 ? (
                    <Badge varian="abu">Pas</Badge>
                  ) : (
                    <Badge varian={h.selisihKg < 0 ? 'merah' : 'hijau'}>{angkaKgBertanda(h.selisihKg)}</Badge>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="m-0 mt-1.5 border-t border-garis pt-2.5 text-[12px] leading-normal text-teks-2">
        Satuan kg. Setelah disimpan, stok sistem disesuaikan ke hasil timbang dan tercatat sebagai penyesuaian audit.
      </p>
    </section>
  )
}

/** Untung transaksi langsung per bulan (SPEC 7.2, khusus owner). */
function UntungLangsung() {
  const [bulan, setBulan] = useState(bulanIni)
  const q = useUntungLangsung(bulan, true)
  const labelTotal = bulan === bulanIni() ? 'Total untung bulan ini' : `Total untung ${namaBulanSaja(bulan)}`

  return (
    <section aria-labelledby="judul-langsung" className="flex flex-col gap-2 rounded-kartu border border-garis bg-putih p-3.5 shadow-tipis">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="judul-langsung" className="m-0 text-[15px] font-extrabold">
          Untung transaksi langsung
        </h2>
        <span className="text-[12px] text-teks-2">{namaBulanSaja(bulan)}</span>
      </div>
      <MonthPicker nilai={bulan} onUbah={setBulan} />

      {q.isPending ? (
        <p role="status" className="m-0 py-1 text-[14px] text-teks-2">
          {q.fetchStatus === 'paused' ? PESAN_TERTAHAN : 'Memuat…'}
        </p>
      ) : q.isError ? (
        <div className="flex flex-col gap-2">
          <p role="alert" className="m-0 text-[13px] font-semibold text-merah">
            {pesanGalatMuat(q.error)}
          </p>
          <Tombol varian="kedua" onClick={() => q.refetch()}>
            Coba lagi
          </Tombol>
        </div>
      ) : q.data.baris.length === 0 ? (
        <p className="m-0 py-1 text-[14px] text-teks-2">Belum ada transaksi langsung di {namaBulan(bulan)}.</p>
      ) : (
        <>
          <ul className="m-0 flex list-none flex-col p-0">
            {q.data.baris.map((b) => (
              <li key={b.kunci} className="border-t border-garis">
                <Link
                  to={`/nota/${b.notaId}`}
                  className="flex min-h-11 items-center justify-between gap-2 py-2.5 text-teks no-underline hover:bg-latar"
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="text-[14px] font-bold tabular-nums">
                      {tanggalHariBulan(b.tanggal)} · {b.logam} {angkaKg(b.kg)} kg
                    </span>
                    <span className="text-[12px] text-teks-2 tabular-nums">
                      beli {angka(b.hargaBeli)} → jual {angka(b.hargaJual)} · {b.nomor}
                    </span>
                  </span>
                  <span className={`shrink-0 font-extrabold tabular-nums ${b.untung < 0 ? 'text-merah' : 'text-hijau'}`}>
                    {angkaBertanda(b.untung)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div
            className={`flex items-center justify-between gap-2 rounded-[10px] px-3 py-2.5 ${q.data.total < 0 ? 'bg-merah-bg text-merah' : 'bg-hijau-bg text-hijau'}`}
          >
            <span className="text-[14px] font-bold">{labelTotal}</span>
            <span className="font-extrabold tabular-nums">{rupiah(q.data.total)}</span>
          </div>
        </>
      )}
    </section>
  )
}
