import { sudahLama, teksUmur, umurHari } from '../lib/sisa'
import { Badge } from './Badge'

/**
 * Pengingat hutang & piutang: tanda nota yang belum lunas beserta umurnya sejak tanggal nota.
 * Emas, lalu merah bila sudah lebih dari HARI_LAMA hari.
 * - biasa:   "Belum lunas · 3 hari" (Beranda, Daftar nota, detail nota)
 * - ringkas: "3 hari lalu" (halaman Hutang & piutang, yang semuanya belum lunas)
 */
export function TandaBelumLunas({ tanggal, ringkas = false }: { tanggal: string; ringkas?: boolean }) {
  const hari = umurHari(tanggal)
  const teks = ringkas ? (hari <= 0 ? 'Hari ini' : `${hari} hari lalu`) : `Belum lunas · ${teksUmur(hari)}`
  return <Badge varian={sudahLama(hari) ? 'merah' : 'emas'}>{teks}</Badge>
}
