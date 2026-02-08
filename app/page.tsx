"use client"

import { useMemo } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useDashboardStats, useStudents, usePayments, useExpenses, useIncome } from "@/hooks/use-firebase"
import { DashboardSkeleton } from "@/components/loading-skeleton"
import { formatRupiah, formatShortDate, getMonthName, getCurrentWeek } from "@/lib/format"
import { Wallet, TrendingUp, TrendingDown, Users, Calendar } from "lucide-react"
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts"

export default function DashboardPage() {
  const { totalIncome, totalExpense, balance } = useDashboardStats()
  const { students, loading: loadingStudents } = useStudents()
  const { payments, loading: loadingPayments } = usePayments()
  const { expenses, loading: loadingExpenses } = useExpenses()
  const { incomes, loading: loadingIncomes } = useIncome()

  const isLoading = loadingStudents || loadingPayments || loadingExpenses || loadingIncomes

  const now = new Date()
  const currentMonth = now.getMonth() + 1
  const currentYear = now.getFullYear()

  // Get monthly data for chart - memoized
  const monthlyData = useMemo(() => 
    Array.from({ length: 12 }, (_, i) => {
      const month = i + 1
      const monthPayments = payments.filter(
        (p) => p.bulan === month && p.tahun === currentYear
      )
      const monthIncomes = incomes.filter(
        (inc) => {
          const incMonth = inc.tanggal.getMonth() + 1
          const incYear = inc.tanggal.getFullYear()
          return incMonth === month && incYear === currentYear && inc.status === "verified"
        }
      )
      const monthExpenses = expenses.filter(
        (e) => {
          const expMonth = e.tanggal.getMonth() + 1
          const expYear = e.tanggal.getFullYear()
          return expMonth === month && expYear === currentYear && e.status === "approved"
        }
      )
      
      return {
        name: getMonthName(month).substring(0, 3),
        pemasukan: monthPayments.reduce((sum, p) => sum + p.nominal, 0) + 
                   monthIncomes.reduce((sum, i) => sum + i.nominal, 0),
        pengeluaran: monthExpenses.reduce((sum, e) => sum + e.jumlah, 0),
      }
    }),
    [payments, incomes, expenses, currentYear]
  )

  // Recent transactions - memoized
  const recentPayments = useMemo(() => payments.slice(0, 5), [payments])
  const recentExpenses = useMemo(() => expenses.filter(e => e.status === "approved").slice(0, 5), [expenses])

  if (isLoading) {
    return <DashboardSkeleton />
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Saldo
            </CardTitle>
            <Wallet className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{formatRupiah(balance)}</div>
            <p className="text-xs text-muted-foreground">Saldo kas saat ini</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Pemasukan
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-chart-2" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-chart-2">{formatRupiah(totalIncome)}</div>
            <p className="text-xs text-muted-foreground">Dari pembayaran & sumber lain</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Pengeluaran
            </CardTitle>
            <TrendingDown className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{formatRupiah(totalExpense)}</div>
            <p className="text-xs text-muted-foreground">Pengeluaran yang disetujui</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Jumlah Siswa
            </CardTitle>
            <Users className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{students.length}</div>
            <p className="text-xs text-muted-foreground">Siswa terdaftar</p>
          </CardContent>
        </Card>
      </div>

      {/* Current Period Info */}
      <Card>
        <CardHeader className="flex flex-row items-center gap-2 pb-2">
          <Calendar className="h-5 w-5 text-primary" />
          <div>
            <CardTitle className="text-base">Periode Saat Ini</CardTitle>
            <CardDescription>
              {getMonthName(currentMonth)} {currentYear} - Minggu ke-{getCurrentWeek()}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Pembayaran wajib per minggu: <span className="font-semibold text-foreground">{formatRupiah(5000)}</span>
          </p>
        </CardContent>
      </Card>

      {/* Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Grafik Keuangan {currentYear}</CardTitle>
          <CardDescription>Pemasukan dan pengeluaran per bulan</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="name" className="text-xs" />
                <YAxis 
                  tickFormatter={(value) => `${(value / 1000).toFixed(0)}k`}
                  className="text-xs"
                />
                <Tooltip
                  formatter={(value: number) => formatRupiah(value)}
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius)",
                  }}
                />
                <Legend />
                <Bar dataKey="pemasukan" name="Pemasukan" fill="var(--chart-2)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pengeluaran" name="Pengeluaran" fill="var(--chart-4)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Recent Transactions */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pembayaran Terbaru</CardTitle>
            <CardDescription>5 pembayaran terakhir</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recentPayments.length === 0 ? (
                <p className="text-sm text-muted-foreground">Belum ada pembayaran</p>
              ) : (
                recentPayments.map((payment) => (
                  <div key={payment.id} className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-foreground">{payment.studentName}</p>
                      <p className="text-xs text-muted-foreground">{formatShortDate(payment.tanggal)}</p>
                    </div>
                    <span className="text-sm font-semibold text-chart-2">
                      +{formatRupiah(payment.nominal)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pengeluaran Terbaru</CardTitle>
            <CardDescription>5 pengeluaran terakhir</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recentExpenses.length === 0 ? (
                <p className="text-sm text-muted-foreground">Belum ada pengeluaran</p>
              ) : (
                recentExpenses.map((expense) => (
                  <div key={expense.id} className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-foreground">{expense.keterangan}</p>
                      <p className="text-xs text-muted-foreground">{formatShortDate(expense.tanggal)}</p>
                    </div>
                    <span className="text-sm font-semibold text-destructive">
                      -{formatRupiah(expense.jumlah)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
