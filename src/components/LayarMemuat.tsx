import { LayarPublik } from './LayarPublik'

/** Tampil sebentar saat memeriksa sesi login dan akun. */
export function LayarMemuat() {
  return (
    <LayarPublik>
      <p role="status" className="m-0 text-[15px] font-semibold text-teks-2">
        Memuat…
      </p>
    </LayarPublik>
  )
}
