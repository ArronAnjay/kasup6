"use client"

import { useState, useCallback, useMemo } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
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
import { useIncome, useActivityLogs } from "@/hooks/use-firebase"
import { useAuth } from "@/contexts/auth-context"
import { AuthGuard } from "@/components/auth-guard"
import { TableSkeleton } from "@/components/loading-skeleton"
import { formatRupiah, formatShortDate } from "@/lib/format"
import { TrendingUp, Plus, Pencil, Trash2, CheckCircle, XCircle, Clock, LogIn, User, Search } from "lucide-react"
import { toast } from "sonner"
import type { Income } from "@/lib/types"

const statusConfig = {
  pending: { label: "Menunggu", variant: "secondary" as const, icon: Clock },
  verified: { label: "Terverifikasi", variant: "default" as const, icon: CheckCircle },
  rejected: { label: "Ditolak", variant: "destructive" as const, icon: XCircle },
}

function PemasukanContent() {
  const { incomes, loading, addIncome, updateIncome, deleteIncome } = useIncome()
  const { addLog } = useActivityLogs()
  const { user, isSuperAdmin } = useAuth()
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [selectedIncome, setSelectedIncome] = useState<Income | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [formData, setFormData] = useState({
    sumber: "",
    nominal: "",
    tanggal: new Date().toISOString().split("T")[0],
    catatan: "",
  })

  const totalVerified = useMemo(() => 
    incomes.filter((i) => i.status === "verified").reduce((sum, i) => sum + i.nominal, 0),
    [incomes]
  )

  const filteredIncomes = useMemo(() =>
    incomes.filter(
      (income) =>
        income.sumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        income.createdByName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        income.catatan?.toLowerCase().includes(searchQuery.toLowerCase())
    ),
    [incomes, searchQuery]
  )

  const resetForm = useCallback(() => {
    setFormData({
      sumber: "",
      nominal: "",
      tanggal: new Date().toISOString().split("T")[0],
      catatan: "",
    })
  }, [])

  const handleAdd = useCallback(async () => {
    if (!user) {
      toast.error("Silakan login terlebih dahulu")
      return
    }
    if (!formData.sumber || !formData.nominal) {
      toast.error("Gagal menambah pemasukan", {
        description: "Sumber dan nominal wajib diisi",
      })
      return
    }
    if (isSubmitting) return
    setIsSubmitting(true)
    try {
      const incomeData: Parameters<typeof addIncome>[0] = {
        sumber: formData.sumber,
        nominal: parseInt(formData.nominal),
        tanggal: new Date(formData.tanggal),
        status: "pending", // Always pending initially
        createdBy: user.id,
        createdByName: user.nama || user.email,
      }
      if (formData.catatan?.trim()) {
        incomeData.catatan = formData.catatan.trim()
      }
      await addIncome(incomeData)
      // Log activity
      await addLog({
        action: "tambah_pemasukan",
        description: `Menambahkan pemasukan dari ${formData.sumber} sebesar ${formatRupiah(parseInt(formData.nominal))}`,
        userId: user.id,
        userName: user.nama || user.email,
        userRole: user.role,
        metadata: { sumber: formData.sumber, nominal: parseInt(formData.nominal) },
      })
      toast.success("Berhasil!", {
        description: `Pemasukan dari ${formData.sumber} sebesar ${formatRupiah(parseInt(formData.nominal))} berhasil ditambahkan. Menunggu verifikasi superadmin.`,
      })
      resetForm()
      setIsAddDialogOpen(false)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Terjadi kesalahan saat menyimpan data"
      toast.error("Gagal menambah pemasukan", {
        description: errorMessage,
      })
    } finally {
      setIsSubmitting(false)
    }
  }, [formData, isSubmitting, addIncome, resetForm, user, addLog])

  const handleEdit = useCallback(async () => {
    if (!selectedIncome || !formData.sumber || !formData.nominal) {
      toast.error("Gagal mengubah data", {
        description: "Sumber dan nominal wajib diisi",
      })
      return
    }
    if (isSubmitting) return
    setIsSubmitting(true)
    try {
      const incomeData: Parameters<typeof updateIncome>[1] = {
        sumber: formData.sumber,
        nominal: parseInt(formData.nominal),
        tanggal: new Date(formData.tanggal),
      }
      if (formData.catatan?.trim()) {
        incomeData.catatan = formData.catatan.trim()
      }
      await updateIncome(selectedIncome.id, incomeData)
      // Log activity
      if (user) {
        await addLog({
          action: "edit_pemasukan",
          description: `Mengubah pemasukan dari ${formData.sumber} sebesar ${formatRupiah(parseInt(formData.nominal))}`,
          userId: user.id,
          userName: user.nama || user.email,
          userRole: user.role,
          metadata: { incomeId: selectedIncome.id, sumber: formData.sumber, nominal: parseInt(formData.nominal) },
        })
      }
      toast.success("Berhasil!", {
        description: `Data pemasukan dari ${formData.sumber} berhasil diperbarui`,
      })
      resetForm()
      setSelectedIncome(null)
      setIsEditDialogOpen(false)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Terjadi kesalahan saat memperbarui data"
      toast.error("Gagal mengubah data", {
        description: errorMessage,
      })
    } finally {
      setIsSubmitting(false)
    }
  }, [selectedIncome, formData, isSubmitting, updateIncome, resetForm, user, addLog])

  const handleDelete = useCallback(async () => {
    if (!selectedIncome) return
    if (isSubmitting) return
    setIsSubmitting(true)
    const incomeSumber = selectedIncome.sumber
    const incomeNominal = selectedIncome.nominal
    try {
      await deleteIncome(selectedIncome.id)
      // Log activity
      if (user) {
        await addLog({
          action: "hapus_pemasukan",
          description: `Menghapus pemasukan dari ${incomeSumber} sebesar ${formatRupiah(incomeNominal)}`,
          userId: user.id,
          userName: user.nama || user.email,
          userRole: user.role,
          metadata: { incomeId: selectedIncome.id, sumber: incomeSumber, nominal: incomeNominal },
        })
      }
      toast.success("Berhasil!", {
        description: `Data pemasukan dari ${incomeSumber} berhasil dihapus`,
      })
      setSelectedIncome(null)
      setIsDeleteDialogOpen(false)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Terjadi kesalahan saat menghapus data"
      toast.error("Gagal menghapus data", {
        description: errorMessage,
      })
    } finally {
      setIsSubmitting(false)
    }
  }, [selectedIncome, isSubmitting, deleteIncome, user, addLog])

  const handleApprove = useCallback(async (income: Income) => {
    if (!user || !isSuperAdmin) return
    try {
      await updateIncome(income.id, {
        status: "verified",
        verifiedBy: user.id,
        verifiedByName: user.nama || user.email,
        verifiedAt: new Date(),
      })
      // Log activity
      await addLog({
        action: "verifikasi_pemasukan",
        description: `Memverifikasi pemasukan dari ${income.sumber} sebesar ${formatRupiah(income.nominal)}`,
        userId: user.id,
        userName: user.nama || user.email,
        userRole: user.role,
        metadata: { incomeId: income.id, sumber: income.sumber, nominal: income.nominal },
      })
      toast.success("Pemasukan diverifikasi!")
    } catch (error) {
      toast.error("Gagal memverifikasi pemasukan")
    }
  }, [user, isSuperAdmin, updateIncome, addLog])

  const handleReject = useCallback(async (income: Income) => {
    if (!user || !isSuperAdmin) return
    try {
      await updateIncome(income.id, {
        status: "rejected",
        verifiedBy: user.id,
        verifiedByName: user.nama || user.email,
        verifiedAt: new Date(),
      })
      // Log activity
      await addLog({
        action: "tolak_pemasukan",
        description: `Menolak pemasukan dari ${income.sumber} sebesar ${formatRupiah(income.nominal)}`,
        userId: user.id,
        userName: user.nama || user.email,
        userRole: user.role,
        metadata: { incomeId: income.id, sumber: income.sumber, nominal: income.nominal },
      })
      toast.success("Pemasukan ditolak")
    } catch (error) {
      toast.error("Gagal menolak pemasukan")
    }
  }, [user, isSuperAdmin, updateIncome, addLog])

  const openEditDialog = useCallback((income: Income) => {
    setSelectedIncome(income)
    setFormData({
      sumber: income.sumber,
      nominal: income.nominal.toString(),
      tanggal: income.tanggal.toISOString().split("T")[0],
      catatan: income.catatan || "",
    })
    setIsEditDialogOpen(true)
  }, [])

  const openDeleteDialog = useCallback((income: Income) => {
    setSelectedIncome(income)
    setIsDeleteDialogOpen(true)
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
            <TrendingUp className="h-5 w-5 text-chart-2" />
            <div>
              <CardTitle className="text-base">Total Pemasukan Terverifikasi</CardTitle>
              <CardDescription className="text-2xl font-bold text-chart-2">
                {formatRupiah(totalVerified)}
              </CardDescription>
            </div>
          </CardHeader>
        </Card>

        {user ? (
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Tambah Pemasukan
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Tambah Pemasukan Baru</DialogTitle>
                <DialogDescription>
                  Catat pemasukan dari sumber lain selain pembayaran siswa. Status awal: Menunggu verifikasi.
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
                  <Label htmlFor="sumber">Sumber Pemasukan</Label>
                  <Input
                    id="sumber"
                    placeholder="Contoh: Donasi, Penjualan, dll"
                    value={formData.sumber}
                    onChange={(e) => setFormData({ ...formData, sumber: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="nominal">Nominal</Label>
                  <Input
                    id="nominal"
                    type="number"
                    placeholder="Masukkan nominal"
                    value={formData.nominal}
                    onChange={(e) => setFormData({ ...formData, nominal: e.target.value })}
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
                    placeholder="Tambahkan catatan"
                    value={formData.catatan}
                    onChange={(e) => setFormData({ ...formData, catatan: e.target.value })}
                    rows={2}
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
            <span className="text-sm">Login untuk menambah pemasukan</span>
          </div>
        )}
      </div>

      {/* Search Input */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Cari pemasukan..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Income Table */}
      <Card>
        <CardHeader>
          <CardTitle>Daftar Pemasukan</CardTitle>
          <CardDescription>Semua pemasukan dari berbagai sumber</CardDescription>
        </CardHeader>
        <CardContent>
          {/* Desktop Table */}
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Sumber</TableHead>
                  <TableHead>Nominal</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Dibuat Oleh</TableHead>
                  <TableHead>Catatan</TableHead>
                  <TableHead className="w-32 text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredIncomes.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground">
                      {searchQuery ? "Tidak ada pemasukan yang cocok" : "Belum ada data pemasukan"}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredIncomes.map((income) => {
                    const StatusIcon = statusConfig[income.status].icon
                    const canEdit = user && (user.id === income.createdBy || isSuperAdmin) && income.status === "pending"
                    const canDelete = user && (user.id === income.createdBy || isSuperAdmin)
                    
                    return (
                      <TableRow key={income.id}>
                        <TableCell>{formatShortDate(income.tanggal)}</TableCell>
                        <TableCell className="font-medium text-foreground">{income.sumber}</TableCell>
                        <TableCell className="font-semibold text-chart-2">
                          {formatRupiah(income.nominal)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={statusConfig[income.status].variant}>
                            <StatusIcon className="mr-1 h-3 w-3" />
                            {statusConfig[income.status].label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {income.createdByName || "-"}
                        </TableCell>
                        <TableCell className="max-w-32 truncate text-muted-foreground">
                          {income.catatan || "-"}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            {isSuperAdmin && income.status === "pending" && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleApprove(income)}
                                  className="text-chart-2 hover:text-chart-2"
                                >
                                  <CheckCircle className="h-4 w-4" />
                                  <span className="sr-only">Verifikasi</span>
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleReject(income)}
                                  className="text-destructive hover:text-destructive"
                                >
                                  <XCircle className="h-4 w-4" />
                                  <span className="sr-only">Tolak</span>
                                </Button>
                              </>
                            )}
                            {canEdit && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => openEditDialog(income)}
                              >
                                <Pencil className="h-4 w-4" />
                                <span className="sr-only">Edit</span>
                              </Button>
                            )}
                            {canDelete && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => openDeleteDialog(income)}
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
            {filteredIncomes.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">
                {searchQuery ? "Tidak ada pemasukan yang cocok" : "Belum ada data pemasukan"}
              </p>
            ) : (
              filteredIncomes.map((income) => {
                const StatusIcon = statusConfig[income.status].icon
                const canEdit = user && (user.id === income.createdBy || isSuperAdmin) && income.status === "pending"
                const canDelete = user && (user.id === income.createdBy || isSuperAdmin)
                
                return (
                  <div key={income.id} className="rounded-lg border border-border p-3">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <p className="font-medium text-foreground">{income.sumber}</p>
                        <p className="text-lg font-semibold text-chart-2">{formatRupiah(income.nominal)}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{formatShortDate(income.tanggal)}</p>
                        {income.createdByName && (
                          <p className="text-xs text-muted-foreground">Oleh: {income.createdByName}</p>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <Badge variant={statusConfig[income.status].variant}>
                          <StatusIcon className="mr-1 h-3 w-3" />
                          {statusConfig[income.status].label}
                        </Badge>
                        <div className="flex gap-1">
                          {isSuperAdmin && income.status === "pending" && (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-chart-2"
                                onClick={() => handleApprove(income)}
                              >
                                <CheckCircle className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive"
                                onClick={() => handleReject(income)}
                              >
                                <XCircle className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                          {canEdit && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => openEditDialog(income)}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                          )}
                          {canDelete && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => openDeleteDialog(income)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                    {income.catatan && (
                      <p className="mt-2 text-xs text-muted-foreground">{income.catatan}</p>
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
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Pemasukan</DialogTitle>
            <DialogDescription>Ubah data pemasukan yang dipilih</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-sumber">Sumber Pemasukan</Label>
              <Input
                id="edit-sumber"
                value={formData.sumber}
                onChange={(e) => setFormData({ ...formData, sumber: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-nominal">Nominal</Label>
              <Input
                id="edit-nominal"
                type="number"
                value={formData.nominal}
                onChange={(e) => setFormData({ ...formData, nominal: e.target.value })}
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
                rows={2}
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

      {/* Delete Confirmation */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Pemasukan?</AlertDialogTitle>
            <AlertDialogDescription>
              Apakah Anda yakin ingin menghapus pemasukan dari{" "}
              <span className="font-semibold">{selectedIncome?.sumber}</span>?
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

export default function PemasukanPage() {
  return (
    <AuthGuard title="Uang Masuk" description="Halaman ini hanya bisa diakses oleh admin">
      <PemasukanContent />
    </AuthGuard>
  )
}
