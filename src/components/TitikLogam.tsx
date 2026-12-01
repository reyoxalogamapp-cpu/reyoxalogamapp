/** Titik warna logam (warna dari data `barang.warna`, SPEC 8.2). */
export function TitikLogam({ warna }: { warna: string }) {
  return <span aria-hidden="true" className="inline-block size-3 shrink-0 rounded-full" style={{ background: warna }} />
}
