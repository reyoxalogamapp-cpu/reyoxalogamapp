import { describe, expect, it } from 'vitest'
import {
  bagiBulat,
  batalJual,
  beratBersih,
  hitungAudit,
  ringkasAudit,
  cekDp,
  hitungNota,
  hitungRingkasan,
  hppKeluar,
  hppRata,
  kaliKgHarga,
  setelahBeli,
  setelahJual,
  terapkanNota,
  type BarisMasukan,
  type Stok,
} from './hitung'
import { terbilang } from './terbilang'

describe('dasar pembulatan (sama dengan round() Postgres)', () => {
  it('setengah menjauhi nol, juga untuk angka negatif', () => {
    expect(bagiBulat(5n, 2n)).toBe(3n)
    expect(bagiBulat(-5n, 2n)).toBe(-3n) // Math.round(-2.5) = -2, Postgres = -3
    expect(bagiBulat(7n, 3n)).toBe(2n)
    expect(bagiBulat(-7n, 3n)).toBe(-2n)
    expect(bagiBulat(5n, -2n)).toBe(-3n)
  })
  it('tetap tepat untuk nilai sangat besar', () => {
    // 100 ton (1.000.000 × 0,1 kg) × nilai Rp 90 miliar melewati batas angka aman JavaScript
    expect(bagiBulat(1_000_000n * 90_000_000_000n, 3n)).toBe(30_000_000_000_000_000n)
  })
  it('berat bersih & jumlah baris tanpa galat pecahan', () => {
    expect(beratBersih(12.5, 0.5)).toBe(12)
    expect(beratBersih(30, 1)).toBe(29)
    expect(beratBersih(0.3, 0.1)).toBe(0.2)
    expect(kaliKgHarga(12.3, 100005)).toBe(1230062)
  })
})

describe('SPEC 4 — contoh yang harus cocok dengan aplikasi', () => {
  it('Tembaga 245,5 kg @ 120.000, beli 12,5 − 0,5 @ 122.000 → HPP 120.093,20', () => {
    const awal: Stok = { kg: 245.5, nilai: kaliKgHarga(245.5, 120000) }
    expect(awal.nilai).toBe(29460000)
    expect(hppRata(awal)).toBe(120000)
    const bersih = beratBersih(12.5, 0.5)
    const jumlah = kaliKgHarga(bersih, 122000)
    expect(jumlah).toBe(1464000)
    const akhir = setelahBeli(awal, bersih, jumlah)
    expect(akhir).toEqual({ kg: 257.5, nilai: 30924000 })
    expect(hppRata(akhir)).toBe(120093.2)
  })
})

