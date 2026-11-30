import { LayarPublik } from '../components/LayarPublik'

/** Tampil bila terjadi kesalahan tak terduga saat membuka halaman. */
export default function HalamanGalat() {
  return (
    <LayarPublik>
      <p className="m-0 text-[16px] font-extrabold">Maaf, terjadi kesalahan.</p>
      <p className="mt-2 mb-4 text-[14px] text-teks-2">Coba muat ulang halaman ini.</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="min-h-[52px] w-full cursor-pointer rounded-tombol border-0 bg-emas-gradasi px-6 font-sans text-[15px] font-extrabold text-hitam"
      >
        Muat ulang
      </button>
    </LayarPublik>
  )
}
