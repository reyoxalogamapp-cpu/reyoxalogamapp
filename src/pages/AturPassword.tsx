import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Isian } from '../components/Isian'
import { LayarMemuat } from '../components/LayarMemuat'
import { LayarPublik } from '../components/LayarPublik'
import { Pesan } from '../components/Pesan'
import { Tombol, kelasTombol } from '../components/Tombol'
import { selesaiPemulihan, useSesi } from '../hooks/useSesi'
import { simpanPasswordBaru } from '../lib/auth'
import { cekPasswordBaru, galatDariUrl } from '../lib/pesanAuth'

/**
 * /atur-password: dibuka dari link "Lupa password?" di email (SPEC 6).
 * supabase-js membaca token di alamat lalu membuat sesi sementara untuk mengganti password.
 */
export default function AturPassword() {
  const sesi = useSesi()
  const navigate = useNavigate()
  const [galatLink] = useState(() => galatDariUrl(window.location.href))
  const [password, setPassword] = useState('')
  const [ulangi, setUlangi] = useState('')
  const [galat, setGalat] = useState<string | null>(null)
  const [sedang, setSedang] = useState(false)
  const [selesai, setSelesai] = useState(false)

  if (sesi.status === 'memuat') return <LayarMemuat />

  if (selesai) {
    return (
      <LayarPublik>
        <div className="flex flex-col gap-3">
          <h2 className="m-0 text-[18px] font-extrabold text-teks">Password tersimpan</h2>
          <Pesan varian="sukses">Mulai sekarang, masuk dengan email dan password baru ini.</Pesan>
          <Tombol onClick={() => navigate('/', { replace: true })}>Lanjut ke aplikasi</Tombol>
        </div>
      </LayarPublik>
    )
  }

  if (sesi.status === 'keluar') {
    return (
      <LayarPublik>
        <div className="flex flex-col gap-3">
          <h2 className="m-0 text-[18px] font-extrabold text-teks">Link tidak berlaku</h2>
          <Pesan varian="galat">{galatLink ?? 'Link sudah kedaluwarsa atau sudah pernah dipakai. Minta link baru.'}</Pesan>
          <Link to="/masuk" state={{ mode: 'lupa' }} replace className={kelasTombol('utama')}>
            Minta link baru
          </Link>
          <Link to="/masuk" replace className={kelasTombol('teks', 'self-center')}>
            Ke halaman Masuk
          </Link>
        </div>
      </LayarPublik>
    )
  }

  async function simpan(e: FormEvent) {
    e.preventDefault()
    const salah = cekPasswordBaru(password, ulangi)
    if (salah) {
      setGalat(salah)
      return
    }
    setGalat(null)
    setSedang(true)
    const g = await simpanPasswordBaru(password)
    setSedang(false)
    if (g) {
      setGalat(g)
      return
    }
    selesaiPemulihan()
    setSelesai(true)
  }

  return (
    <LayarPublik>
      <form onSubmit={simpan} className="flex flex-col gap-3">
        <div>
          <h2 className="m-0 text-[18px] font-extrabold text-teks">Buat password baru</h2>
          <p className="mt-1.5 mb-1 text-[14px] wrap-anywhere text-teks-2">Untuk {sesi.email}</p>
        </div>
        {galat && <Pesan varian="galat">{galat}</Pesan>}
        <Isian
          id="password-baru"
          label="Password baru (minimal 8 karakter)"
          type="password"
          autoComplete="new-password"
          required
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Isian
          id="password-ulangi"
          label="Ulangi password baru"
          type="password"
          autoComplete="new-password"
          required
          value={ulangi}
          onChange={(e) => setUlangi(e.target.value)}
        />
        <Tombol type="submit" disabled={sedang}>
          {sedang ? 'Menyimpan…' : 'Simpan password'}
        </Tombol>
      </form>
    </LayarPublik>
  )
}