describe('SPEC 12 — skenario 2 sampai 9, berurutan seperti di database', () => {
  const T = 1 // Tembaga
  const A = 3 // Aluminium
  const baris = (barangId: number, kotor: number, potongan: number, harga: number, hargaBeli?: number): BarisMasukan => ({
    barangId,
    nama: barangId === T ? 'Tembaga' : 'Aluminium',
    kotor,
    potongan,
    harga,
    hargaBeli,
  })

  // Data awal: stok awal Tembaga 245,5 kg @ 120.000 dan Aluminium 1.250 kg @ 25.000; kas awal 50 juta
  const stok = new Map<number, Stok>([
    [T, { kg: 245.5, nilai: kaliKgHarga(245.5, 120000) }],
    [A, { kg: 1250, nilai: kaliKgHarga(1250, 25000) }],
  ])
  const nilaiStokAwal = stok.get(T)!.nilai + stok.get(A)!.nilai
  const totalNilai = () => [...stok.values()].reduce((t, s) => t + s.nilai, 0)

  it('S2: nota beli Pak Slamet → Rp 2.189.000, 41,0 kg, terbilang, stok & HPP baru', () => {
    const nb = hitungNota('beli', [baris(T, 12.5, 0.5, 122000), baris(A, 30, 1, 25000)])
    expect(nb.galat).toBeNull()
    expect(nb.baris.map((b) => b.jumlah)).toEqual([1464000, 725000])
    expect(nb.total).toBe(2189000)
    expect(nb.totalBerat).toBe(41)
    expect(terbilang(nb.total)).toBe('Dua juta seratus delapan puluh sembilan ribu rupiah')
    stok.set(T, setelahBeli(stok.get(T)!, nb.baris[0].bersih, nb.baris[0].jumlah))
    stok.set(A, setelahBeli(stok.get(A)!, nb.baris[1].bersih, nb.baris[1].jumlah))
    expect(stok.get(T)).toEqual({ kg: 257.5, nilai: 30924000 })
    expect(hppRata(stok.get(T)!)).toBe(120093.2)
    expect(stok.get(A)!.kg).toBe(1279)
  })

  it('S3: jual Tembaga 300 kg ditolak dengan pesan yang sama dengan database', () => {
    const nj = hitungNota('jual', [baris(T, 300, 0, 126000)], stok)
    expect(nj.galat).toBe('Stok Tembaga tidak cukup (sisa 257,5 kg)')
  })

  it('S4: jual Pabrik C 57,5 kg @ 126.000 → 7.245.000, HPP keluar 6.905.359, untung 339.641, sisa 200,0 kg', () => {
    const nj = hitungNota('jual', [baris(T, 57.5, 0, 126000)], stok)
    expect(nj.galat).toBeNull()
    expect(nj.total).toBe(7245000)
    expect(nj.totalHppKeluar).toBe(6905359)
    expect(nj.untung).toBe(339641)
    const j = setelahJual('Tembaga', stok.get(T)!, 57.5)
    if (!j.ok) throw new Error(j.galat)
    stok.set(T, j.stok)
    expect(stok.get(T)!.kg).toBe(200)
  })

  it('S5: langsung Pak Darto → Pabrik C 40 kg → tagihan 5.040.000, bayar 4.800.000, untung 240.000, stok tetap', () => {
    const sebelum = { ...stok.get(T)! }
    const nl = hitungNota('langsung', [baris(T, 40, 0, 126000, 120000)], stok)
    expect(nl.galat).toBeNull()
    expect(nl.total).toBe(5040000)
    expect(nl.totalBeli).toBe(4800000)
    expect(nl.untung).toBe(240000)
    expect(stok.get(T)).toEqual(sebelum)
    expect(stok.get(T)!.kg).toBe(200)
  })

  it('S6: audit Tembaga 197,5 & Aluminium 1.277 → selisih −4,5 kg / −Rp 350.233', () => {
    const t = hitungAudit(stok.get(T)!, 197.5)
    const a = hitungAudit(stok.get(A)!, 1277)
    expect(t.selisihKg + a.selisihKg).toBe(-4.5)
    expect(t.nilaiSelisih).toBe(-300233)
    expect(a.nilaiSelisih).toBe(-50000)
    expect(t.nilaiSelisih + a.nilaiSelisih).toBe(-350233)
    stok.set(T, t.stok)
    stok.set(A, a.stok)
    expect(stok.get(T)!.kg).toBe(197.5)
    expect(stok.get(A)!.kg).toBe(1277)
  })

  it('S7: ringkasan bulan → laba 229.408, kas akhir 55.296.000, modal awal 110.710.000, Seimbang 110.939.408', () => {
    const r = hitungRingkasan({
      kasAwal: 50000000,
      pembelian: 2189000,
      penjualan: 7245000,
      untungPenjualan: 339641,
      untungLangsung: 240000,
      selisihAudit: -350233,
      tambahModal: 0,
      ambilUang: 0,
      nilaiStokAwal,
      nilaiStokAkhir: totalNilai(),
    })
    expect(r.laba).toBe(229408)
    expect(r.kasAkhir).toBe(55296000)
    expect(r.modalAwal).toBe(110710000)
    expect(r.totalHarta).toBe(110939408)
    expect(r.totalModalLaba).toBe(110939408)
    expect(r.seimbang).toBe(true)
  })

  it('S9: batalkan NJ-0001 → Tembaga kembali 255,0 kg, laba −110.233, tetap Seimbang', () => {
    stok.set(T, batalJual(stok.get(T)!, 57.5, 6905359))
    expect(stok.get(T)!.kg).toBe(255)
    const r = hitungRingkasan({
      kasAwal: 50000000,
      pembelian: 2189000,
      penjualan: 0,
      untungPenjualan: 0,
      untungLangsung: 240000,
      selisihAudit: -350233,
      tambahModal: 0,
      ambilUang: 0,
      nilaiStokAwal,
      nilaiStokAkhir: totalNilai(),
    })
    expect(r.laba).toBe(-110233)
    expect(r.seimbang).toBe(true)
  })
})

