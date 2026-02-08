"use client"

import { useMemo, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { useStudents, usePayments } from "@/hooks/use-firebase"
import { AuthGuard } from "@/components/auth-guard"
import { TableSkeleton } from "@/components/loading-skeleton"
import { getMonthName } from "@/lib/format"
import { Search, TableProperties, CheckCircle2, XCircle } from "lucide-react"

const WEEKLY_REQUIREMENT = 5000
const MONTHS = [1, 2, 3, 4, 5] // Januari - Mei
const WEEKS_PER_MONTH = 4
const TOTAL_WEEKS = MONTHS.length * WEEKS_PER_MONTH // 20 weeks total

interface MonthlyWeekStatus {
  minggu1: boolean
  minggu2: boolean
  minggu3: boolean
  minggu4: boolean
  totalPaid: number
}

export default function TabelPage() {
  return (
    <AuthGuard title="Tabel Bayar" description="Halaman ini hanya bisa diakses oleh admin">
      <TabelContent />
    </AuthGuard>
  )
}

function TabelContent() {
  const { students, loading: loadingStudents } = useStudents()
  const { payments, loading: loadingPayments } = usePayments()
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear())

  // Build payment matrix: sum ALL payments in Jan-May, then distribute weeks starting from the first month that has a payment
  const paymentMatrix = useMemo(() => {
    const matrix: Record<string, Record<number, MonthlyWeekStatus>> = {}

    students.forEach((student) => {
      const studentPayments = payments.filter(
        (p) =>
          p.studentId === student.id &&
          p.tahun === selectedYear &&
          p.bulan >= MONTHS[0] &&
          p.bulan <= MONTHS[MONTHS.length - 1]
      )

      const totalPaidAllMonths = studentPayments.reduce((sum, p) => sum + p.nominal, 0)

      // Find the earliest month this student has any payment
      const monthsWithPayments = studentPayments.map((p) => p.bulan)
      const firstPaymentMonth = monthsWithPayments.length > 0 ? Math.min(...monthsWithPayments) : null

      // Total weeks covered
      const totalWeeksCovered = Math.min(
        Math.floor(totalPaidAllMonths / WEEKLY_REQUIREMENT),
        TOTAL_WEEKS
      )

      matrix[student.id] = {}

      // Distribute weeks starting from the first month that has a payment
      let weeksAssigned = 0
      MONTHS.forEach((month) => {
        // Only start assigning weeks from the first payment month onwards
        const canAssign = firstPaymentMonth !== null && month >= firstPaymentMonth

        matrix[student.id][month] = {
          minggu1: canAssign && weeksAssigned + 1 <= totalWeeksCovered,
          minggu2: canAssign && weeksAssigned + 2 <= totalWeeksCovered,
          minggu3: canAssign && weeksAssigned + 3 <= totalWeeksCovered,
          minggu4: canAssign && weeksAssigned + 4 <= totalWeeksCovered,
          totalPaid: totalPaidAllMonths,
        }

        if (canAssign) {
          weeksAssigned += WEEKS_PER_MONTH
        }
      })
    })

    return matrix
  }, [students, payments, selectedYear])

  // Filter students by search
  const filteredStudents = useMemo(
    () =>
      students.filter(
        (student) =>
          student.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
          student.nis.toLowerCase().includes(searchQuery.toLowerCase())
      ),
    [students, searchQuery]
  )

  // Stats
  const stats = useMemo(() => {
    let totalLunas = 0
    let totalBelumLunas = 0

    students.forEach((student) => {
      const allPaid = MONTHS.every((month) => {
        const status = paymentMatrix[student.id]?.[month]
        return status?.minggu1 && status?.minggu2 && status?.minggu3 && status?.minggu4
      })
      if (allPaid) totalLunas++
      else totalBelumLunas++
    })

    return { totalLunas, totalBelumLunas }
  }, [students, paymentMatrix])

  if (loadingStudents || loadingPayments) {
    return <TableSkeleton rows={10} />
  }

  // Generate year options
  const currentYear = new Date().getFullYear()
  const yearOptions = [currentYear - 1, currentYear, currentYear + 1]

  return (
    <div className="space-y-6">
      {/* Header */}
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
        <Select value={String(selectedYear)} onValueChange={(v) => setSelectedYear(Number(v))}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Tahun" />
          </SelectTrigger>
          <SelectContent>
            {yearOptions.map((year) => (
              <SelectItem key={year} value={String(year)}>
                {year}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center gap-2 pb-2">
            <TableProperties className="h-5 w-5 text-primary" />
            <div>
              <CardTitle className="text-base">Total Siswa</CardTitle>
              <CardDescription>{students.length} siswa</CardDescription>
            </div>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center gap-2 pb-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
            <div>
              <CardTitle className="text-base">Lunas Semua</CardTitle>
              <CardDescription>{stats.totalLunas} siswa</CardDescription>
            </div>
          </CardHeader>
        </Card>
        <Card className="col-span-2 sm:col-span-1">
          <CardHeader className="flex flex-row items-center gap-2 pb-2">
            <XCircle className="h-5 w-5 text-destructive" />
            <div>
              <CardTitle className="text-base">Belum Lunas</CardTitle>
              <CardDescription>{stats.totalBelumLunas} siswa</CardDescription>
            </div>
          </CardHeader>
        </Card>
      </div>

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle>Tabel Pembayaran Mingguan</CardTitle>
          <CardDescription>
            Status pembayaran siswa dari Januari sampai Mei {selectedYear}
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto lg:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="sticky left-0 z-10 bg-background w-12">No</TableHead>
                  <TableHead className="sticky left-12 z-10 bg-background min-w-[160px]">Nama Siswa</TableHead>
                  {MONTHS.map((month) => (
                    <TableHead key={month} colSpan={4} className="text-center border-l border-border">
                      {getMonthName(month)}
                    </TableHead>
                  ))}
                  <TableHead className="text-center border-l border-border">Status</TableHead>
                </TableRow>
                <TableRow>
                  <TableHead className="sticky left-0 z-10 bg-background" />
                  <TableHead className="sticky left-12 z-10 bg-background" />
                  {MONTHS.map((month) =>
                    [1, 2, 3, 4].map((week) => (
                      <TableHead
                        key={`${month}-${week}`}
                        className={`text-center text-xs w-10 ${week === 1 ? "border-l border-border" : ""}`}
                      >
                        M{week}
                      </TableHead>
                    ))
                  )}
                  <TableHead className="border-l border-border" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredStudents.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={2 + MONTHS.length * 4 + 1} className="text-center text-muted-foreground py-8">
                      {searchQuery ? "Siswa tidak ditemukan" : "Belum ada data siswa"}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredStudents.map((student, index) => {
                    const allPaid = MONTHS.every((month) => {
                      const status = paymentMatrix[student.id]?.[month]
                      return status?.minggu1 && status?.minggu2 && status?.minggu3 && status?.minggu4
                    })

                    return (
                      <TableRow key={student.id}>
                        <TableCell className="sticky left-0 z-10 bg-background font-medium">
                          {index + 1}
                        </TableCell>
                        <TableCell className="sticky left-12 z-10 bg-background">
                          <div>
                            <p className="font-medium text-sm">{student.nama}</p>
                            <p className="text-xs text-muted-foreground">{student.nis}</p>
                          </div>
                        </TableCell>
                        {MONTHS.map((month) => {
                          const status = paymentMatrix[student.id]?.[month]
                          return [1, 2, 3, 4].map((week) => {
                            const weekKey = `minggu${week}` as keyof MonthlyWeekStatus
                            const isPaid = status?.[weekKey] as boolean

                            return (
                              <TableCell
                                key={`${month}-${week}`}
                                className={`text-center ${week === 1 ? "border-l border-border" : ""}`}
                              >
                                {isPaid ? (
                                  <CheckCircle2 className="mx-auto h-4 w-4 text-emerald-500" />
                                ) : (
                                  <XCircle className="mx-auto h-4 w-4 text-destructive/50" />
                                )}
                              </TableCell>
                            )
                          })
                        })}
                        <TableCell className="text-center border-l border-border">
                          <Badge variant={allPaid ? "default" : "destructive"} className="text-xs">
                            {allPaid ? "Lunas" : "Belum"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 p-4 lg:hidden">
            {filteredStudents.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">
                {searchQuery ? "Siswa tidak ditemukan" : "Belum ada data siswa"}
              </p>
            ) : (
              filteredStudents.map((student, index) => {
                const allPaid = MONTHS.every((month) => {
                  const status = paymentMatrix[student.id]?.[month]
                  return status?.minggu1 && status?.minggu2 && status?.minggu3 && status?.minggu4
                })

                return (
                  <div key={student.id} className="rounded-lg border border-border p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-sm font-medium text-primary">
                          {index + 1}
                        </span>
                        <div>
                          <p className="font-medium text-foreground">{student.nama}</p>
                          <p className="text-xs text-muted-foreground">NIS: {student.nis}</p>
                        </div>
                      </div>
                      <Badge variant={allPaid ? "default" : "destructive"} className="text-xs">
                        {allPaid ? "Lunas" : "Belum"}
                      </Badge>
                    </div>

                    <div className="space-y-2">
                      {MONTHS.map((month) => {
                        const status = paymentMatrix[student.id]?.[month]
                        const paidWeeks = [
                          status?.minggu1,
                          status?.minggu2,
                          status?.minggu3,
                          status?.minggu4,
                        ].filter(Boolean).length

                        return (
                          <div key={month} className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2">
                            <span className="text-sm font-medium">{getMonthName(month)}</span>
                            <div className="flex items-center gap-2">
                              <div className="flex gap-1">
                                {[1, 2, 3, 4].map((week) => {
                                  const weekKey = `minggu${week}` as keyof MonthlyWeekStatus
                                  const isPaid = status?.[weekKey] as boolean
                                  return (
                                    <div
                                      key={week}
                                      className={`flex h-6 w-6 items-center justify-center rounded text-xs font-medium ${
                                        isPaid
                                          ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                                          : "bg-destructive/10 text-destructive"
                                      }`}
                                      title={`Minggu ${week}`}
                                    >
                                      {isPaid ? (
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                      ) : (
                                        <XCircle className="h-3.5 w-3.5" />
                                      )}
                                    </div>
                                  )
                                })}
                              </div>
                              <span className="text-xs text-muted-foreground">{paidWeeks}/4</span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
