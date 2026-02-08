export type UserRole = "admin" | "superadmin"

export interface User {
  id: string
  email: string
  nama: string
  role: UserRole
  createdAt: Date
  lastLogin?: Date
}

export interface Student {
  id: string
  nis: string
  nama: string
  noTelpon: string
  createdAt: Date
}

export interface Payment {
  id: string
  studentId: string
  studentName: string
  studentNis: string
  nominal: number
  tanggal: Date
  metode: "tunai" | "qris"
  catatan?: string
  buktiPembayaran?: string
  midtransOrderId?: string
  midtransTransactionId?: string
  mingguKe: number
  bulan: number
  tahun: number
  createdAt: Date
}

export interface Income {
  id: string
  sumber: string
  nominal: number
  tanggal: Date
  status: "pending" | "verified" | "rejected"
  catatan?: string
  createdBy: string
  createdByName: string
  verifiedBy?: string
  verifiedByName?: string
  verifiedAt?: Date
  createdAt: Date
}

export interface Expense {
  id: string
  keterangan: string
  kategori: string
  jumlah: number
  tanggal: Date
  catatan?: string
  status: "pending" | "approved" | "rejected"
  createdBy: string
  createdByName: string
  approvedBy?: string
  approvedByName?: string
  approvedAt?: Date
  createdAt: Date
}

export interface WeeklyPaymentStatus {
  minggu1: boolean
  minggu2: boolean
  minggu3: boolean
  minggu4: boolean
}

export interface StudentPaymentSummary {
  studentId: string
  studentName: string
  studentNis: string
  noTelpon: string
  totalPaidThisMonth: number
  weeksCovered: number
  weeklyStatus: WeeklyPaymentStatus
  lastPaymentDate?: Date
  paidUntilWeek: number
  shortage: number
  status: "lunas" | "belum_lunas"
}

export type ActivityAction =
  | "tambah_siswa"
  | "edit_siswa"
  | "hapus_siswa"
  | "tambah_pembayaran"
  | "tambah_pemasukan"
  | "edit_pemasukan"
  | "hapus_pemasukan"
  | "verifikasi_pemasukan"
  | "tolak_pemasukan"
  | "tambah_pengeluaran"
  | "edit_pengeluaran"
  | "hapus_pengeluaran"
  | "setujui_pengeluaran"
  | "tolak_pengeluaran"
  | "login"
  | "logout"

export interface ActivityLog {
  id: string
  action: ActivityAction
  description: string
  userId: string
  userName: string
  userRole: UserRole
  metadata?: Record<string, unknown>
  createdAt: Date
}
