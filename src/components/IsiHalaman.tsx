import type { ReactNode } from 'react'

/** Jarak isi halaman: HP 16 px (SPEC 8.3), tablet 20 px, desktop 36 px (mockup). */
export function IsiHalaman({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-3 px-4 py-4 tablet:px-5 desktop:gap-[18px] desktop:px-9 desktop:py-5">{children}</div>
}
