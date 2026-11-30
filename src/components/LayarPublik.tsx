import type { ReactNode } from 'react'
import { Logo } from './Logo'

/** Layar tanpa menu (masuk, atur password, belum terdaftar): logo besar di tengah (SPEC 6). */
export function LayarPublik({ children }: { children: ReactNode }) {
  return (
    <main className="area-gelap flex min-h-dvh flex-col items-center justify-center gap-6 border-t-[3px] border-emas-garis bg-hitam px-4 py-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <Logo ukuran={104} hiasan />
        <h1 className="m-0 text-[22px] font-extrabold text-putih">Reyoxa Logam</h1>
        <p className="m-0 text-[13px] text-krem-garis">Jual beli rongsok logam</p>
      </div>
      <div className="w-full max-w-sm rounded-kartu bg-putih p-5 text-center shadow-tipis">{children}</div>
    </main>
  )
}
