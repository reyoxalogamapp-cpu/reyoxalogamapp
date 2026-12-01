/**
 * RLS menolak UPDATE secara diam-diam (0 baris berubah, tanpa galat).
 * Semua perubahan memakai `.select('id')` lalu dicek di sini, supaya penolakan
 * tampil sebagai galat "tidak punya izin", bukan pura-pura berhasil.
 */
export function pastikanTersimpan(hasil: { data: unknown[] | null; error: unknown }): void {
  if (hasil.error) throw hasil.error
  if (!hasil.data || hasil.data.length === 0) throw { code: '42501', message: 'Tidak ada baris yang berubah' }
}
