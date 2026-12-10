import { useState } from 'react'
import { Link } from 'react-router'
import { useAntrean, useSinyal } from '../hooks/useAntrean'
import type { ItemAntrean } from '../lib/antrean'
import { namaCustomerDraft } from '../lib/draftNota'
import { angkaKg, rupiah } from '../lib/format'
import { hapusDraft } from '../lib/kirimAntrean'
import { bagiAntrean } from '../lib/statusAntrean'
import { tanggalJamPendek } from '../lib/tanggal'
import { Badge } from './Badge'
import { ConfirmDialog } from './ConfirmDialog'
import { Pesan } from './Pesan'
import { Tombol, kelasTombol } from './Tombol'

const JUDUL: Record<string, string> = { beli: 'Nota Beli', jual: 'Nota Jual', langsung: 'Transaksi Langsung' }

function judulItem(item: ItemAntrean): string {
  if (item.jenis === 'audit') return 'Audit stok'
  if (item.jenis === 'foto') return 'Foto stok'
  return JUDUL[String(item.payload.jenis)] ?? 'Nota'
}

/**
 * Bagian "Belum terkirim" dan "Perlu dicek" di atas Daftar nota (RENCANA-TABLET 3.4):
 * nota/audit di antrean perangkat yang belum sampai ke server. Belum punya nomor, jadi tidak
 * bisa dibuka, dicetak, atau dikirim lewat WA sampai terkirim.
 */
export function AntreanNota() {
  const isi = useAntrean()
  const sinyal = useSinyal()
  const [hapus, setHapus] = useState<ItemAntrean | null>(null)
  const [sibuk, setSibuk] = useState(false)
  const [kabar, setKabar] = useState<string | null>(null)

  const { menunggu, perluDicek } = bagiAntrean(isi ?? [])

  async function lakukanHapus() {
    if (!hapus) return
    setSibuk(true)
    try {
      const r = await hapusDraft(hapus.client_id)
      setKabar(r === 'sudah_terkirim' ? `${judulItem(hapus)} ini sudah terkirim, jadi tidak dihapus.` : null)
    } catch {
      setKabar('Draft gagal dihapus. Coba lagi.')
    } finally {
      setSibuk(false)
      setHapus(null)
    }
  }

  const dicekHapus = hapus?.status === 'perlu_dicek'
  return (
    <>
      {kabar && <Pesan varian="info">{kabar}</Pesan>}
      {menunggu.length > 0 && (
        <Bagian
          id="belum-terkirim"
          judul="Belum terkirim"
          keterangan={
            sinyal === 'offline'
              ? 'Tersimpan di perangkat ini. Dikirim otomatis saat sinyal kembali.'
              : 'Tersimpan di perangkat ini dan sedang dikirim otomatis.'
          }
          items={menunggu}
          onHapus={setHapus}
        />
      )}
      {perluDicek.length > 0 && (
        <Bagian
          id="perlu-dicek"
          judul="Perlu dicek"
          keterangan="Ditolak server dan tidak dikirim ulang otomatis. Ubah lalu kirim ulang, atau hapus draft."
          items={perluDicek}
          onHapus={setHapus}
        />
      )}
      <ConfirmDialog
        buka={hapus !== null}
        judul="Hapus draft ini?"
        isi={
          dicekHapus
            ? `${hapus ? judulItem(hapus) : ''} ini ditolak server dan belum tersimpan. Draft akan dihapus dari perangkat ini.`
            : `${hapus ? judulItem(hapus) : ''} ini belum sampai ke server. Bila dihapus, tidak akan dikirim.`
        }
        teksYa="Hapus draft"
        bahaya
        sibuk={sibuk}
        onYa={lakukanHapus}
        onBatal={() => setHapus(null)}
      />
    </>
  )
}

function Bagian({
  id,
  judul,
  keterangan,
  items,
  onHapus,
}: {
  id: string
  judul: string
  keterangan: string
  items: ItemAntrean[]
  onHapus: (item: ItemAntrean) => void
}) {
  const dicek = id === 'perlu-dicek'
  return (
    <section id={id} aria-labelledby={`${id}-judul`} className="flex flex-col gap-2">
      <div className="flex flex-col px-1">
        <h2 id={`${id}-judul`} className={`m-0 text-[16px] font-extrabold ${dicek ? 'text-merah' : 'text-teks'}`}>
          {judul} ({items.length})
        </h2>
        <p className="m-0 text-[13px] text-teks-2">{keterangan}</p>
      </div>
      <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0 desktop:grid-cols-2">
        {items.map((item) => (
          <KartuDraft key={item.client_id} item={item} onHapus={() => onHapus(item)} />
        ))}
      </ul>
    </section>
  )
}

function KartuDraft({ item, onHapus }: { item: ItemAntrean; onHapus: () => void }) {
  const dicek = item.status === 'perlu_dicek'
  const t = item.tampil
  const customer = namaCustomerDraft(t)
  const bolehUbah = dicek && item.jenis === 'nota'
  return (
    <li className={`flex flex-col gap-1.5 rounded-kartu border bg-putih p-3.5 shadow-tipis ${dicek ? 'border-merah/25' : 'border-krem-garis'}`}>
      <span className="flex items-start justify-between gap-2">
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <strong className="text-[16px] font-extrabold">{judulItem(item)}</strong>
          {dicek ? (
            <Badge varian="merah">Perlu dicek</Badge>
          ) : (
            <Badge varian="emas">{item.status === 'mengirim' ? 'Mengirim…' : 'Belum terkirim'}</Badge>
          )}
        </span>
        {t && t.total > 0 && <strong className="shrink-0 text-[16px] font-extrabold tabular-nums">{rupiah(t.total)}</strong>}
      </span>
      {customer && <span className="truncate text-[14px] font-semibold">{customer}</span>}
      <span className="flex flex-wrap justify-between gap-x-3 text-[12px] text-teks-2 tabular-nums">
        <span className="min-w-0 truncate">
          {!t ? 'Belum ada nomor nota' : item.jenis === 'foto' ? t.logam : `${t.logam} · ${angkaKg(t.berat)} kg`}
        </span>
        <span>Dibuat {tanggalJamPendek(item.dibuat)}</span>
      </span>
      {item.pesan_error && (
        <p className={`m-0 text-[13px] font-semibold ${dicek ? 'text-merah' : 'text-teks-2'}`}>
          {dicek ? 'Ditolak: ' : 'Terakhir: '}
          {item.pesan_error}
        </p>
      )}
      {/* HP: bertumpuk supaya teks tombol tidak terlipat; tablet ke atas: berdampingan */}
      <div className="mt-1 flex flex-col gap-2 tablet:flex-row">
        {bolehUbah && (
          <Link
            to={`/nota/baru?jenis=${String(item.payload.jenis)}&ulang=${item.client_id}`}
            className={kelasTombol('kedua', 'tablet:min-w-0 tablet:flex-1', false)}
          >
            Ubah &amp; kirim ulang
          </Link>
        )}
        <Tombol varian="garisMerah" penuh={false} className={bolehUbah ? 'tablet:min-w-0 tablet:flex-1' : 'self-start'} onClick={onHapus}>
          Hapus draft
        </Tombol>
      </div>
    </li>
  )
}
