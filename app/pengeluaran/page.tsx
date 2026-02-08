"use client"

import { useState, useCallback, useMemo } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { useExpenses, useActivityLogs } from "@/hooks/use-firebase"
import { useAuth } from "@/contexts/auth-context"
import { AuthGuard } from "@/components/auth-guard"
import { TableSkeleton } from "@/components/loading-skeleton"
import { formatRupiah, formatShortDate } from "@/lib/format"
import {
  TrendingDown,
  Plus,
  Pencil,
  Trash2,
  CheckCircle,
  XCircle,
  Clock,
  Eye,
  LogIn,
  User,
  Search,
} from "lucide-react"
import { toast } from "sonner"
import type { Expense } from "@/lib/types"

const statusConfig = {
  pending: { label: "Menunggu", variant: "secondary" as const, icon: Clock },
  approved: { label: "Disetujui", variant: "default" as const, icon: CheckCircle },
  rejected: { label: "Ditolak", variant: "destructive" as const, icon: XCircle },
}

const categories = [
  "Keperluan Kelas",
  "Kegiatan",
  "Kebersihan",
  "Perlengkapan",
  "Konsumsi",
  "Transportasi",
  "Lainnya",
]

export default function PengeluaranPage() {
  return (
    <AuthGuard title="Pengeluaran" description="Halaman ini hanya bisa diakses oleh admin">
      <PengeluaranContent />
    </AuthGuard>
  )
}

