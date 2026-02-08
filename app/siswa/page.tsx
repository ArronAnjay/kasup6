"use client"

import { useState, useCallback, useMemo } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
import { useStudents, useActivityLogs } from "@/hooks/use-firebase"
import { useAuth } from "@/contexts/auth-context"
import { AuthGuard } from "@/components/auth-guard"
import { TableSkeleton } from "@/components/loading-skeleton"
import { Plus, Pencil, Trash2, Search, Users, LogIn } from "lucide-react"
import { toast } from "sonner"
import type { Student } from "@/lib/types"

export default function SiswaPage() {
  return (
    <AuthGuard title="Data Siswa" description="Halaman ini hanya bisa diakses oleh admin">
      <SiswaContent />
    </AuthGuard>
  )
}

function SiswaContent() {
  const { students, loading, addStudent, updateStudent, deleteStudent } = useStudents()
  const { addLog } = useActivityLogs()
  const { user } = useAuth()
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formData, setFormData] = useState({
    nis: "",
    nama: "",
    noTelpon: "",
  })

  const filteredStudents = useMemo(() => 
    students.filter(
      (student) =>
        student.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
        student.nis.toLowerCase().includes(searchQuery.toLowerCase())
    ),
    [students, searchQuery]
  )

  const resetForm = useCallback(() => {
    setFormData({ nis: "", nama: "", noTelpon: "" })
  }, [])

  const handleAdd = useCallback(async () => {
    if (!formData.nis || !formData.nama) {
      toast.error("Gagal menambah siswa", {
        description: "NIS dan Nama wajib diisi",
      })
      return
    }
    if (isSubmitting) return
    setIsSubmitting(true)
    try {
      await addStudent(formData)
      // Log activity
      if (user) {
        await addLog({
          action: "tambah_siswa",
          description: `Menambahkan siswa baru: ${formData.nama} (NIS: ${formData.nis})`,
          userId: user.id,
          userName: user.nama || user.email,
          userRole: user.role,
          metadata: { studentName: formData.nama, studentNis: formData.nis },
        })
      }
      resetForm()
      setIsAddDialogOpen(false)
      toast.success("Berhasil!", {
        description: `Siswa ${formData.nama} berhasil ditambahkan`,
      })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Terjadi kesalahan saat menyimpan data"
      toast.error("Gagal menambah siswa", {
        description: errorMessage,
      })
    } finally {
      setIsSubmitting(false)
    }
  }, [formData, isSubmitting, addStudent, resetForm, user, addLog])

  const handleEdit = useCallback(async () => {
    if (!selectedStudent || !formData.nis || !formData.nama) {
      toast.error("Gagal mengubah data", {
        description: "NIS dan Nama wajib diisi",
      })
      return
    }
    if (isSubmitting) return
    setIsSubmitting(true)
    try {
      await updateStudent(selectedStudent.id, formData)
      const studentName = formData.nama
      // Log activity
      if (user) {
        await addLog({
          action: "edit_siswa",
          description: `Mengubah data siswa: ${studentName} (NIS: ${formData.nis})`,
          userId: user.id,
          userName: user.nama || user.email,
          userRole: user.role,
          metadata: { studentId: selectedStudent.id, studentName, studentNis: formData.nis },
        })
      }
      resetForm()
      setSelectedStudent(null)
      setIsEditDialogOpen(false)
      toast.success("Berhasil!", {
        description: `Data siswa ${studentName} berhasil diperbarui`,
      })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Terjadi kesalahan saat memperbarui data"
      toast.error("Gagal mengubah data", {
        description: errorMessage,
      })
    } finally {
      setIsSubmitting(false)
    }
  }, [selectedStudent, formData, isSubmitting, updateStudent, resetForm, user, addLog])

  const handleDelete = useCallback(async () => {
    if (!selectedStudent) return
    if (isSubmitting) return
    setIsSubmitting(true)
    const studentName = selectedStudent.nama
    const studentNis = selectedStudent.nis
    try {
      await deleteStudent(selectedStudent.id)
      // Log activity
      if (user) {
        await addLog({
          action: "hapus_siswa",
          description: `Menghapus siswa: ${studentName} (NIS: ${studentNis})`,
          userId: user.id,
          userName: user.nama || user.email,
          userRole: user.role,
          metadata: { studentId: selectedStudent.id, studentName, studentNis },
        })
      }
      setSelectedStudent(null)
      setIsDeleteDialogOpen(false)
      toast.success("Berhasil!", {
        description: `Data siswa ${studentName} berhasil dihapus`,
      })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Terjadi kesalahan saat menghapus data"
      toast.error("Gagal menghapus data", {
        description: errorMessage,
      })
    } finally {
      setIsSubmitting(false)
    }
  }, [selectedStudent, isSubmitting, deleteStudent, user, addLog])

  const openEditDialog = useCallback((student: Student) => {
    setSelectedStudent(student)
    setFormData({
      nis: student.nis,
      nama: student.nama,
      noTelpon: student.noTelpon,
    })
    setIsEditDialogOpen(true)
  }, [])

  const openDeleteDialog = useCallback((student: Student) => {
    setSelectedStudent(student)
    setIsDeleteDialogOpen(true)
  }, [])

  if (loading) {
    return <TableSkeleton rows={8} />
  }

  return (
    <div className="space-y-6">
      {/* Header Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Cari siswa..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        {user ? (
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Tambah Siswa
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Tambah Siswa Baru</DialogTitle>
                <DialogDescription>
                  Masukkan data siswa yang akan ditambahkan
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="nis">NIS</Label>
                  <Input
                    id="nis"
                    placeholder="Masukkan NIS"
                    value={formData.nis}
                    onChange={(e) => setFormData({ ...formData, nis: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="nama">Nama</Label>
                  <Input
                    id="nama"
                    placeholder="Masukkan nama lengkap"
                    value={formData.nama}
                    onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="noTelpon">No. Telepon</Label>
                  <Input
                    id="noTelpon"
                    placeholder="Masukkan nomor telepon"
                    value={formData.noTelpon}
                    onChange={(e) => setFormData({ ...formData, noTelpon: e.target.value })}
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
            <span className="text-sm">Login untuk menambah siswa</span>
          </div>
        )}
      </div>

      {/* Stats Card */}
      <Card>
        <CardHeader className="flex flex-row items-center gap-2 pb-2">
          <Users className="h-5 w-5 text-primary" />
          <div>
            <CardTitle className="text-base">Total Siswa Terdaftar</CardTitle>
            <CardDescription>{students.length} siswa</CardDescription>
          </div>
        </CardHeader>
      </Card>

      {/* Students Table */}
      <Card>
        <CardHeader>
          <CardTitle>Daftar Siswa</CardTitle>
          <CardDescription>Kelola data siswa kelas</CardDescription>
        </CardHeader>
        <CardContent>
          {/* Desktop Table */}
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">No</TableHead>
                  <TableHead>NIS</TableHead>
                  <TableHead>Nama</TableHead>
                  <TableHead>No. Telepon</TableHead>
                  <TableHead className="w-24 text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredStudents.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-muted-foreground">
                      {searchQuery ? "Siswa tidak ditemukan" : "Belum ada data siswa"}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredStudents.map((student, index) => (
                    <TableRow key={student.id}>
                      <TableCell className="font-medium">{index + 1}</TableCell>
                      <TableCell>{student.nis}</TableCell>
                      <TableCell>{student.nama}</TableCell>
                      <TableCell>{student.noTelpon || "-"}</TableCell>
                      <TableCell className="text-right">
                        {user && (
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEditDialog(student)}
                            >
                              <Pencil className="h-4 w-4" />
                              <span className="sr-only">Edit</span>
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openDeleteDialog(student)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                              <span className="sr-only">Hapus</span>
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {filteredStudents.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">
                {searchQuery ? "Siswa tidak ditemukan" : "Belum ada data siswa"}
              </p>
            ) : (
              filteredStudents.map((student, index) => (
                <div key={student.id} className="rounded-lg border border-border p-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-sm font-medium text-primary">
                        {index + 1}
                      </span>
                      <div>
                        <p className="font-medium text-foreground">{student.nama}</p>
                        <p className="text-sm text-muted-foreground">NIS: {student.nis}</p>
                        {student.noTelpon && (
                          <p className="text-xs text-muted-foreground">{student.noTelpon}</p>
                        )}
                      </div>
                    </div>
                    {user && (
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => openEditDialog(student)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => openDeleteDialog(student)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Data Siswa</DialogTitle>
            <DialogDescription>Ubah data siswa yang dipilih</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-nis">NIS</Label>
              <Input
                id="edit-nis"
                value={formData.nis}
                onChange={(e) => setFormData({ ...formData, nis: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-nama">Nama</Label>
              <Input
                id="edit-nama"
                value={formData.nama}
                onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-noTelpon">No. Telepon</Label>
              <Input
                id="edit-noTelpon"
                value={formData.noTelpon}
                onChange={(e) => setFormData({ ...formData, noTelpon: e.target.value })}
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
            <AlertDialogTitle>Hapus Siswa?</AlertDialogTitle>
            <AlertDialogDescription>
              Apakah Anda yakin ingin menghapus data siswa{" "}
              <span className="font-semibold">{selectedStudent?.nama}</span>? Tindakan ini tidak dapat dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
