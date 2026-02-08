"use client"

import { useMemo } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { useStudents, usePayments, useStudentPaymentSummary } from "@/hooks/use-firebase"
import { TableSkeleton } from "@/components/loading-skeleton"
import { formatRupiah, getMonthName, formatShortDate } from "@/lib/format"
import { Award, CheckCircle, Calendar, Wallet, User } from "lucide-react"

export default function AnakRajinPage() {
  const { students, loading: loadingStudents } = useStudents()
  const { payments, loading: loadingPayments } = usePayments()
  const summaries = useStudentPaymentSummary(students, payments)

  const now = new Date()
  const currentMonth = now.getMonth() + 1
  const currentYear = now.getFullYear()

  // Filter diligent students (status = "lunas") - memoized
  const diligentStudents = useMemo(() => 
    summaries.filter((s) => s.status === "lunas"),
    [summaries]
  )

  if (loadingStudents || loadingPayments) {
    return <TableSkeleton rows={6} />
  }

  return (
    <div className="space-y-6">
      {/* Summary Card */}
      <Card>
        <CardHeader className="flex flex-row items-center gap-2 pb-2">
          <Award className="h-5 w-5 text-chart-2" />
          <div>
            <CardTitle className="text-base">Total Anak Rajin</CardTitle>
            <CardDescription>
              {diligentStudents.length} dari {students.length} siswa ({" "}
              {students.length > 0
                ? ((diligentStudents.length / students.length) * 100).toFixed(0)
                : 0}
              %) - {getMonthName(currentMonth)} {currentYear}
            </CardDescription>
          </div>
        </CardHeader>
      </Card>

      {/* Student Cards */}
      {diligentStudents.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Award className="h-12 w-12 text-muted-foreground/50" />
            <p className="mt-4 text-muted-foreground">Belum ada siswa yang lunas bulan ini</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {diligentStudents.map((student) => (
            <Card key={student.studentId} className="relative overflow-hidden">
              <div className="absolute right-0 top-0 h-20 w-20 translate-x-6 -translate-y-6 rounded-full bg-chart-2/10" />
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-chart-2/10">
                      <User className="h-5 w-5 text-chart-2" />
                    </div>
                    <div>
                      <CardTitle className="text-base">{student.studentName}</CardTitle>
                      <CardDescription>{student.studentNis}</CardDescription>
                    </div>
                  </div>
                  <Badge className="bg-chart-2 text-chart-2-foreground hover:bg-chart-2/80">
                    <CheckCircle className="mr-1 h-3 w-3" />
                    Lunas
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Weekly Status */}
                <div>
                  <p className="mb-2 text-xs font-medium text-muted-foreground">Status Per Minggu</p>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4].map((week) => {
                      const isPaid = student.weeklyStatus[`minggu${week}` as keyof typeof student.weeklyStatus]
                      return (
                        <div
                          key={week}
                          className={`flex h-8 w-8 items-center justify-center rounded-md text-xs font-medium ${
                            isPaid
                              ? "bg-chart-2/20 text-chart-2"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          M{week}
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg bg-muted/50 p-3">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Wallet className="h-3 w-3" />
                      Bayar Bulan Ini
                    </div>
                    <p className="mt-1 text-sm font-semibold text-chart-2">
                      {formatRupiah(student.totalPaidThisMonth)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-muted/50 p-3">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Calendar className="h-3 w-3" />
                      Lunas Sampai
                    </div>
                    <p className="mt-1 text-sm font-semibold text-foreground">
                      Minggu {student.paidUntilWeek}
                    </p>
                  </div>
                </div>

                {/* Last Payment */}
                {student.lastPaymentDate && (
                  <div className="border-t border-border pt-3">
                    <p className="text-xs text-muted-foreground">
                      Pembayaran terakhir:{" "}
                      <span className="font-medium text-foreground">
                        {formatShortDate(student.lastPaymentDate)}
                      </span>
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
