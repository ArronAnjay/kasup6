"use client"

import React, { useState, useMemo, useEffect, useRef } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { useStudents, usePayments, useActivityLogs, useDashboardStats } from "@/hooks/use-firebase"
import { useAuth } from "@/contexts/auth-context"
import { FormSkeleton } from "@/components/loading-skeleton"
import { formatRupiah, formatShortDate, getMonthName, getCurrentWeek } from "@/lib/format"
import { Wallet, QrCode, Banknote, History, LogIn, Lock, Loader2, CheckCircle, XCircle, Clock, ChevronsUpDown, Check } from "lucide-react"
import { toast } from "sonner"
import { QRCodeSVG } from "qrcode.react"

interface QrisTransaction {
  orderId: string
  transactionId: string
  qrCodeUrl: string | null
  qrString: string | null
  grossAmount: string
  transactionStatus: string
  expiryTime?: string
  createdAt?: string
}

export default function PembayaranPage() {
  const { students, loading: loadingStudents } = useStudents()
  const { payments, loading: loadingPayments, addPayment } = usePayments()
  const { addLog } = useActivityLogs()
  const { balance } = useDashboardStats()
  const { user } = useAuth()
  const [selectedStudent, setSelectedStudent] = useState("")
  const [studentComboboxOpen, setStudentComboboxOpen] = useState(false)
  const [nominal, setNominal] = useState("")
  // Default to QRIS if not logged in, tunai if logged in
  const [metode, setMetode] = useState<"tunai" | "qris">("qris")
  const [catatan, setCatatan] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [buktiPembayaran, setBuktiPembayaran] = useState("")
  const [buktiPreview, setBuktiPreview] = useState("")
  const [isUploading, setIsUploading] = useState(false)
  
  // Midtrans QRIS states
  const [qrisTransaction, setQrisTransaction] = useState<QrisTransaction | null>(null)
  const [isGeneratingQris, setIsGeneratingQris] = useState(false)
  const [paymentStatus, setPaymentStatus] = useState<"idle" | "pending" | "success" | "expired" | "error">("idle")
  const statusCheckIntervalRef = useRef<NodeJS.Timeout | null>(null)

  const now = new Date()
  const currentMonth = now.getMonth() + 1
  const currentYear = now.getFullYear()
  
  // Cleanup interval on unmount
  useEffect(() => {
    return () => {
      if (statusCheckIntervalRef.current) {
        clearInterval(statusCheckIntervalRef.current)
      }
    }
  }, [])

  const recentPayments = useMemo(() => payments.slice(0, 10), [payments])

  // Send WhatsApp notification
  const sendWhatsAppNotification = async (data: {
    studentName: string
    studentNis: string
    nominal: number
    metode: "tunai" | "qris"
    catatan?: string
    orderId?: string
  }) => {
    try {
      await fetch("/api/whatsapp/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          saldoKas: balance + data.nominal,
        }),
      })
    } catch (error) {
      // Silently fail - don't interrupt payment flow
      console.error("Failed to send WhatsApp notification:", error)
    }
  }

  // Generate QRIS from Midtrans
  const generateQris = async () => {
    if (!selectedStudent || !nominal || parseInt(nominal) < 5000) {
      toast.error("Data tidak lengkap", {
        description: "Pilih siswa dan masukkan nominal minimal Rp 5.000",
      })
      return
    }

    const student = students.find((s) => s.id === selectedStudent)
    if (!student) {
      toast.error("Siswa tidak ditemukan")
      return
    }

    setIsGeneratingQris(true)
    setPaymentStatus("idle")
    setQrisTransaction(null)

    try {
      const orderId = `KAS-${student.nis}-${Date.now()}`
      
      const response = await fetch("/api/qris/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          orderId,
          amount: parseInt(nominal),
          studentName: student.nama,
          studentNis: student.nis,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Gagal membuat QRIS")
      }

      setQrisTransaction(data)
      setPaymentStatus("pending")

      // Start checking payment status every 5 seconds
      startStatusCheck(data.transactionId)

      toast.success("QRIS berhasil dibuat", {
        description: "Silakan scan QR code untuk membayar",
      })
    } catch (error) {
      console.error("Error generating QRIS:", error)
      setPaymentStatus("error")
      const errorMessage = error instanceof Error ? error.message : "Terjadi kesalahan"
      toast.error("Gagal membuat QRIS", {
        description: errorMessage,
      })
    } finally {
      setIsGeneratingQris(false)
    }
  }

  // Check payment status - only updates paymentStatus, not qrisTransaction
  const checkPaymentStatus = async (transactionId: string) => {
    try {
      const response = await fetch(`/api/qris/status?transactionId=${transactionId}`)
      const data = await response.json()

      if (!response.ok) {
        console.error("Status check error:", data.error)
        return
      }

      const status = data.transactionStatus || data.status
      
      if (status === "settlement" || status === "paid" || status === "PAID") {
        setPaymentStatus("success")
        stopStatusCheck()
        
        // Auto save payment
        const student = students.find((s) => s.id === selectedStudent)
        if (student) {
          await savePayment(student)
        }
      } else if (status === "expire" || status === "expired" || status === "cancel" || status === "deny" || status === "EXPIRED") {
        setPaymentStatus("expired")
        stopStatusCheck()
        toast.error("Pembayaran dibatalkan atau kadaluarsa", {
          description: "Silakan buat QRIS baru untuk melanjutkan pembayaran",
        })
      }
      // For pending status, do nothing - keep showing the QR code
    } catch (error) {
      console.error("Error checking status:", error)
      // Don't update state on error to keep QR code visible
    }
  }

  // Start polling for payment status
  const startStatusCheck = (transactionId: string) => {
    stopStatusCheck() // Clear any existing interval
    
    statusCheckIntervalRef.current = setInterval(() => {
      checkPaymentStatus(transactionId)
    }, 5000) // Check every 5 seconds
  }

  // Stop polling
  const stopStatusCheck = () => {
    if (statusCheckIntervalRef.current) {
      clearInterval(statusCheckIntervalRef.current)
      statusCheckIntervalRef.current = null
    }
  }

  // Save payment to database
  const savePayment = async (student: { id: string; nama: string; nis: string }) => {
    try {
      const paymentData: Parameters<typeof addPayment>[0] = {
        studentId: student.id,
        studentName: student.nama,
        studentNis: student.nis,
        nominal: parseInt(nominal),
        tanggal: new Date(),
        metode: "qris",
      }
      if (catatan.trim()) {
        paymentData.catatan = catatan.trim()
      }
      if (qrisTransaction?.orderId) {
        paymentData.midtransOrderId = qrisTransaction.orderId
      }

      await addPayment(paymentData)

      // Send WhatsApp notification
      sendWhatsAppNotification({
        studentName: student.nama,
        studentNis: student.nis,
        nominal: parseInt(nominal),
        metode: "qris",
        catatan: catatan.trim() || undefined,
        orderId: qrisTransaction?.orderId,
      })

      // Log activity
      if (user) {
        await addLog({
          action: "tambah_pembayaran",
          description: `Pembayaran QRIS ${formatRupiah(parseInt(nominal))} dari ${student.nama} berhasil`,
          userId: user.id,
          userName: user.nama || user.email,
          userRole: user.role,
          metadata: { studentName: student.nama, nominal: parseInt(nominal), metode: "qris", orderId: qrisTransaction?.orderId },
        })
      }

      toast.success("Pembayaran berhasil!", {
        description: `Pembayaran ${formatRupiah(parseInt(nominal))} dari ${student.nama} telah tercatat`,
      })

      // Reset form
      resetForm()
    } catch (error) {
      console.error("Error saving payment:", error)
      toast.error("Gagal menyimpan pembayaran", {
        description: "Pembayaran berhasil tapi gagal tercatat. Hubungi admin.",
      })
    }
  }

  // Reset form
  const resetForm = () => {
    setSelectedStudent("")
    setNominal("")
    setMetode("qris")
    setCatatan("")
    setQrisTransaction(null)
    setPaymentStatus("idle")
    stopStatusCheck()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedStudent) {
      toast.error("Gagal menyimpan pembayaran", {
        description: "Silakan pilih siswa terlebih dahulu",
      })
      return
    }
    if (!nominal || parseInt(nominal) < 5000) {
      toast.error("Gagal menyimpan pembayaran", {
        description: "Nominal pembayaran minimal Rp 5.000",
      })
      return
    }

    const student = students.find((s) => s.id === selectedStudent)
    if (!student) {
      toast.error("Gagal menyimpan pembayaran", {
        description: "Siswa tidak ditemukan",
      })
      return
    }

    setIsSubmitting(true)
    try {
      const paymentData: Parameters<typeof addPayment>[0] = {
        studentId: student.id,
        studentName: student.nama,
        studentNis: student.nis,
        nominal: parseInt(nominal),
        tanggal: new Date(),
        metode,
      }
      if (catatan.trim()) {
        paymentData.catatan = catatan.trim()
      }
      if (buktiPembayaran) {
        paymentData.buktiPembayaran = buktiPembayaran
      }
      await addPayment(paymentData)

      // Send WhatsApp notification
      sendWhatsAppNotification({
        studentName: student.nama,
        studentNis: student.nis,
        nominal: parseInt(nominal),
        metode,
        catatan: catatan.trim() || undefined,
      })

      // Log activity
      if (user) {
        await addLog({
          action: "tambah_pembayaran",
          description: `Mencatat pembayaran kas ${formatRupiah(parseInt(nominal))} dari ${student.nama} (${metode})`,
          userId: user.id,
          userName: user.nama || user.email,
          userRole: user.role,
          metadata: { studentName: student.nama, nominal: parseInt(nominal), metode },
        })
      }
      toast.success("Berhasil!", {
        description: `Pembayaran ${formatRupiah(parseInt(nominal))} dari ${student.nama} berhasil disimpan`,
      })
      // Reset form
      setSelectedStudent("")
      setNominal("")
      setMetode("tunai")
      setCatatan("")
      setBuktiPembayaran("")
      setBuktiPreview("")
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Terjadi kesalahan saat menyimpan pembayaran"
      toast.error("Gagal menyimpan pembayaran", {
        description: errorMessage,
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Show preview immediately
    const reader = new FileReader()
    reader.onloadend = () => {
      setBuktiPreview(reader.result as string)
    }
    reader.readAsDataURL(file)

    // Upload to Cloudinary
    setIsUploading(true)
    try {
      // Get Cloudinary config from API
      const configResponse = await fetch("/api/upload")
      const config = await configResponse.json()

      if (!configResponse.ok) {
        throw new Error(config.error || "Failed to get upload config")
      }

      // Upload directly to Cloudinary (client-side unsigned upload)
      const formData = new FormData()
      formData.append("file", file)
      formData.append("upload_preset", config.uploadPreset)

      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`,
        {
          method: "POST",
          body: formData,
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error?.message || "Upload failed")
      }

      setBuktiPembayaran(data.secure_url)
      toast.success("Berhasil!", {
        description: "Bukti pembayaran berhasil diupload",
      })
    } catch (error) {
      console.error("Upload error:", error)
      setBuktiPreview("")
      setBuktiPembayaran("")
      const errorMessage = error instanceof Error ? error.message : "Terjadi kesalahan saat upload"
      toast.error("Gagal upload bukti", {
        description: errorMessage,
      })
    } finally {
      setIsUploading(false)
    }
  }

  if (loadingStudents || loadingPayments) {
    return <FormSkeleton />
  }

  return (
    <div className="grid gap-4 md:gap-6 lg:grid-cols-2">
      {/* Payment Form */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-primary" />
            <div>
              <CardTitle>Form Pembayaran</CardTitle>
              <CardDescription>
                {getMonthName(currentMonth)} {currentYear} - Minggu ke-{getCurrentWeek()}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="student">Pilih Siswa</Label>
              <Popover open={studentComboboxOpen} onOpenChange={setStudentComboboxOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={studentComboboxOpen}
                    className="w-full justify-between bg-transparent font-normal"
                  >
                    {selectedStudent
                      ? students.find((s) => s.id === selectedStudent)?.nama + " (" + students.find((s) => s.id === selectedStudent)?.nis + ")"
                      : "Cari atau pilih siswa..."}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
                  <Command>
                    <CommandInput placeholder="Ketik nama atau NIS siswa..." />
                    <CommandList>
                      <CommandEmpty>Siswa tidak ditemukan.</CommandEmpty>
                      <CommandGroup>
                        {students.map((student) => (
                          <CommandItem
                            key={student.id}
                            value={`${student.nama} ${student.nis}`}
                            onSelect={() => {
                              setSelectedStudent(student.id)
                              setStudentComboboxOpen(false)
                            }}
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                selectedStudent === student.id ? "opacity-100" : "opacity-0"
                              )}
                            />
                            <div className="flex flex-col">
                              <span>{student.nama}</span>
                              <span className="text-xs text-muted-foreground">NIS: {student.nis}</span>
                            </div>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label htmlFor="nominal">Nominal Pembayaran</Label>
              <Input
                id="nominal"
                type="number"
                placeholder="Masukkan nominal (min. Rp 5.000)"
                value={nominal}
                onChange={(e) => setNominal(e.target.value)}
                min={5000}
                step={1000}
              />
              <p className="text-xs text-muted-foreground">
                Wajib bayar per minggu: {formatRupiah(5000)}
              </p>
            </div>

            <div className="space-y-2">
              <Label>Metode Pembayaran</Label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={metode === "tunai" ? "default" : "outline"}
                  className="flex-1 bg-transparent"
                  onClick={() => user && setMetode("tunai")}
                  disabled={!user}
                  title={!user ? "Login untuk pembayaran tunai" : ""}
                >
                  <Banknote className="mr-2 h-4 w-4" />
                  Tunai
                  {!user && <Lock className="ml-2 h-3 w-3" />}
                </Button>
                <Button
                  type="button"
                  variant={metode === "qris" ? "default" : "outline"}
                  className="flex-1 bg-transparent"
                  onClick={() => setMetode("qris")}
                >
                  <QrCode className="mr-2 h-4 w-4" />
                  QRIS
                </Button>
              </div>
              {!user && (
                <p className="text-xs text-muted-foreground">
                  * Pembayaran tunai memerlukan login. QRIS bisa diakses tanpa login.
                </p>
              )}
            </div>

            {/* Tunai requires login */}
            {metode === "tunai" && !user && (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-8 text-center">
                <div className="mb-3 rounded-full bg-muted p-3">
                  <Lock className="h-6 w-6 text-muted-foreground" />
                </div>
                <h4 className="mb-1 font-semibold text-foreground">Login Diperlukan</h4>
                <p className="mb-3 text-sm text-muted-foreground">
                  Pembayaran tunai hanya bisa dilakukan oleh admin
                </p>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <LogIn className="h-3 w-3" />
                  <span>Klik tombol Login di pojok kanan atas</span>
                </div>
              </div>
            )}

            {metode === "qris" && (
              <div className="space-y-4">
                {/* QRIS Generation Button */}
                {paymentStatus === "idle" && !qrisTransaction && (
                  <Button
                    type="button"
                    onClick={generateQris}
                    disabled={isGeneratingQris || !selectedStudent || !nominal || parseInt(nominal) < 5000}
                    className="w-full"
                  >
                    {isGeneratingQris ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Membuat QRIS...
                      </>
                    ) : (
                      <>
                        <QrCode className="mr-2 h-4 w-4" />
                        Buat QRIS
                      </>
                    )}
                  </Button>
                )}

                {/* QRIS Display */}
                {qrisTransaction && paymentStatus !== "success" && (
                  <div className="space-y-4">
                    <div className="flex justify-center rounded-lg border border-border bg-white p-4">
                      <div className="text-center">
                        {/* Prioritize qrString for reliable rendering */}
                        {qrisTransaction.qrString ? (
                          <QRCodeSVG
                            value={qrisTransaction.qrString}
                            size={192}
                            level="H"
                            includeMargin
                            className="mx-auto"
                          />
                        ) : (
                          <div className="flex h-48 w-48 items-center justify-center bg-muted">
                            <p className="text-sm text-muted-foreground">QR tidak tersedia</p>
                          </div>
                        )}
                        
                        <div className="mt-3 space-y-1">
                          <p className="text-lg font-bold text-foreground">
                            {formatRupiah(parseInt(qrisTransaction.grossAmount))}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            ID: {qrisTransaction.transactionId}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Payment Status Indicator */}
                    <div className="rounded-lg border border-border p-3">
                      {paymentStatus === "pending" && (
                        <div className="flex items-center justify-center gap-2 text-amber-600">
                          <Clock className="h-5 w-5 animate-pulse" />
                          <span className="text-sm font-medium">Menunggu pembayaran...</span>
                        </div>
                      )}
                      {paymentStatus === "expired" && (
                        <div className="flex items-center justify-center gap-2 text-destructive">
                          <XCircle className="h-5 w-5" />
                          <span className="text-sm font-medium">QRIS kadaluarsa atau dibatalkan</span>
                        </div>
                      )}
                      {paymentStatus === "error" && (
                        <div className="flex items-center justify-center gap-2 text-destructive">
                          <XCircle className="h-5 w-5" />
                          <span className="text-sm font-medium">Terjadi kesalahan</span>
                        </div>
                      )}
                    </div>

                    {/* Retry Button for expired/error */}
                    {(paymentStatus === "expired" || paymentStatus === "error") && (
                      <Button
                        type="button"
                        onClick={generateQris}
                        disabled={isGeneratingQris}
                        variant="outline"
                        className="w-full bg-transparent"
                      >
                        <QrCode className="mr-2 h-4 w-4" />
                        Buat QRIS Baru
                      </Button>
                    )}

                    <p className="text-center text-xs text-muted-foreground">
                      Scan QR code menggunakan aplikasi e-wallet (GoPay, OVO, Dana, dll)
                    </p>
                  </div>
                )}

                {/* Success State */}
                {paymentStatus === "success" && (
                  <div className="flex flex-col items-center justify-center rounded-lg border border-chart-2 bg-chart-2/10 py-8">
                    <CheckCircle className="mb-3 h-12 w-12 text-chart-2" />
                    <h4 className="mb-1 text-lg font-semibold text-foreground">Pembayaran Berhasil!</h4>
                    <p className="text-sm text-muted-foreground">
                      Transaksi telah tercatat secara otomatis
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="catatan">Catatan (Opsional)</Label>
              <Textarea
                id="catatan"
                placeholder="Tambahkan catatan jika perlu"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                rows={2}
              />
            </div>

            {/* Submit Button - Only for Tunai method */}
            {metode === "tunai" && user && (
              <Button 
                type="submit" 
                className="w-full" 
                disabled={
                  isSubmitting || 
                  !selectedStudent || 
                  !nominal
                }
              >
                {isSubmitting ? "Menyimpan..." : "Simpan Pembayaran Tunai"}
              </Button>
            )}
            
            {/* Info text for QRIS */}
            {metode === "qris" && paymentStatus === "idle" && !qrisTransaction && (
              <p className="text-center text-xs text-muted-foreground">
                Klik tombol "Buat QRIS" untuk memulai pembayaran
              </p>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Payment History */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-primary" />
            <div>
              <CardTitle>Riwayat Pembayaran</CardTitle>
              <CardDescription>10 pembayaran terakhir</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {/* Desktop Table */}
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Nama</TableHead>
                  <TableHead>Nominal</TableHead>
                  <TableHead>Metode</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentPayments.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground">
                      Belum ada pembayaran
                    </TableCell>
                  </TableRow>
                ) : (
                  recentPayments.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell className="text-sm">
                        {formatShortDate(payment.tanggal)}
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium text-foreground">{payment.studentName}</p>
                          <p className="text-xs text-muted-foreground">{payment.studentNis}</p>
                        </div>
                      </TableCell>
                      <TableCell className="font-semibold text-chart-2">
                        {formatRupiah(payment.nominal)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={payment.metode === "tunai" ? "secondary" : "default"}>
                          {payment.metode === "tunai" ? "Tunai" : "QRIS"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {recentPayments.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">Belum ada pembayaran</p>
            ) : (
              recentPayments.map((payment) => (
                <div key={payment.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                  <div className="flex-1">
                    <p className="font-medium text-foreground">{payment.studentName}</p>
                    <p className="text-xs text-muted-foreground">{payment.studentNis}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{formatShortDate(payment.tanggal)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-chart-2">{formatRupiah(payment.nominal)}</p>
                    <Badge variant={payment.metode === "tunai" ? "secondary" : "default"} className="mt-1">
                      {payment.metode === "tunai" ? "Tunai" : "QRIS"}
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
