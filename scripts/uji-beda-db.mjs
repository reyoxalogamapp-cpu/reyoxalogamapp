// Uji beda: src/lib/hitung.ts vs fungsi database (simpan_nota / simpan_audit / set_saldo_awal).
// Ratusan transaksi acak (beli, jual, langsung, audit — termasuk yang ditolak) dijalankan berurutan
// di Postgres lokal, lalu setiap hasil dibandingkan dengan hitung.ts: total, HPP keluar, untung,
// pesan galat, stok, nilai stok, dan HPP. Semua di dalam satu transaksi yang di-rollback.
//
// Cara pakai (butuh Docker & Node ≥ 22.18 untuk membaca .ts langsung):
//   supabase db start && supabase db reset      # database bersih: belum ada nota/audit
//   npm run test:beda                           # atau: node scripts/uji-beda-db.mjs [jumlah] [benih]
import { execSync } from 'node:child_process'

const H = await import(new URL('../src/lib/hitung.ts', import.meta.url).href)
const JUMLAH = Number(process.argv[2] ?? 400)
const BENIH = Number(process.argv[3] ?? 20261201)
const KONTAINER = process.env.KONTAINER_DB ?? 'supabase_db_reyoxa-logam'

const psql = (sql) =>
  execSync(`docker exec -i ${KONTAINER} psql -U postgres -d postgres -X -q -A -t -v ON_ERROR_STOP=1`, {
    input: sql,
    maxBuffer: 64 * 1024 * 1024,
  }).toString()

// ---------- data awal ----------
const id = Object.fromEntries(
  psql(`select nama || '|' || id from public.barang where nama in ('Tembaga', 'Aluminium');`)
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((x) => x.split('|'))
    .map(([n, i]) => [n, Number(i)]),
)
if (!id.Tembaga || !id.Aluminium) throw new Error('Barang Tembaga/Aluminium dari seed.sql tidak ditemukan. Jalankan supabase db reset.')
const sudahAda = Number(psql(`select (select count(*) from public.nota) + (select count(*) from public.audit);`).trim())
if (sudahAda > 0) throw new Error('Database sudah berisi nota/audit; stok awal tidak bisa diisi. Jalankan supabase db reset.')

const LOGAM = [
  { id: id.Tembaga, nama: 'Tembaga' },
  { id: id.Aluminium, nama: 'Aluminium' },
]

// ---------- transaksi acak (bisa diulang dengan benih yang sama) ----------
let s = BENIH >>> 0
const acak = () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32
const antara = (a, b) => a + Math.floor(acak() * (b - a + 1))
const kgAcak = (maks) => antara(1, maks * 10) / 10

const op = []
for (let i = 0; i < JUMLAH; i++) {
  const r = acak()
  if (r < 0.1) {
    op.push({ jenis: 'audit', items: LOGAM.map((l) => ({ barangId: l.id, faktor: acak() })) })
    continue
  }
  const jenis = r < 0.45 ? 'beli' : r < 0.85 ? 'jual' : 'langsung'
  const baris = Array.from({ length: antara(1, 3) }, () => {
    const l = LOGAM[antara(0, 1)]
    const kotor = kgAcak(jenis === 'jual' ? 120 : 300)
    const potongan = acak() < 0.05 ? kotor : acak() < 0.5 ? 0 : kgAcak(Math.max(0.1, kotor / 4))
    return { l, kotor, potongan, harga: antara(1000, 200000), hargaBeli: antara(1000, 200000) }
  })
  op.push({ jenis, baris })
}

