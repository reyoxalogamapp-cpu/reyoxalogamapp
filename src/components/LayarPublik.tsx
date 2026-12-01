import { useEffect, type ReactNode } from 'react'
import { Logo } from './Logo'

const WARNA_LATAR = '#F5F4F1' // token `latar`

/**
 * Layar tanpa menu (masuk, atur password, belum terdaftar, memuat): logo besar di tengah (SPEC 6).
 * Latar terang, bukan hitam: halaman login Google berwarna putih, jadi perpindahan
 * hitam → putih terasa menyilaukan (permintaan owner).
 */
export function LayarPublik({ children }: { children: ReactNode }) {
  // Warna bilah status browser HP ikut terang selama layar ini tampil.
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (!meta) return
    const semula = meta.content
    meta.content = WARNA_LATAR
    return () => {
      meta.content = semula
    }
  }, [])

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-latar px-4 py-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <Logo ukuran={104} hiasan />
        <h1 className="m-0 text-[22px] font-extrabold text-hitam">Reyoxa Logam</h1>
        <p className="m-0 text-[13px] font-semibold text-emas-tua">Jual beli rongsok logam</p>
      </div>
      <div className="w-full max-w-sm rounded-kartu border border-garis bg-putih p-5 text-center shadow-tipis">{children}</div>
    </main>
  )
}
