import { useState } from 'react'
import { EmptyState } from '../components/EmptyState'
import { IsiHalaman } from '../components/IsiHalaman'
import { MonthPicker } from '../components/MonthPicker'
import { PageHeader } from '../components/PageHeader'
import { RiwayatFoto } from '../components/RiwayatFoto'
import { bulanIni } from '../lib/tanggal'

/**
 * /laporan — Laporan owner (SPEC 7.4).
 * Fase 7: pemilih bulan + riwayat foto stok. Kartu angka, tabel stok, dan PDF dibuat di Fase 9.
 */
export default function Laporan() {
  const [bulan, setBulan] = useState(bulanIni)
  return (
    <>
      <PageHeader judul="Laporan Owner" kembali="/" />
      <IsiHalaman>
        <MonthPicker nilai={bulan} onUbah={setBulan} className="tablet:max-w-sm" />
        <div className="flex flex-col gap-3 desktop:grid desktop:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] desktop:items-start desktop:gap-[18px]">
          <EmptyState
            judul="Angka laporan belum dibuat"
            keterangan="Dibuat pada Fase 9: untung penjualan, pembelian, penjualan, nilai stok, selisih audit, dan laba bulan ini."
          />
          <RiwayatFoto bulan={bulan} />
        </div>
      </IsiHalaman>
    </>
  )
}
