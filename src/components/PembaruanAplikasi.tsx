import { useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Tombol } from './Tombol'

const SATU_JAM = 60 * 60 * 1000

/**
 * Mendaftarkan service worker PWA dan memberi tahu bila ada versi baru aplikasi.
 * Halaman tidak dimuat ulang sendiri (nota yang sedang diketik bisa hilang):
 * pengguna memilih "Muat ulang" atau "Nanti".
 */
export function PembaruanAplikasi() {
  const [sibuk, setSibuk] = useState(false)
  const {
    needRefresh: [adaVersiBaru, setAdaVersiBaru],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // Aplikasi yang dibiarkan terbuka lama tetap memeriksa versi baru tiap jam.
      if (reg) setInterval(() => navigator.onLine && void reg.update(), SATU_JAM)
    },
  })

  if (!adaVersiBaru) return null
  return (
    <div
      role="status"
      className="fixed inset-x-3 top-[max(12px,env(safe-area-inset-top))] z-50 mx-auto flex max-w-md items-center gap-2 rounded-kartu border border-krem-garis bg-krem py-2 pr-2 pl-4 shadow-tipis"
    >
      <span className="min-w-0 flex-1 text-[14px] font-bold text-emas-gelap">Versi baru aplikasi tersedia.</span>
      <Tombol varian="teks" onClick={() => setAdaVersiBaru(false)}>
        Nanti
      </Tombol>
      <Tombol
        penuh={false}
        disabled={sibuk}
        onClick={() => {
          setSibuk(true)
          void updateServiceWorker(true)
        }}
      >
        Muat ulang
      </Tombol>
    </div>
  )
}