describe('hitungNota — aturan sama dengan simpan_nota', () => {
  const b = (isi: Partial<BarisMasukan>): BarisMasukan => ({ barangId: 1, nama: 'Tembaga', kotor: 10, potongan: 0, harga: 100000, ...isi })

  it('pesan galat baris', () => {
    expect(hitungNota('beli', []).galat).toBe('Nota belum berisi barang')
    expect(hitungNota('beli', [b({ potongan: 10 })]).galat).toBe('Baris 1: berat bersih harus lebih dari 0')
    expect(hitungNota('beli', [b({}), b({ harga: 0 })]).galat).toBe('Baris 2: harga belum diisi')
    expect(hitungNota('langsung', [b({})]).galat).toBe('Baris 1: harga beli belum diisi')
    expect(hitungNota('beli', Array.from({ length: 31 }, () => b({}))).galat).toBe('Maksimal 30 baris per nota')
  })

  it('baris jual berurutan mengurangi stok yang sama', () => {
    const stok = new Map<number, Stok>([[1, { kg: 257.5, nilai: 30924000 }]])
    const nj = hitungNota('jual', [b({ kotor: 100 }), b({ kotor: 100 }), b({ kotor: 57.5 })], stok)
    expect(nj.galat).toBeNull()
    expect(nj.baris.map((x) => x.hppKeluar)).toEqual([12009320, 12009321, 6905359])
    expect(nj.totalHppKeluar).toBe(30924000) // stok habis = seluruh nilai keluar
    expect(stok.get(1)!.kg).toBe(257.5) // peta stok asli tidak diubah
  })

  it('jual tanpa data stok: untung belum bisa dihitung', () => {
    expect(hitungNota('jual', [b({})]).untung).toBeNull()
  })

  it('jual seluruh stok mengeluarkan seluruh nilai', () => {
    expect(hppKeluar({ kg: 200, nilai: 24018641 }, 200)).toBe(24018641)
  })
})

describe('terapkanNota — stok setelah baris nota (untuk kotak hasil)', () => {
  const stok = new Map<number, Stok>([
    [1, { kg: 245.5, nilai: 29460000 }],
    [3, { kg: 1250, nilai: 31250000 }],
  ])
  const b = (barangId: number, kotor: number, potongan: number, harga: number): BarisMasukan => ({
    barangId,
    nama: barangId === 1 ? 'Tembaga' : 'Aluminium',
    kotor,
    potongan,
    harga,
  })

  it('beli S2: Tembaga jadi 257,5 kg, Aluminium 1.279 kg', () => {
    const s = terapkanNota('beli', [b(1, 12.5, 0.5, 122000), b(3, 30, 1, 25000)], stok)
    expect(s.get(1)).toEqual({ kg: 257.5, nilai: 30924000 })
    expect(s.get(3)!.kg).toBe(1279)
    expect(stok.get(1)!.kg).toBe(245.5) // peta asli tidak berubah
  })
  it('jual: dua baris logam sama mengurangi berurutan; baris galat dilewati', () => {
    const s = terapkanNota('jual', [b(1, 100, 0, 126000), b(1, 100, 0, 126000), b(1, 500, 0, 126000)], stok)
    expect(s.get(1)!.kg).toBe(45.5)
  })
  it('langsung tidak mengubah stok', () => {
    expect(terapkanNota('langsung', [{ ...b(1, 40, 0, 126000), hargaBeli: 120000 }], stok).get(1)).toEqual(stok.get(1))
  })
})

describe('audit — kasus khusus', () => {
  it('fisik 0: seluruh nilai hilang', () => {
    expect(hitungAudit({ kg: 10, nilai: 1234567 }, 0).nilaiSelisih).toBe(-1234567)
  })
  it('stok sistem 0: pakai HPP terakhir', () => {
    expect(hitungAudit({ kg: 0, nilai: 0 }, 2.5, 120093.2).nilaiSelisih).toBe(300233)
  })
  it('tanpa selisih: stok tidak berubah', () => {
    const s = { kg: 5, nilai: 600000 }
    expect(hitungAudit(s, 5)).toEqual({ selisihKg: 0, nilaiSelisih: 0, stok: s })
  })
  it('pembulatan negatif setengah menjauhi nol (−2,5 → −3)', () => {
    expect(hitungAudit({ kg: 2, nilai: 5 }, 1).nilaiSelisih).toBe(-3)
  })
})