// ---------- SQL ----------
const daftarId = LOGAM.map((l) => l.id).join(', ')
const sql = [
  `begin;
insert into public.pengguna (email, nama, peran) values ('uji.beda@reyoxa.test', 'Uji', 'owner');
select set_config('request.jwt.claims', '{"email":"uji.beda@reyoxa.test"}', true);
insert into public.customer (nama) values ('Uji Penjual'), ('Uji Pembeli');
select public.set_saldo_awal(${id.Tembaga}, 245.5, 120000);
select public.set_saldo_awal(${id.Aluminium}, 1250, 25000);
create function pg_temp.keadaan() returns jsonb language sql as $f$
  select jsonb_object_agg(id, jsonb_build_array(stok_kg, nilai_stok, hpp)) from public.barang where id in (${daftarId}) $f$;
-- plpgsql: tiap pernyataan melihat data terbaru (termasuk nota yang baru disimpan)
create function pg_temp.jalan_nota(p jsonb) returns jsonb language plpgsql as $f$
declare r jsonb; begin
  begin r := public.simpan_nota(p); exception when others then r := jsonb_build_object('galat', sqlerrm); end;
  return jsonb_build_object('r', r,
    'n', (select jsonb_build_array(total_berat, total, total_beli, untung) from public.nota where id = (select max(id) from public.nota)),
    'h', (select jsonb_agg(hpp_keluar order by urut) from public.nota_item where nota_id = (select max(id) from public.nota)),
    's', pg_temp.keadaan());
end $f$;
create function pg_temp.jalan_audit(p jsonb) returns jsonb language plpgsql as $f$
declare r jsonb; begin
  begin r := jsonb_build_object('id', public.simpan_audit(p)); exception when others then r := jsonb_build_object('galat', sqlerrm); end;
  return jsonb_build_object('r', r,
    'a', (select jsonb_agg(jsonb_build_array(barang_id, sistem_kg, fisik_kg, nilai_selisih) order by id) from public.audit_item where audit_id = (select max(id) from public.audit)),
    's', pg_temp.keadaan());
end $f$;`,
]
for (const [i, o] of op.entries()) {
  if (o.jenis === 'audit') {
    // Fisik = stok saat itu × 0,9–1,1 (kadang 0), dibulatkan 1 desimal di database
    const items = o.items
      .map((it) => {
        const fisik = it.faktor < 0.08 ? '0' : `round((select stok_kg from public.barang where id = ${it.barangId}) * ${(0.9 + it.faktor * 0.2).toFixed(4)}, 1)`
        return `jsonb_build_object('barang_id', ${it.barangId}, 'fisik_kg', ${fisik})`
      })
      .join(', ')
    sql.push(`select '#${i}|' || pg_temp.jalan_audit(jsonb_build_object('items', jsonb_build_array(${items})))::text;`)
  } else {
    const items = o.baris
      .map((b) => `{"barang_id":${b.l.id},"kotor_kg":${b.kotor},"potongan_kg":${b.potongan},"harga":${b.harga}${o.jenis === 'langsung' ? `,"harga_beli":${b.hargaBeli}` : ''}}`)
      .join(',')
    sql.push(`select '#${i}|' || pg_temp.jalan_nota(jsonb_build_object('jenis', '${o.jenis}',
      'penjual_id', (select id from public.customer where nama = 'Uji Penjual'),
      'pembeli_id', (select id from public.customer where nama = 'Uji Pembeli'),
      'items', '[${items}]'::jsonb))::text;`)
  }
}
sql.push('rollback;')

const hasilDb = new Map(
  psql(sql.join('\n'))
    .split('\n')
    .filter((x) => x.startsWith('#'))
    .map((x) => {
      const [k, v] = x.slice(1).split('|')
      return [Number(k), JSON.parse(v)]
    }),
)

// ---------- bandingkan ----------
const stokJs = new Map([
  [id.Tembaga, { kg: 245.5, nilai: H.kaliKgHarga(245.5, 120000) }],
  [id.Aluminium, { kg: 1250, nilai: H.kaliKgHarga(1250, 25000) }],
])
const hppJs = new Map([
  [id.Tembaga, 120000],
  [id.Aluminium, 25000],
])
const beda = []
const hitungan = { beli: 0, jual: 0, langsung: 0, audit: 0, ditolak: 0 }
const sama = (a, b) => JSON.stringify(a) === JSON.stringify(b)
let cocok = 0

