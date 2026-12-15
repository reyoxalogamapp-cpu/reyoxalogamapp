export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      audit: {
        Row: {
          catatan: string | null
          client_id: string | null
          dibuat_oleh: string
          dibuat_pada: string
          id: number
          tanggal: string
          total_selisih_kg: number
          total_selisih_rp: number
        }
        Insert: {
          catatan?: string | null
          client_id?: string | null
          dibuat_oleh: string
          dibuat_pada?: string
          id?: never
          tanggal: string
          total_selisih_kg?: number
          total_selisih_rp?: number
        }
        Update: {
          catatan?: string | null
          client_id?: string | null
          dibuat_oleh?: string
          dibuat_pada?: string
          id?: never
          tanggal?: string
          total_selisih_kg?: number
          total_selisih_rp?: number
        }
        Relationships: []
      }
      audit_item: {
        Row: {
          audit_id: number
          barang_id: number
          fisik_kg: number
          id: number
          nilai_selisih: number
          selisih_kg: number | null
          sistem_kg: number
        }
        Insert: {
          audit_id: number
          barang_id: number
          fisik_kg: number
          id?: never
          nilai_selisih: number
          selisih_kg?: number | null
          sistem_kg: number
        }
        Update: {
          audit_id?: number
          barang_id?: number
          fisik_kg?: number
          id?: never
          nilai_selisih?: number
          selisih_kg?: number | null
          sistem_kg?: number
        }
        Relationships: [
          {
            foreignKeyName: "audit_item_audit_id_fkey"
            columns: ["audit_id"]
            isOneToOne: false
            referencedRelation: "audit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_item_barang_id_fkey"
            columns: ["barang_id"]
            isOneToOne: false
            referencedRelation: "barang"
            referencedColumns: ["id"]
          },
        ]
      }
      barang: {
        Row: {
          aktif: boolean
          dibuat_pada: string
          harga_beli: number
          harga_jual: number
          hpp: number
          id: number
          nama: string
          nilai_stok: number
          stok_kg: number
          urutan: number
          warna: string
        }
        Insert: {
          aktif?: boolean
          dibuat_pada?: string
          harga_beli?: number
          harga_jual?: number
          hpp?: number
          id?: never
          nama: string
          nilai_stok?: number
          stok_kg?: number
          urutan?: number
          warna?: string
        }
        Update: {
          aktif?: boolean
          dibuat_pada?: string
          harga_beli?: number
          harga_jual?: number
          hpp?: number
          id?: never
          nama?: string
          nilai_stok?: number
          stok_kg?: number
          urutan?: number
          warna?: string
        }
        Relationships: []
      }
      bayar_hutang_piutang: {
        Row: {
          dibuat_oleh: string
          dibuat_pada: string
          hutang_piutang_id: number
          id: number
          jumlah: number
          keterangan: string | null
          tanggal: string
        }
        Insert: {
          dibuat_oleh: string
          dibuat_pada?: string
          hutang_piutang_id: number
          id?: never
          jumlah: number
          keterangan?: string | null
          tanggal?: string
        }
        Update: {
          dibuat_oleh?: string
          dibuat_pada?: string
          hutang_piutang_id?: number
          id?: never
          jumlah?: number
          keterangan?: string | null
          tanggal?: string
        }
        Relationships: [
          {
            foreignKeyName: "bayar_hutang_piutang_hutang_piutang_id_fkey"
            columns: ["hutang_piutang_id"]
            isOneToOne: false
            referencedRelation: "hutang_piutang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bayar_hutang_piutang_hutang_piutang_id_fkey"
            columns: ["hutang_piutang_id"]
            isOneToOne: false
            referencedRelation: "sisa_hutang_piutang"
            referencedColumns: ["id"]
          },
        ]
      }
      customer: {
        Row: {
          aktif: boolean
          alamat: string | null
          catatan: string | null
          dibuat_pada: string
          id: number
          nama: string
          no_hp: string | null
        }
        Insert: {
          aktif?: boolean
          alamat?: string | null
          catatan?: string | null
          dibuat_pada?: string
          id?: never
          nama: string
          no_hp?: string | null
        }
        Update: {
          aktif?: boolean
          alamat?: string | null
          catatan?: string | null
          dibuat_pada?: string
          id?: never
          nama?: string
          no_hp?: string | null
        }
        Relationships: []
      }
      foto_stok: {
        Row: {
          barang_id: number | null
          dibuat_oleh: string
          dibuat_pada: string
          id: number
          keterangan: string | null
          path: string
          tanggal: string
        }
        Insert: {
          barang_id?: number | null
          dibuat_oleh?: string
          dibuat_pada?: string
          id?: never
          keterangan?: string | null
          path: string
          tanggal?: string
        }
        Update: {
          barang_id?: number | null
          dibuat_oleh?: string
          dibuat_pada?: string
          id?: never
          keterangan?: string | null
          path?: string
          tanggal?: string
        }
        Relationships: [
          {
            foreignKeyName: "foto_stok_barang_id_fkey"
            columns: ["barang_id"]
            isOneToOne: false
            referencedRelation: "barang"
            referencedColumns: ["id"]
          },
        ]
      }
      hutang_piutang: {
        Row: {
          arah: string
          customer_id: number
          dibuat_oleh: string
          dibuat_pada: string
          id: number
          jumlah: number
          keterangan: string | null
          lewat_kas: boolean
          tanggal: string
        }
        Insert: {
          arah: string
          customer_id: number
          dibuat_oleh: string
          dibuat_pada?: string
          id?: never
          jumlah: number
          keterangan?: string | null
          lewat_kas?: boolean
          tanggal: string
        }
        Update: {
          arah?: string
          customer_id?: number
          dibuat_oleh?: string
          dibuat_pada?: string
          id?: never
          jumlah?: number
          keterangan?: string | null
          lewat_kas?: boolean
          tanggal?: string
        }
        Relationships: [
          {
            foreignKeyName: "hutang_piutang_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer"
            referencedColumns: ["id"]
          },
        ]
      }
      kas_lain: {
        Row: {
          dibuat_oleh: string
          dibuat_pada: string
          id: number
          jenis: string
          jumlah: number
          keterangan: string | null
          tanggal: string
        }
        Insert: {
          dibuat_oleh?: string
          dibuat_pada?: string
          id?: never
          jenis: string
          jumlah: number
          keterangan?: string | null
          tanggal?: string
        }
        Update: {
          dibuat_oleh?: string
          dibuat_pada?: string
          id?: never
          jenis?: string
          jumlah?: number
          keterangan?: string | null
          tanggal?: string
        }
        Relationships: []
      }
      mutasi_stok: {
        Row: {
          audit_id: number | null
          barang_id: number
          id: number
          keluar_kg: number
          keterangan: string | null
          masuk_kg: number
          nilai: number
          nota_id: number | null
          sisa_kg: number
          sisa_nilai: number
          sumber: string
          tanggal: string
        }
        Insert: {
          audit_id?: number | null
          barang_id: number
          id?: never
          keluar_kg?: number
          keterangan?: string | null
          masuk_kg?: number
          nilai: number
          nota_id?: number | null
          sisa_kg: number
          sisa_nilai: number
          sumber: string
          tanggal?: string
        }
        Update: {
          audit_id?: number | null
          barang_id?: number
          id?: never
          keluar_kg?: number
          keterangan?: string | null
          masuk_kg?: number
          nilai?: number
          nota_id?: number | null
          sisa_kg?: number
          sisa_nilai?: number
          sumber?: string
          tanggal?: string
        }
        Relationships: [
          {
            foreignKeyName: "mutasi_stok_audit_id_fkey"
            columns: ["audit_id"]
            isOneToOne: false
            referencedRelation: "audit"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mutasi_stok_barang_id_fkey"
            columns: ["barang_id"]
            isOneToOne: false
            referencedRelation: "barang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mutasi_stok_nota_id_fkey"
            columns: ["nota_id"]
            isOneToOne: false
            referencedRelation: "nota"
            referencedColumns: ["id"]
          },
        ]
      }
      nota: {
        Row: {
          alasan_batal: string | null
          belum_lunas: boolean
          belum_lunas_beli: boolean
          catatan: string | null
          client_id: string | null
          dibatalkan_pada: string | null
          diubah_oleh: string | null
          diubah_pada: string | null
          dibuat_oleh: string
          dibuat_pada: string
          dp: number
          dp_beli: number
          id: number
          jenis: string
          jumlah_ubah: number
          nomor: string
          pembayaran: string
          pembeli_id: number | null
          penjual_id: number | null
          potong_saldo: number
          potong_saldo_beli: number
          status: string
          tanggal: string
          total: number
          total_beli: number
          total_berat: number
          untung: number
        }
        Insert: {
          alasan_batal?: string | null
          belum_lunas?: boolean
          belum_lunas_beli?: boolean
          catatan?: string | null
          client_id?: string | null
          dibatalkan_pada?: string | null
          diubah_oleh?: string | null
          diubah_pada?: string | null
          dibuat_oleh: string
          dibuat_pada?: string
          dp?: number
          dp_beli?: number
          id?: never
          jenis: string
          jumlah_ubah?: number
          nomor: string
          pembayaran?: string
          pembeli_id?: number | null
          penjual_id?: number | null
          potong_saldo?: number
          potong_saldo_beli?: number
          status?: string
          tanggal?: string
          total?: number
          total_beli?: number
          total_berat?: number
          untung?: number
        }
        Update: {
          alasan_batal?: string | null
          belum_lunas?: boolean
          belum_lunas_beli?: boolean
          catatan?: string | null
          client_id?: string | null
          dibatalkan_pada?: string | null
          diubah_oleh?: string | null
          diubah_pada?: string | null
          dibuat_oleh?: string
          dibuat_pada?: string
          dp?: number
          dp_beli?: number
          id?: never
          jenis?: string
          jumlah_ubah?: number
          nomor?: string
          pembayaran?: string
          pembeli_id?: number | null
          penjual_id?: number | null
          potong_saldo?: number
          potong_saldo_beli?: number
          status?: string
          tanggal?: string
          total?: number
          total_beli?: number
          total_berat?: number
          untung?: number
        }
        Relationships: [
          {
            foreignKeyName: "nota_pembeli_id_fkey"
            columns: ["pembeli_id"]
            isOneToOne: false
            referencedRelation: "customer"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nota_penjual_id_fkey"
            columns: ["penjual_id"]
            isOneToOne: false
            referencedRelation: "customer"
            referencedColumns: ["id"]
          },
        ]
      }
      nota_item: {
        Row: {
          barang_id: number
          bersih_kg: number | null
          harga: number
          harga_beli: number | null
          hpp_keluar: number
          id: number
          jumlah: number
          jumlah_beli: number
          kotor_kg: number
          nota_id: number
          potongan_kg: number
          urut: number
        }
        Insert: {
          barang_id: number
          bersih_kg?: number | null
          harga: number
          harga_beli?: number | null
          hpp_keluar?: number
          id?: never
          jumlah: number
          jumlah_beli?: number
          kotor_kg: number
          nota_id: number
          potongan_kg?: number
          urut: number
        }
        Update: {
          barang_id?: number
          bersih_kg?: number | null
          harga?: number
          harga_beli?: number | null
          hpp_keluar?: number
          id?: never
          jumlah?: number
          jumlah_beli?: number
          kotor_kg?: number
          nota_id?: number
          potongan_kg?: number
          urut?: number
        }
        Relationships: [
          {
            foreignKeyName: "nota_item_barang_id_fkey"
            columns: ["barang_id"]
            isOneToOne: false
            referencedRelation: "barang"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nota_item_nota_id_fkey"
            columns: ["nota_id"]
            isOneToOne: false
            referencedRelation: "nota"
            referencedColumns: ["id"]
          },
        ]
      }
      nota_ubah: {
        Row: {
          diubah_oleh: string
          diubah_pada: string
          id: number
          ke: number
          nota_id: number
          sebelum: Json
        }
        Insert: {
          diubah_oleh: string
          diubah_pada?: string
          id?: never
          ke: number
          nota_id: number
          sebelum: Json
        }
        Update: {
          diubah_oleh?: string
          diubah_pada?: string
          id?: never
          ke?: number
          nota_id?: number
          sebelum?: Json
        }
        Relationships: [
          {
            foreignKeyName: "nota_ubah_nota_id_fkey"
            columns: ["nota_id"]
            isOneToOne: false
            referencedRelation: "nota"
            referencedColumns: ["id"]
          },
        ]
      }
      pelunasan: {
        Row: {
          dari_saldo: boolean
          dibuat_oleh: string
          dibuat_pada: string
          id: number
          jumlah: number
          keterangan: string | null
          nota_id: number
          pihak: string
          tanggal: string
        }
        Insert: {
          dari_saldo?: boolean
          dibuat_oleh: string
          dibuat_pada?: string
          id?: never
          jumlah: number
          keterangan?: string | null
          nota_id: number
          pihak: string
          tanggal?: string
        }
        Update: {
          dari_saldo?: boolean
          dibuat_oleh?: string
          dibuat_pada?: string
          id?: never
          jumlah?: number
          keterangan?: string | null
          nota_id?: number
          pihak?: string
          tanggal?: string
        }
        Relationships: [
          {
            foreignKeyName: "pelunasan_nota_id_fkey"
            columns: ["nota_id"]
            isOneToOne: false
            referencedRelation: "nota"
            referencedColumns: ["id"]
          },
        ]
      }
      saldo: {
        Row: {
          customer_id: number
          dibuat_oleh: string
          dibuat_pada: string
          id: number
          jenis: string
          jumlah: number
          keterangan: string | null
          pihak: string
          tanggal: string
        }
        Insert: {
          customer_id: number
          dibuat_oleh: string
          dibuat_pada?: string
          id?: never
          jenis: string
          jumlah: number
          keterangan?: string | null
          pihak: string
          tanggal: string
        }
        Update: {
          customer_id?: number
          dibuat_oleh?: string
          dibuat_pada?: string
          id?: never
          jenis?: string
          jumlah?: number
          keterangan?: string | null
          pihak?: string
          tanggal?: string
        }
        Relationships: [
          {
            foreignKeyName: "saldo_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customer"
            referencedColumns: ["id"]
          },
        ]
      }
      pengaturan: {
        Row: {
          alamat: string
          catatan_nota: string
          diubah_pada: string
          id: number
          kas_awal: number
          logo_url: string | null
          nama_usaha: string
          no_wa: string
          tanggal_mulai: string
        }
        Insert: {
          alamat?: string
          catatan_nota?: string
          diubah_pada?: string
          id?: number
          kas_awal?: number
          logo_url?: string | null
          nama_usaha?: string
          no_wa?: string
          tanggal_mulai?: string
        }
        Update: {
          alamat?: string
          catatan_nota?: string
          diubah_pada?: string
          id?: number
          kas_awal?: number
          logo_url?: string | null
          nama_usaha?: string
          no_wa?: string
          tanggal_mulai?: string
        }
        Relationships: []
      }
      pengguna: {
        Row: {
          aktif: boolean
          dibuat_pada: string
          email: string
          nama: string
          peran: string
        }
        Insert: {
          aktif?: boolean
          dibuat_pada?: string
          email: string
          nama: string
          peran: string
        }
        Update: {
          aktif?: boolean
          dibuat_pada?: string
          email?: string
          nama?: string
          peran?: string
        }
        Relationships: []
      }
      penomoran: {
        Row: {
          awalan: string
          jenis: string
          terakhir: number
        }
        Insert: {
          awalan: string
          jenis: string
          terakhir?: number
        }
        Update: {
          awalan?: string
          jenis?: string
          terakhir?: number
        }
        Relationships: []
      }
    }
    Views: {
      riwayat_saldo: {
        Row: {
          customer_id: number | null
          dibuat_oleh: string | null
          jumlah: number | null
          keterangan: string | null
          nomor: string | null
          nota_id: number | null
          perubahan: number | null
          pihak: string | null
          saldo_id: number | null
          sumber: string | null
          tanggal: string | null
          waktu: string | null
        }
        Relationships: []
      }
      saldo_customer: {
        Row: {
          customer_id: number | null
          customer_nama: string | null
          dipakai: number | null
          kembali: number | null
          masuk: number | null
          pihak: string | null
          saldo: number | null
          terakhir: string | null
        }
        Relationships: []
      }
      sisa_hutang_piutang: {
        Row: {
          arah: string | null
          customer_id: number | null
          customer_nama: string | null
          dibayar: number | null
          dibuat_oleh: string | null
          dibuat_pada: string | null
          id: number | null
          jumlah: number | null
          keterangan: string | null
          lewat_kas: boolean | null
          sisa: number | null
          tanggal: string | null
        }
        Relationships: []
      }
      sisa_nota: {
        Row: {
          customer_id: number | null
          customer_nama: string | null
          dilunasi: number | null
          dp: number | null
          jenis: string | null
          nomor: string | null
          nota_id: number | null
          pihak: string | null
          potong_saldo: number | null
          sisa: number | null
          tagihan: number | null
          tanggal: string | null
        }
        Relationships: []
      }
      sisi_nota: {
        Row: {
          customer_id: number | null
          dp: number | null
          jenis: string | null
          nota_id: number | null
          pihak: string | null
          potong: number | null
          sisa_awal: number | null
          tagihan: number | null
          tanggal: string | null
          tunai: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      awal_hari_jkt: { Args: { d: string }; Returns: string }
      bayar_hutang_piutang: { Args: { p: Json }; Returns: number }
      bayar_tunai: {
        Args: { p_belum: boolean; p_dp: number; p_potong: number; p_tagihan: number }
        Returns: number
      }
      batal_nota: {
        Args: { p_alasan: string; p_id: number }
        Returns: undefined
      }
      cari_atau_buat_customer: { Args: { p_nama: string }; Returns: number }
      cek_ubah_nota: {
        Args: { p_barang?: number[]; p_id: number }
        Returns: string | null
      }
      email_saya: { Args: never; Returns: string }
      foto_per_hari: { Args: never; Returns: Json }
      hapus_hutang_piutang: { Args: { p_id: number }; Returns: undefined }
      hapus_saldo: { Args: { p_id: number }; Returns: undefined }
      is_owner: { Args: never; Returns: boolean }
      is_staff: { Args: never; Returns: boolean }
      nomor_baru: { Args: { p_jenis: string }; Returns: string }
      pemakaian_penyimpanan: { Args: never; Returns: Json }
      ping: { Args: never; Returns: string }
      ringkasan_bulan: { Args: { p_bulan: string }; Returns: Json }
      set_saldo_awal: {
        Args: { p_barang_id: number; p_hpp: number; p_kg: number }
        Returns: undefined
      }
      simpan_audit: { Args: { p: Json }; Returns: number }
      simpan_hutang_piutang: { Args: { p: Json }; Returns: number }
      simpan_nota: { Args: { p: Json }; Returns: Json }
      simpan_pelunasan: { Args: { p: Json }; Returns: number }
      simpan_saldo: { Args: { p: Json }; Returns: number }
      ubah_nota: { Args: { p: Json }; Returns: Json }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