describe('ringkasAudit — layar Audit (S6)', () => {
  // Stok sesudah S2 & S4: Tembaga 200,0 kg nilai 24.018.641; Aluminium 1.279 kg nilai 31.975.000
  const tembaga = { stok: { kg: 200, nilai: 24018641 }, hpp: 120093.21 }
  const alu = { stok: { kg: 1279, nilai: 31975000 }, hpp: 25000 }
  it('total hanya dari logam yang ditimbang: −4,5 kg / −Rp 350.233', () => {
    const r = ringkasAudit([
      { ...tembaga, fisik: 197.5 },
      { ...alu, fisik: 1277 },
      { stok: { kg: 50, nilai: 1000000 }, hpp: 20000, fisik: null },
    ])
    expect(r.ditimbang).toBe(2)
    expect(r.selisihKg).toBe(-4.5)
    expect(r.nilaiSelisih).toBe(-350233)
    expect(r.hasil[2]).toBeNull()
    expect(r.hasil[0]?.selisihKg).toBe(-2.5)
  })
  it('belum ada yang ditimbang → 0', () => {
    expect(ringkasAudit([{ ...tembaga, fisik: null }])).toMatchObject({ ditimbang: 0, selisihKg: 0, nilaiSelisih: 0 })
  })
  it('jumlah berat tanpa galat pecahan (0,1 + 0,2 = 0,3)', () => {
    const r = ringkasAudit([
      { stok: { kg: 10, nilai: 100000 }, hpp: 10000, fisik: 10.1 },
      { stok: { kg: 10, nilai: 100000 }, hpp: 10000, fisik: 10.2 },
    ])
    expect(r.selisihKg).toBe(0.3)
  })
})

describe('DP (uang muka) — aturan sama dengan simpan_nota', () => {
  it('DP boleh kosong (0) atau sama dengan total', () => {
    expect(cekDp('beli', 0, 2189000)).toBeNull()
    expect(cekDp('beli', 2189000, 2189000)).toBeNull()
    expect(cekDp('jual', 500000, 7245000)).toBeNull()
  })
  it('DP lebih dari total ditolak dengan pesan sesuai jenis', () => {
    expect(cekDp('beli', 2189001, 2189000)).toBe('DP ke penjual tidak boleh lebih dari total nota')
    expect(cekDp('jual', 8000000, 7245000)).toBe('DP dari pembeli tidak boleh lebih dari total nota')
    expect(cekDp('langsung', 6000000, 5040000)).toBe('DP dari pembeli tidak boleh lebih dari total nota')
  })
  it('transaksi langsung: DP ke penjual dibanding total nota beli', () => {
    expect(cekDp('langsung', 1000000, 5040000, 4800000, 4800000)).toBeNull()
    expect(cekDp('langsung', 1000000, 5040000, 4800001, 4800000)).toBe('DP ke penjual tidak boleh lebih dari total nota beli')
  })
})