for (const [i, o] of op.entries()) {
  const db = hasilDb.get(i)
  const catat = (apa, js, dbv) => beda.push(`#${i} ${o.jenis} ${apa}: hitung.ts=${JSON.stringify(js)} database=${JSON.stringify(dbv)}`)
  hitungan[o.jenis]++

  if (o.jenis === 'audit') {
    if (db.r.galat) catat('galat audit', null, db.r.galat)
    else
      for (const [barangId, sistem, fisik, nilaiSel] of db.a) {
        const s0 = stokJs.get(barangId)
        if (Math.round(s0.kg * 10) !== Math.round(Number(sistem) * 10)) catat('stok sistem', s0.kg, sistem)
        const h = H.hitungAudit(s0, Number(fisik), hppJs.get(barangId))
        if (h.nilaiSelisih !== nilaiSel) catat(`nilai selisih barang ${barangId}`, h.nilaiSelisih, nilaiSel)
        stokJs.set(barangId, h.stok)
        if (h.stok.kg > 0 && h.selisihKg !== 0) hppJs.set(barangId, H.hppRata(h.stok))
      }
  } else {
    const masukan = o.baris.map((b) => ({
      barangId: b.l.id,
      nama: b.l.nama,
      kotor: b.kotor,
      potongan: b.potongan,
      harga: b.harga,
      hargaBeli: b.hargaBeli,
    }))
    const js = H.hitungNota(o.jenis, masukan, stokJs)
    if (db.r.galat) {
      hitungan.ditolak++
      if (js.galat !== db.r.galat) catat('pesan galat', js.galat, db.r.galat)
    } else {
      if (js.galat) catat('hitung.ts menolak, database menerima', js.galat, null)
      const [totalBerat, total, totalBeli, untung] = db.n
      const jsAngka = [js.totalBerat, js.total, js.totalBeli, js.untung]
      if (!sama(jsAngka, [Number(totalBerat), total, totalBeli, untung])) catat('total/untung', jsAngka, db.n)
      if (o.jenis === 'jual' && !sama(js.baris.map((b) => b.hppKeluar), db.h)) catat('HPP keluar', js.baris.map((b) => b.hppKeluar), db.h)
      for (const [k, b] of masukan.entries()) {
        const s0 = stokJs.get(b.barangId)
        if (o.jenis === 'beli') {
          const s1 = H.setelahBeli(s0, js.baris[k].bersih, js.baris[k].jumlah)
          stokJs.set(b.barangId, s1)
          hppJs.set(b.barangId, H.hppRata(s1))
        } else if (o.jenis === 'jual') {
          stokJs.set(b.barangId, H.setelahJual(b.nama, s0, js.baris[k].bersih).stok)
        }
      }
    }
  }

  for (const l of LOGAM) {
    const [kgDb, nilaiDb, hppDb] = db.s[String(l.id)]
    const sj = stokJs.get(l.id)
    if (Math.round(sj.kg * 10) !== Math.round(Number(kgDb) * 10) || sj.nilai !== nilaiDb) catat(`stok ${l.nama}`, sj, [kgDb, nilaiDb])
    if (Math.round(hppJs.get(l.id) * 100) !== Math.round(Number(hppDb) * 100)) catat(`HPP ${l.nama}`, hppJs.get(l.id), hppDb)
  }
  if (!beda.some((b) => b.startsWith(`#${i} `))) cocok++
}

console.log(
  `Operasi acak: ${op.length} (beli ${hitungan.beli}, jual ${hitungan.jual}, langsung ${hitungan.langsung}, audit ${hitungan.audit}; ditolak database ${hitungan.ditolak})`,
)
console.log(`Cocok dengan database: ${cocok}/${op.length}`)
if (beda.length) {
  console.log('BEDA (maks. 15):')
  for (const b of beda.slice(0, 15)) console.log('  ' + b)
  process.exit(1)
}