function PengeluaranContent() {
  const { expenses, loading, addExpense, updateExpense, deleteExpense } = useExpenses()
  const { addLog } = useActivityLogs()
  const { user, isSuperAdmin } = useAuth()
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isNoteDialogOpen, setIsNoteDialogOpen] = useState(false)
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [formData, setFormData] = useState({
    keterangan: "",
    kategori: "",
    jumlah: "",
    tanggal: new Date().toISOString().split("T")[0],
    catatan: "",
  })

  const totalApproved = useMemo(() =>
    expenses.filter((e) => e.status === "approved").reduce((sum, e) => sum + e.jumlah, 0),
    [expenses]
  )

  const filteredExpenses = useMemo(() =>
    expenses.filter(
      (expense) =>
        expense.keterangan.toLowerCase().includes(searchQuery.toLowerCase()) ||
        expense.kategori.toLowerCase().includes(searchQuery.toLowerCase()) ||
        expense.createdByName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        expense.catatan?.toLowerCase().includes(searchQuery.toLowerCase())
    ),
    [expenses, searchQuery]
  )

  const resetForm = useCallback(() => {
    setFormData({
      keterangan: "",
      kategori: "",
      jumlah: "",
      tanggal: new Date().toISOString().split("T")[0],
      catatan: "",
    })
  }, [])

  const handleAdd = useCallback(async () => {
    if (!user) {
      toast.error("Silakan login terlebih dahulu")
      return
    }
    if (!formData.keterangan || !formData.kategori || !formData.jumlah) {
      toast.error("Gagal menambah pengeluaran", {
        description: "Keterangan, kategori, dan jumlah wajib diisi",
      })
      return
    }
    if (isSubmitting) return
    setIsSubmitting(true)
    try {
      const expenseData: Parameters<typeof addExpense>[0] = {
        keterangan: formData.keterangan,
        kategori: formData.kategori,
        jumlah: parseInt(formData.jumlah),
        tanggal: new Date(formData.tanggal),
        status: "pending", // Always pending initially
        createdBy: user.id,
        createdByName: user.nama || user.email,
      }
      if (formData.catatan?.trim()) {
        expenseData.catatan = formData.catatan.trim()
      }
      await addExpense(expenseData)
      // Log activity
      await addLog({
        action: "tambah_pengeluaran",
        description: `Menambahkan pengeluaran "${formData.keterangan}" (${formData.kategori}) sebesar ${formatRupiah(parseInt(formData.jumlah))}`,
        userId: user.id,
        userName: user.nama || user.email,
        userRole: user.role,
        metadata: { keterangan: formData.keterangan, kategori: formData.kategori, jumlah: parseInt(formData.jumlah) },
      })
      toast.success("Berhasil!", {
        description: `Pengeluaran "${formData.keterangan}" sebesar ${formatRupiah(parseInt(formData.jumlah))} berhasil ditambahkan. Menunggu persetujuan superadmin.`,
      })
      resetForm()
      setIsAddDialogOpen(false)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Terjadi kesalahan saat menyimpan data"
      toast.error("Gagal menambah pengeluaran", {
        description: errorMessage,
      })
    } finally {
      setIsSubmitting(false)
    }
  }, [formData, isSubmitting, addExpense, resetForm, user, addLog])

  const handleEdit = useCallback(async () => {
    if (!selectedExpense || !formData.keterangan || !formData.kategori || !formData.jumlah) {
      toast.error("Gagal mengubah data", {
        description: "Keterangan, kategori, dan jumlah wajib diisi",
      })
      return
    }
    if (isSubmitting) return
    setIsSubmitting(true)
    try {
      const expenseData: Parameters<typeof updateExpense>[1] = {
        keterangan: formData.keterangan,
        kategori: formData.kategori,
        jumlah: parseInt(formData.jumlah),
        tanggal: new Date(formData.tanggal),
      }
      if (formData.catatan?.trim()) {
        expenseData.catatan = formData.catatan.trim()
      }
      await updateExpense(selectedExpense.id, expenseData)
      // Log activity
      if (user) {
        await addLog({
          action: "edit_pengeluaran",
          description: `Mengubah pengeluaran "${formData.keterangan}" (${formData.kategori}) sebesar ${formatRupiah(parseInt(formData.jumlah))}`,
          userId: user.id,
          userName: user.nama || user.email,
          userRole: user.role,
          metadata: { expenseId: selectedExpense.id, keterangan: formData.keterangan, kategori: formData.kategori, jumlah: parseInt(formData.jumlah) },
        })
      }
      toast.success("Berhasil!", {
        description: `Data pengeluaran "${formData.keterangan}" berhasil diperbarui`,
      })
      resetForm()
      setSelectedExpense(null)
      setIsEditDialogOpen(false)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Terjadi kesalahan saat memperbarui data"
      toast.error("Gagal mengubah data", {
        description: errorMessage,
      })
    } finally {
      setIsSubmitting(false)
    }
  }, [selectedExpense, formData, isSubmitting, updateExpense, resetForm, user, addLog])

  const handleDelete = useCallback(async () => {
    if (!selectedExpense) return
    if (isSubmitting) return
    setIsSubmitting(true)
    const expenseKeterangan = selectedExpense.keterangan
    const expenseJumlah = selectedExpense.jumlah
    try {
      await deleteExpense(selectedExpense.id)
      // Log activity
      if (user) {
        await addLog({
          action: "hapus_pengeluaran",
          description: `Menghapus pengeluaran "${expenseKeterangan}" sebesar ${formatRupiah(expenseJumlah)}`,
          userId: user.id,
          userName: user.nama || user.email,
          userRole: user.role,
          metadata: { expenseId: selectedExpense.id, keterangan: expenseKeterangan, jumlah: expenseJumlah },
        })
      }
      toast.success("Berhasil!", {
        description: `Data pengeluaran "${expenseKeterangan}" berhasil dihapus`,
      })
      setSelectedExpense(null)
      setIsDeleteDialogOpen(false)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Terjadi kesalahan saat menghapus data"
      toast.error("Gagal menghapus data", {
        description: errorMessage,
      })
    } finally {
      setIsSubmitting(false)
    }
  }, [selectedExpense, isSubmitting, deleteExpense, user, addLog])

  const handleApprove = useCallback(async (expense: Expense) => {
    if (!user || !isSuperAdmin) return
    try {
      await updateExpense(expense.id, {
        status: "approved",
        approvedBy: user.id,
        approvedByName: user.nama || user.email,
        approvedAt: new Date(),
      })
      // Log activity
      await addLog({
        action: "setujui_pengeluaran",
        description: `Menyetujui pengeluaran "${expense.keterangan}" sebesar ${formatRupiah(expense.jumlah)}`,
        userId: user.id,
        userName: user.nama || user.email,
        userRole: user.role,
        metadata: { expenseId: expense.id, keterangan: expense.keterangan, jumlah: expense.jumlah },
      })
      toast.success("Pengeluaran disetujui!")
    } catch (error) {
      toast.error("Gagal menyetujui pengeluaran")
    }
  }, [user, isSuperAdmin, updateExpense, addLog])

  const handleReject = useCallback(async (expense: Expense) => {
    if (!user || !isSuperAdmin) return
    try {
      await updateExpense(expense.id, {
        status: "rejected",
        approvedBy: user.id,
        approvedByName: user.nama || user.email,
        approvedAt: new Date(),
      })
      // Log activity
      await addLog({
        action: "tolak_pengeluaran",
        description: `Menolak pengeluaran "${expense.keterangan}" sebesar ${formatRupiah(expense.jumlah)}`,
        userId: user.id,
        userName: user.nama || user.email,
        userRole: user.role,
        metadata: { expenseId: expense.id, keterangan: expense.keterangan, jumlah: expense.jumlah },
      })
      toast.success("Pengeluaran ditolak")
    } catch (error) {
      toast.error("Gagal menolak pengeluaran")
    }
  }, [user, isSuperAdmin, updateExpense, addLog])

  const openEditDialog = useCallback((expense: Expense) => {
    setSelectedExpense(expense)
    setFormData({
      keterangan: expense.keterangan,
      kategori: expense.kategori,
      jumlah: expense.jumlah.toString(),
      tanggal: expense.tanggal.toISOString().split("T")[0],
      catatan: expense.catatan || "",
    })
    setIsEditDialogOpen(true)
  }, [])

  const openDeleteDialog = useCallback((expense: Expense) => {
    setSelectedExpense(expense)
    setIsDeleteDialogOpen(true)
  }, [])

  const openNoteDialog = useCallback((expense: Expense) => {
    setSelectedExpense(expense)
    setIsNoteDialogOpen(true)
  }, [])

  if (loading) {
    return <TableSkeleton rows={6} />
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Card className="flex-1">
          <CardHeader className="flex flex-row items-center gap-2 pb-2">
            <TrendingDown className="h-5 w-5 text-destructive" />
            <div>
              <CardTitle className="text-base">Total Pengeluaran Disetujui</CardTitle>
              <CardDescription className="text-2xl font-bold text-destructive">
                {formatRupiah(totalApproved)}
              </CardDescription>
            </div>
          </CardHeader>
        </Card>

        {user ? (
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Tambah Pengeluaran
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Tambah Pengeluaran Baru</DialogTitle>
                <DialogDescription>
                  Catat pengeluaran kas kelas. Status awal: Menunggu persetujuan.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="rounded-md bg-muted p-3">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <User className="h-4 w-4" />
                    <span>Dibuat oleh: <strong className="text-foreground">{user.nama || user.email}</strong></span>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="keterangan">Keterangan</Label>
                  <Input
                    id="keterangan"
                    placeholder="Contoh: Beli spidol, Fotokopi, dll"
                    value={formData.keterangan}
                    onChange={(e) => setFormData({ ...formData, keterangan: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="kategori">Kategori</Label>
                  <Select
                    value={formData.kategori}
                    onValueChange={(value) => setFormData({ ...formData, kategori: value })}
                  >
                    <SelectTrigger id="kategori">
                      <SelectValue placeholder="Pilih kategori" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="jumlah">Jumlah</Label>
                  <Input
                    id="jumlah"
                    type="number"
                    placeholder="Masukkan jumlah"
                    value={formData.jumlah}
                    onChange={(e) => setFormData({ ...formData, jumlah: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="tanggal">Tanggal</Label>
                  <Input
                    id="tanggal"
                    type="date"
                    value={formData.tanggal}
                    onChange={(e) => setFormData({ ...formData, tanggal: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="catatan">Catatan (Opsional)</Label>
                  <Textarea
                    id="catatan"
                    placeholder="Tambahkan catatan detail"
                    value={formData.catatan}
                    onChange={(e) => setFormData({ ...formData, catatan: e.target.value })}
                    rows={3}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsAddDialogOpen(false)} disabled={isSubmitting}>
                  Batal
                </Button>
                <Button onClick={handleAdd} disabled={isSubmitting}>
                  {isSubmitting ? "Menyimpan..." : "Simpan"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        ) : (
          <div className="flex items-center gap-2 rounded-md border border-dashed p-3 text-muted-foreground">
            <LogIn className="h-4 w-4" />
            <span className="text-sm">Login untuk menambah pengeluaran</span>
          </div>
        )}
      </div>

      {/* Search Input */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Cari pengeluaran..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Expense Table */}
      <Card>
        <CardHeader>
          <CardTitle>Daftar Pengeluaran</CardTitle>
          <CardDescription>Semua pengeluaran kas kelas</CardDescription>
        </CardHeader>
        <CardContent>
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Keterangan</TableHead>
                  <TableHead>Kategori</TableHead>
                  <TableHead>Jumlah</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Dibuat Oleh</TableHead>
                  <TableHead>Disetujui Oleh</TableHead>
                  <TableHead className="w-36 text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredExpenses.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center text-muted-foreground">
                      {searchQuery ? "Tidak ada pengeluaran yang cocok" : "Belum ada data pengeluaran"}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredExpenses.map((expense) => {
                    const StatusIcon = statusConfig[expense.status].icon
                    const canEdit = user && (user.id === expense.createdBy || isSuperAdmin) && expense.status === "pending"
                    const canDelete = user && (user.id === expense.createdBy || isSuperAdmin)
                    
                    return (
                      <TableRow key={expense.id}>
                        <TableCell>{formatShortDate(expense.tanggal)}</TableCell>
                        <TableCell className="font-medium text-foreground">
                          {expense.keterangan}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{expense.kategori}</Badge>
                        </TableCell>
                        <TableCell className="font-semibold text-destructive">
                          {formatRupiah(expense.jumlah)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={statusConfig[expense.status].variant}>
                            <StatusIcon className="mr-1 h-3 w-3" />
                            {statusConfig[expense.status].label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {expense.createdByName || expense.createdBy || "-"}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {expense.approvedByName || expense.approvedBy || "-"}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            {isSuperAdmin && expense.status === "pending" && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleApprove(expense)}
                                  className="text-chart-2 hover:text-chart-2"
                                >
                                  <CheckCircle className="h-4 w-4" />
                                  <span className="sr-only">Setujui</span>
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleReject(expense)}
                                  className="text-destructive hover:text-destructive"
                                >
                                  <XCircle className="h-4 w-4" />
                                  <span className="sr-only">Tolak</span>
                                </Button>
                              </>
                            )}
                            {expense.catatan && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => openNoteDialog(expense)}
                              >
                                <Eye className="h-4 w-4" />
                                <span className="sr-only">Lihat Catatan</span>
                              </Button>
                            )}
                            {canEdit && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => openEditDialog(expense)}
                              >
                                <Pencil className="h-4 w-4" />
                                <span className="sr-only">Edit</span>
                              </Button>
                            )}
                            {canDelete && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => openDeleteDialog(expense)}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                                <span className="sr-only">Hapus</span>
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {filteredExpenses.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">
                {searchQuery ? "Tidak ada pengeluaran yang cocok" : "Belum ada data pengeluaran"}
              </p>
            ) : (
              filteredExpenses.map((expense) => {
                const StatusIcon = statusConfig[expense.status].icon
                const canEdit = user && (user.id === expense.createdBy || isSuperAdmin) && expense.status === "pending"
                const canDelete = user && (user.id === expense.createdBy || isSuperAdmin)
                
                return (
                  <div key={expense.id} className="rounded-lg border border-border p-3">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <p className="font-medium text-foreground">{expense.keterangan}</p>
                        <p className="text-lg font-semibold text-destructive">{formatRupiah(expense.jumlah)}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <Badge variant="outline" className="text-xs">{expense.kategori}</Badge>
                          <span className="text-xs text-muted-foreground">{formatShortDate(expense.tanggal)}</span>
                        </div>
                        {expense.createdByName && (
                          <p className="mt-1 text-xs text-muted-foreground">Oleh: {expense.createdByName}</p>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <Badge variant={statusConfig[expense.status].variant}>
                          <StatusIcon className="mr-1 h-3 w-3" />
                          {statusConfig[expense.status].label}
                        </Badge>
                        <div className="flex gap-1">
                          {isSuperAdmin && expense.status === "pending" && (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-chart-2"
                                onClick={() => handleApprove(expense)}
                              >
                                <CheckCircle className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive"
                                onClick={() => handleReject(expense)}
                              >
                                <XCircle className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                          {expense.catatan && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => openNoteDialog(expense)}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          )}
                          {canEdit && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => openEditDialog(expense)}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                          )}
                          {canDelete && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => openDeleteDialog(expense)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                    {expense.catatan && (
                      <p className="mt-2 text-xs text-muted-foreground line-clamp-2">{expense.catatan}</p>
                    )}
                  </div>
                )
              })
            )}
          </div>
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Pengeluaran</DialogTitle>
            <DialogDescription>Ubah data pengeluaran yang dipilih</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-keterangan">Keterangan</Label>
              <Input
                id="edit-keterangan"
                value={formData.keterangan}
                onChange={(e) => setFormData({ ...formData, keterangan: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-kategori">Kategori</Label>
              <Select
                value={formData.kategori}
                onValueChange={(value) => setFormData({ ...formData, kategori: value })}
              >
                <SelectTrigger id="edit-kategori">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-jumlah">Jumlah</Label>
              <Input
                id="edit-jumlah"
                type="number"
                value={formData.jumlah}
                onChange={(e) => setFormData({ ...formData, jumlah: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-tanggal">Tanggal</Label>
              <Input
                id="edit-tanggal"
                type="date"
                value={formData.tanggal}
                onChange={(e) => setFormData({ ...formData, tanggal: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-catatan">Catatan (Opsional)</Label>
              <Textarea
                id="edit-catatan"
                value={formData.catatan}
                onChange={(e) => setFormData({ ...formData, catatan: e.target.value })}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)} disabled={isSubmitting}>
              Batal
            </Button>
            <Button onClick={handleEdit} disabled={isSubmitting}>
              {isSubmitting ? "Menyimpan..." : "Simpan Perubahan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Note Dialog */}
      <Dialog open={isNoteDialogOpen} onOpenChange={setIsNoteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Catatan Pengeluaran</DialogTitle>
            <DialogDescription>{selectedExpense?.keterangan}</DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-muted-foreground whitespace-pre-wrap">
              {selectedExpense?.catatan || "Tidak ada catatan"}
            </p>
          </div>
          <DialogFooter>
            <Button onClick={() => setIsNoteDialogOpen(false)}>Tutup</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Pengeluaran?</AlertDialogTitle>
            <AlertDialogDescription>
              Apakah Anda yakin ingin menghapus pengeluaran{" "}
              <span className="font-semibold">{selectedExpense?.keterangan}</span>?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
