import { angkaKg, angkaKgBertanda } from '../lib/format'
import type { UbahStok } from '../lib/ubahNota'

/**
 * Daftar perubahan stok di dialog konfirmasi (nota jual, ubah nota, batal, audit):
 * "● Tembaga   30,0 → 17,5 kg   −12,5". Berkurang = merah, bertambah = hijau.
 */
export function PerubahanStok({ data, label = 'Perubahan stok' }: { data: UbahStok[]; label?: string }) {
  if (data.length === 0) return null
  return (
    <ul aria-label={label} className="m-0 flex list-none flex-col rounded-tombol border border-garis bg-latar p-0 text-[14px] text-teks tabular-nums">
      {data.map((u) => (
        <li key={u.barangId} className="flex items-center gap-2 border-b border-garis px-3 py-2 last:border-b-0">
          <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full border border-garis-2" style={{ background: u.warna ?? undefined }} />
          <span className="min-w-0 flex-1 truncate font-semibold">{u.nama}</span>
          <span className="shrink-0 text-teks-2">
            {angkaKg(u.sebelum)} → {angkaKg(u.sesudah)} kg
          </span>
          <strong className={`w-[4.5rem] shrink-0 text-right ${u.selisih < 0 ? 'text-merah' : 'text-hijau'}`}>
            {angkaKgBertanda(u.selisih)}
          </strong>
        </li>
      ))}
    </ul>
  )
}

/** Kalimat peringatan bila ada stok yang berkurang: "Stok Tembaga dan Kuningan berkurang." */
export function teksStokBerkurang(data: UbahStok[]): string | null {
  const nama = data.filter((u) => u.selisih < 0).map((u) => u.nama)
  if (nama.length === 0) return null
  const daftar = nama.length === 1 ? nama[0] : `${nama.slice(0, -1).join(', ')} dan ${nama[nama.length - 1]}`
  return `Stok ${daftar} berkurang.`
}
