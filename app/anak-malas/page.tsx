"use client"

import { useMemo } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useStudents, usePayments, useStudentPaymentSummary } from "@/hooks/use-firebase"
import { TableSkeleton } from "@/components/loading-skeleton"
import { formatRupiah, getMonthName, getCurrentWeek } from "@/lib/format"
import { AlertCircle, AlertTriangle, User } from "lucide-react"

const WEEKLY_REQUIREMENT = 5000

export default function AnakMalasPage() {
  const { students, loading: loadingStudents } = useStudents()
  const { payments, loading: loadingPayments } = usePayments()
  const summaries = useStudentPaymentSummary(students, payments)

  const now = new Date()
  const currentMonth = now.getMonth() + 1
  const currentYear = now.getFullYear()
  const currentWeek = getCurrentWeek()

  // Filter lazy students (status = "belum_lunas") - memoized
  const lazyStudents = useMemo(() => 
    summaries.filter((s) => s.status === "belum_lunas"),
    [summaries]
  )
  
  // Sort by shortage (highest first) - memoized
  const sortedLazyStudents = useMemo(() => 
    [...lazyStudents].sort((a, b) => b.shortage - a.shortage),
    [lazyStudents]
  )

  // Calculate total shortage - memoized
  const totalShortage = useMemo(() => 
    lazyStudents.reduce((sum, s) => sum + s.shortage, 0),
    [lazyStudents]
  )

  if (loadingStudents || loadingPayments) {
    return <TableSkeleton rows={6} />
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center gap-2 pb-2">
            <AlertCircle className="h-5 w-5 text-destructive" />
            <div>
              <CardTitle className="text-base">Total Siswa Belum Bayar</CardTitle>
              <CardDescription className="text-2xl font-bold text-destructive">
                {lazyStudents.length} siswa
              </CardDescription>
            </div>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-2 pb-2">
            <AlertTriangle className="h-5 w-5 text-chart-3" />
            <div>
              <CardTitle className="text-base">Total Kekurangan</CardTitle>
              <CardDescription className="text-2xl font-bold text-chart-3">
                {formatRupiah(totalShortage)}
              </CardDescription>
            </div>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-2 pb-2">
            <User className="h-5 w-5 text-muted-foreground" />
            <div>
              <CardTitle className="text-base">Periode</CardTitle>
              <CardDescription className="text-lg font-semibold text-foreground">
                {getMonthName(currentMonth)} {currentYear} - Minggu {currentWeek}
              </CardDescription>
            </div>
          </CardHeader>
        </Card>
      </div>

      {/* Info Card */}
      <Card className="border-chart-3/50 bg-chart-3/5">
        <CardContent className="flex items-center gap-3 py-4">
          <AlertTriangle className="h-5 w-5 text-chart-3" />
          <p className="text-sm text-foreground">
            Pembayaran wajib per minggu: <span className="font-semibold">{formatRupiah(WEEKLY_REQUIREMENT)}</span> | 
            Sampai minggu ke-{currentWeek}, setiap siswa wajib membayar minimal{" "}
            <span className="font-semibold">{formatRupiah(currentWeek * WEEKLY_REQUIREMENT)}</span>
          </p>
        </CardContent>
      </Card>

      {/* Students Table */}
      <Card>
        <CardHeader>
          <CardTitle>Daftar Siswa dengan Tunggakan</CardTitle>
          <CardDescription>
            Siswa yang belum melunasi pembayaran kas bulan ini
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sortedLazyStudents.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12">
              <AlertCircle className="h-12 w-12 text-chart-2" />
              <p className="mt-4 text-muted-foreground">Semua siswa sudah lunas! Bagus sekali!</p>
            </div>
          ) : (
            <div className="hidden overflow-x-auto md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">No</TableHead>
                    <TableHead>Nama</TableHead>
                    <TableHead>NIS</TableHead>
                    <TableHead>Sudah Bayar</TableHead>
                    <TableHead>Minggu Tercover</TableHead>
                    <TableHead>Kekurangan</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedLazyStudents.map((student, index) => (
                    <TableRow key={student.studentId}>
                      <TableCell className="font-medium">{index + 1}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-destructive/10">
                            <User className="h-4 w-4 text-destructive" />
                          </div>
                          <span className="font-medium text-foreground">{student.studentName}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{student.studentNis}</TableCell>
                      <TableCell className="text-chart-2">
                        {formatRupiah(student.totalPaidThisMonth)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4].map((week) => {
                            const isPaid = student.weeklyStatus[`minggu${week}` as keyof typeof student.weeklyStatus]
                            return (
                              <div
                                key={week}
                                className={`h-6 w-6 rounded text-center text-xs leading-6 ${
                                  isPaid
                                    ? "bg-chart-2/20 text-chart-2"
                                    : week <= currentWeek
                                    ? "bg-destructive/20 text-destructive"
                                    : "bg-muted text-muted-foreground"
                                }`}
                              >
                                {week}
                              </div>
                            )
                          })}
                          <span className="ml-2 text-sm text-muted-foreground">
                            ({student.weeksCovered}/4)
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="font-semibold text-destructive">
                        {formatRupiah(student.shortage)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="destructive">
                          <AlertCircle className="mr-1 h-3 w-3" />
                          Belum Lunas
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detail Cards (Mobile-friendly alternative) */}
      <div className="grid gap-3 md:hidden">
        {sortedLazyStudents.map((student, index) => (
          <Card key={student.studentId}>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted text-xs font-medium">
                    {index + 1}
                  </span>
                  <div>
                    <CardTitle className="text-base">{student.studentName}</CardTitle>
                    <CardDescription>{student.studentNis}</CardDescription>
                  </div>
                </div>
                <Badge variant="destructive">Belum Lunas</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Sudah Bayar</span>
                <span className="font-medium text-chart-2">
                  {formatRupiah(student.totalPaidThisMonth)}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Minggu Tercover</span>
                <span className="font-medium text-foreground">{student.weeksCovered}/4</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Kekurangan</span>
                <span className="font-semibold text-destructive">
                  {formatRupiah(student.shortage)}
                </span>
              </div>
              <div className="flex gap-1 pt-2">
                {[1, 2, 3, 4].map((week) => {
                  const isPaid = student.weeklyStatus[`minggu${week}` as keyof typeof student.weeklyStatus]
                  return (
                    <div
                      key={week}
                      className={`flex-1 rounded py-1 text-center text-xs ${
                        isPaid
                          ? "bg-chart-2/20 text-chart-2"
                          : week <= currentWeek
                          ? "bg-destructive/20 text-destructive"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      M{week}
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
