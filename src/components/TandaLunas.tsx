/**
 * Tanda "Lunas": lingkaran centang + teks, centangnya tergambar sekali saat muncul.
 * - lembut (bawaan): latar hijau muda, untuk daftar (Daftar nota, pelunasan)
 * - tegas: hijau penuh, teks putih, untuk ringkasan nota (detail nota)
 * `keterangan` (mis. "16 Des 2026") ikut dibacakan dan tampil di samping teks.
 */
export function TandaLunas({ varian = 'lembut', keterangan }: { varian?: 'lembut' | 'tegas'; keterangan?: string }) {
  const tegas = varian === 'tegas'
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full py-0.5 pr-2.5 pl-1 text-[12px] font-extrabold whitespace-nowrap ${
        tegas ? 'bg-hijau text-putih' : 'border border-hijau/25 bg-hijau-bg text-hijau'
      }`}
    >
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" className="shrink-0">
        <circle cx="8" cy="8" r="7" className={tegas ? 'fill-putih' : 'fill-hijau'} />
        <path
          d="M4.6 8.3 7 10.6l4.4-4.9"
          pathLength={1}
          fill="none"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="1"
          className={`animate-centang ${tegas ? 'stroke-hijau' : 'stroke-putih'}`}
        />
      </svg>
      Lunas
      {keterangan && <span className={`font-semibold ${tegas ? 'text-putih/85' : ''}`}>· {keterangan}</span>}
    </span>
  )
}