describe('hitungRingkasan dengan DP & pelunasan (0012, sama dengan sisa_dp_0012.test.sql)', () => {
  // Kas awal 50.000.000. NB DP 500.000 dari 1.464.000; NJ DP 2.000.000 dari 7.245.000;
  // NL tagih 5.040.000 (DP 1.000.000), bayar penjual 4.800.000 lunas; NJ lain 1.260.000 lunas.
  const dasar = {
    kasAwal: 50000000,
    pembelian: 1464000,
    penjualan: 8505000,
    untungPenjualan: 900000,
    untungLangsung: 240000,
    selisihAudit: 0,
    tambahModal: 0,
    ambilUang: 0,
    nilaiStokAwal: 29460000,
    // stok akhir = stok awal + beli 1.464.000 − HPP keluar (penjualan − untung jual)
    nilaiStokAkhir: 29460000 + 1464000 - (8505000 - 900000),
    uangJual: 3260000,
    uangBeli: 500000,
    uangLangsung: 1000000 - 4800000,
    piutangAkhir: 5245000 + 4040000,
    hutangAkhir: 964000,
  }
  it('kas hanya uang yang dibayar; neraca seimbang dengan piutang & hutang', () => {
    const r = hitungRingkasan(dasar)
    expect(r.kasAkhir).toBe(48960000)
    expect(r.laba).toBe(1140000)
    expect(r.seimbang).toBe(true)
  })
  it('pelunasan mengubah kas dan sisa, laba tetap', () => {
    const r = hitungRingkasan({ ...dasar, pelunasanMasuk: 1000000, pelunasanKeluar: 964000, piutangAkhir: 8285000, hutangAkhir: 0 })
    expect(r.kasAkhir).toBe(48996000)
    expect(r.laba).toBe(1140000)
    expect(r.seimbang).toBe(true)
  })
  it('bulan berikutnya: modal awal memasukkan piutang & hutang awal', () => {
    const lalu = hitungRingkasan(dasar)
    const r = hitungRingkasan({
      kasAwal: lalu.kasAkhir,
      pembelian: 0,
      penjualan: 0,
      untungPenjualan: 0,
      untungLangsung: 0,
      selisihAudit: 0,
      tambahModal: 0,
      ambilUang: 0,
      nilaiStokAwal: dasar.nilaiStokAkhir,
      nilaiStokAkhir: dasar.nilaiStokAkhir,
      pelunasanKeluar: 400000,
      piutangAwal: dasar.piutangAkhir,
      piutangAkhir: dasar.piutangAkhir,
      hutangAwal: 964000,
      hutangAkhir: 564000,
    })
    expect(r.modalAwal).toBe(lalu.totalModalLaba - 964000)
    expect(r.kasAkhir).toBe(lalu.kasAkhir - 400000)
    expect(r.seimbang).toBe(true)
  })
  it('tanpa isian DP: sama dengan rumus lama (lunas penuh)', () => {
    const lama = hitungRingkasan({ ...dasar, uangJual: undefined, uangBeli: undefined, uangLangsung: undefined, piutangAkhir: undefined, hutangAkhir: undefined })
    expect(lama.kasAkhir).toBe(50000000 + 8505000 - 1464000 + 240000)
    expect(lama.seimbang).toBe(true)
  })
})

describe('hitungRingkasan dengan saldo customer (0013, sama dengan saldo_0013.test.sql)', () => {
  const dasar = {
    kasAwal: 50000000,
    pembelian: 1464000,
    penjualan: 9765000,
    untungPenjualan: 465000,
    untungLangsung: 240000,
    selisihAudit: 0,
    tambahModal: 0,
    ambilUang: 0,
    nilaiStokAwal: 29460000,
    nilaiStokAkhir: 21624000,
    uangJual: 2245000,
    uangBeli: 200000,
    uangLangsung: -1800000,
    piutangAkhir: 1560000,
    hutangAkhir: 264000,
    saldoPembeliMasuk: 10000000,
    saldoPenjualKeluar: 3000000,
    saldoPembeliAwal: 2000000,
    saldoPembeliAkhir: 2000000,
  }
  it('kas ikut setoran saldo; modal awal dikurangi saldo lama pembeli; neraca seimbang', () => {
    const r = hitungRingkasan(dasar)
    expect(r.kasAkhir).toBe(57245000)
    expect(r.modalAwal).toBe(77460000)
    expect(r.laba).toBe(705000)
    expect(r.totalHarta).toBe(80429000)
    expect(r.seimbang).toBe(true)
  })
  it('pelunasan dari saldo: kas tetap, piutang & saldo pembeli turun bersama', () => {
    const r = hitungRingkasan({ ...dasar, piutangAkhir: 520000, saldoPembeliAkhir: 960000 })
    expect(r.kasAkhir).toBe(57245000)
    expect(r.seimbang).toBe(true)
  })
  it('pengembalian saldo: kas & saldo turun bersama', () => {
    const r = hitungRingkasan({ ...dasar, saldoPembeliKembali: 460000, saldoPembeliAkhir: 1540000 })
    expect(r.kasAkhir).toBe(56785000)
    expect(r.seimbang).toBe(true)
  })
})
