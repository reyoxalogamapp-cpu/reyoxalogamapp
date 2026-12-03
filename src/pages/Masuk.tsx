import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router'
import logoGoogle from '../assets/google-g.svg'
import { Isian } from '../components/Isian'
import { LayarMemuat } from '../components/LayarMemuat'
import { LayarPublik } from '../components/LayarPublik'
import { Pesan } from '../components/Pesan'
import { Tombol } from '../components/Tombol'
import { useSesi } from '../hooks/useSesi'
import { kirimLinkAturPassword, masukEmail, masukGoogle } from '../lib/auth'
import { galatDariUrl } from '../lib/pesanAuth'
import { supabaseSiap } from '../lib/supabase'

type Mode = 'pilih' | 'email' | 'lupa'

interface StateMasuk {
  dari?: string
  galat?: string | null
  mode?: Mode
}

const JUDUL: Record<Mode, { judul: string; sub: string }> = {
  pilih: { judul: 'Masuk', sub: 'Gunakan akun Google yang sudah didaftarkan owner.' },
  email: { judul: 'Masuk dengan email', sub: 'Untuk akun yang dibuatkan owner dengan password.' },
  lupa: { judul: 'Lupa password', sub: 'Masukkan email Anda. Kami kirim link untuk membuat password baru.' },
}

/** Hanya alamat di dalam aplikasi ini (mencegah dialihkan ke situs lain). */
function tujuanAman(dari: string | undefined): string {
  return dari && dari.startsWith('/') && !dari.startsWith('//') && !dari.startsWith('/masuk') ? dari : '/'
}

/** Halaman /masuk (SPEC 6): logo besar, tombol utama Google, cadangan email + lupa password. */
export default function Masuk() {
  const sesi = useSesi()
  const state = (useLocation().state ?? null) as StateMasuk | null

  const [mode, setMode] = useState<Mode>(state?.mode ?? 'pilih')
  const [galat, setGalat] = useState<string | null>(() => state?.galat ?? galatDariUrl(window.location.href))
  const [info, setInfo] = useState<string | null>(null)
  const [sedang, setSedang] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  if (sesi.status === 'memuat') return <LayarMemuat />
  if (sesi.status === 'masuk') return <Navigate to={tujuanAman(state?.dari)} replace />

  function ganti(baru: Mode) {
    setMode(baru)
    setGalat(null)
    setInfo(null)
  }

  async function google() {
    setGalat(null)
    setSedang(true)
    const g = await masukGoogle()
    // Berhasil = browser pindah ke Google; tombol tetap nonaktif sampai halaman berganti.
    if (g) {
      setGalat(g)
      setSedang(false)
    }
  }

  async function kirimEmail(e: FormEvent) {
    e.preventDefault()
    setGalat(null)
    setSedang(true)
    const g = await masukEmail(email, password)
    // Berhasil = sesi berubah dan halaman ini langsung mengalihkan.
    if (g) {
      setGalat(g)
      setSedang(false)
    }
  }

  async function kirimLupa(e: FormEvent) {
    e.preventDefault()
    setGalat(null)
    setInfo(null)
    setSedang(true)
    const g = await kirimLinkAturPassword(email)
    setSedang(false)
    if (g) setGalat(g)
    else setInfo(`Kalau ${email.trim()} terdaftar, link untuk membuat password baru sudah dikirim. Buka email itu lalu ketuk linknya.`)
  }

  const nonaktif = sedang || !supabaseSiap

  return (
    <LayarPublik>
      <div className="flex flex-col gap-3">
        <div>
          <h2 className="m-0 text-[18px] font-extrabold text-teks">{JUDUL[mode].judul}</h2>
          <p className="mt-1.5 mb-1 text-[14px] text-teks-2">{JUDUL[mode].sub}</p>
        </div>

        {!supabaseSiap && (
          <Pesan varian="galat">
            Aplikasi belum tersambung ke database. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY, lalu build ulang.
          </Pesan>
        )}
        {galat && <Pesan varian="galat">{galat}</Pesan>}
        {info && <Pesan varian="sukses">{info}</Pesan>}

        {mode === 'pilih' && (
          <>
            <Tombol onClick={google} disabled={nonaktif} className="gap-3">
              {/* Logo "G" resmi Google (warna asli, tidak boleh diubah) di atas lingkaran putih */}
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-putih">
                <img src={logoGoogle} alt="" width={18} height={18} className="block size-[18px]" />
              </span>
              {sedang ? 'Membuka Google…' : 'Masuk dengan Google'}
            </Tombol>
            <Tombol varian="teks" className="self-center" onClick={() => ganti('email')}>
              Masuk dengan email
            </Tombol>
          </>
        )}

        {mode === 'email' && (
          <>
            <form onSubmit={kirimEmail} className="flex flex-col gap-3">
              <Isian
                id="email"
                label="Email"
                type="email"
                inputMode="email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Isian
                id="password"
                label="Password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <Tombol type="submit" disabled={nonaktif}>
                {sedang ? 'Memeriksa…' : 'Masuk'}
              </Tombol>
            </form>
            <div className="flex flex-wrap items-center justify-center gap-x-2">
              <Tombol varian="teks" onClick={() => ganti('lupa')}>
                Lupa password?
              </Tombol>
              <Tombol varian="teks" onClick={() => ganti('pilih')}>
                Masuk dengan Google
              </Tombol>
            </div>
          </>
        )}

        {mode === 'lupa' && (
          <>
            <form onSubmit={kirimLupa} className="flex flex-col gap-3">
              <Isian
                id="email-lupa"
                label="Email"
                type="email"
                inputMode="email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Tombol type="submit" disabled={nonaktif}>
                {sedang ? 'Mengirim…' : 'Kirim link'}
              </Tombol>
            </form>
            <Tombol varian="teks" className="self-center" onClick={() => ganti('email')}>
              Kembali
            </Tombol>
          </>
        )}
      </div>
    </LayarPublik>
  )
}
