"use client"

import { useState, useMemo } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { usePayments, useIncome, useExpenses, useStudents } from "@/hooks/use-firebase"
import { DashboardSkeleton } from "@/components/loading-skeleton"
import { formatRupiah, getMonthName } from "@/lib/format"
import { FileSpreadsheet, Download, TrendingUp, TrendingDown, Wallet, LogIn } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from "recharts"
import * as XLSX from "xlsx"
import { toast } from "sonner"

const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"]

const WEEKLY_REQUIREMENT = 5000
const MONTH_NAMES = ["JANUARI", "FEBRUARI", "MARET", "APRIL", "MEI", "JUNI", "JULI", "AGUSTUS", "SEPTEMBER", "OKTOBER", "NOVEMBER", "DESEMBER"]

const exportDirectToGoogleSheets = () => {
  // Placeholder function for exportDirectToGoogleSheets
  console.log("Exporting directly to Google Sheets");
}

export default function LaporanPage() {
  const { user } = useAuth()
  const { payments, loading: loadingPayments } = usePayments()
  const { incomes, loading: loadingIncomes } = useIncome()
  const { expenses, loading: loadingExpenses } = useExpenses()
  const { students, loading: loadingStudents } = useStudents()
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString())
  const [selectedMonthStart, setSelectedMonthStart] = useState("1")
  const [selectedMonthEnd, setSelectedMonthEnd] = useState("5")
  const [isExportingSheets, setIsExportingSheets] = useState(false)

  const years = Array.from({ length: 5 }, (_, i) => (new Date().getFullYear() - i).toString())
  const year = parseInt(selectedYear)

  // Calculate monthly data
  const monthlyData = Array.from({ length: 12 }, (_, i) => {
    const month = i + 1
    const monthPayments = payments.filter(
      (p) => p.bulan === month && p.tahun === year
    )
    const monthIncomes = incomes.filter(
      (inc) => {
        const incMonth = inc.tanggal.getMonth() + 1
        const incYear = inc.tanggal.getFullYear()
        return incMonth === month && incYear === year && inc.status === "verified"
      }
    )
    const monthExpenses = expenses.filter(
      (e) => {
        const expMonth = e.tanggal.getMonth() + 1
        const expYear = e.tanggal.getFullYear()
        return expMonth === month && expYear === year && e.status === "approved"
      }
    )

    const pemasukan = monthPayments.reduce((sum, p) => sum + p.nominal, 0) +
                      monthIncomes.reduce((sum, i) => sum + i.nominal, 0)
    const pengeluaran = monthExpenses.reduce((sum, e) => sum + e.jumlah, 0)

    return {
      name: getMonthName(month).substring(0, 3),
      bulan: getMonthName(month),
      pemasukan,
      pengeluaran,
      saldo: pemasukan - pengeluaran,
    }
  })

  // Calculate totals
  const totalPemasukan = monthlyData.reduce((sum, m) => sum + m.pemasukan, 0)
  const totalPengeluaran = monthlyData.reduce((sum, m) => sum + m.pengeluaran, 0)
  const totalSaldo = totalPemasukan - totalPengeluaran

  // Category breakdown for expenses
  const expenseCategories = expenses
    .filter((e) => e.tanggal.getFullYear() === year && e.status === "approved")
    .reduce((acc, e) => {
      acc[e.kategori] = (acc[e.kategori] || 0) + e.jumlah
      return acc
    }, {} as Record<string, number>)

  const categoryData = Object.entries(expenseCategories).map(([name, value]) => ({
    name,
    value,
  }))

  // Cumulative balance data
  let runningBalance = 0
  const balanceData = monthlyData.map((m) => {
    runningBalance += m.saldo
    return {
      name: m.name,
      saldo: runningBalance,
    }
  })

  // Export to Excel
  const exportToExcel = () => {
    // Summary sheet
    const summaryData = [
      ["Laporan Keuangan Kas Kelas", "", ""],
      ["Tahun", year, ""],
      ["", "", ""],
      ["Ringkasan", "", ""],
      ["Total Pemasukan", formatRupiah(totalPemasukan), ""],
      ["Total Pengeluaran", formatRupiah(totalPengeluaran), ""],
      ["Saldo Akhir", formatRupiah(totalSaldo), ""],
      ["", "", ""],
    ]

    // Monthly data sheet
    const monthlySheetData = [
      ["Bulan", "Pemasukan", "Pengeluaran", "Saldo"],
      ...monthlyData.map((m) => [m.bulan, m.pemasukan, m.pengeluaran, m.saldo]),
      ["", "", "", ""],
      ["Total", totalPemasukan, totalPengeluaran, totalSaldo],
    ]

    // Expense categories sheet
    const categorySheetData = [
      ["Kategori", "Jumlah"],
      ...categoryData.map((c) => [c.name, c.value]),
    ]

    // Create workbook
    const wb = XLSX.utils.book_new()
    
    const wsSummary = XLSX.utils.aoa_to_sheet(summaryData)
    XLSX.utils.book_append_sheet(wb, wsSummary, "Ringkasan")
    
    const wsMonthly = XLSX.utils.aoa_to_sheet(monthlySheetData)
    XLSX.utils.book_append_sheet(wb, wsMonthly, "Data Bulanan")
    
    const wsCategory = XLSX.utils.aoa_to_sheet(categorySheetData)
    XLSX.utils.book_append_sheet(wb, wsCategory, "Kategori Pengeluaran")

    // Export
    XLSX.writeFile(wb, `Laporan_Kas_Kelas_${year}.xlsx`)
    toast.success("Berhasil!", {
      description: `Laporan keuangan tahun ${year} berhasil diexport ke Excel`,
    })
  }

  // Helper function to build export data
  const buildExportData = () => {
    const monthStart = parseInt(selectedMonthStart)
    const monthEnd = parseInt(selectedMonthEnd)
    const monthsToExport = MONTH_NAMES.slice(monthStart - 1, monthEnd)
    const numMonths = monthsToExport.length

    const sortedStudents = [...students].sort((a, b) => a.nama.localeCompare(b.nama))

    const getStudentWeeklyStatus = (studentId: string, month: number, yr: number) => {
      const studentPayments = payments.filter(
        (p) => p.studentId === studentId && p.bulan === month && p.tahun === yr
      )
      const totalPaid = studentPayments.reduce((sum, p) => sum + p.nominal, 0)
      const weeksCovered = Math.floor(totalPaid / WEEKLY_REQUIREMENT)
      return {
        week1: weeksCovered >= 1,
        week2: weeksCovered >= 2,
        week3: weeksCovered >= 3,
        week4: weeksCovered >= 4,
        totalPaid,
      }
    }

    const headerRow1: (string | number)[] = [""]
    for (const month of monthsToExport) {
      headerRow1.push(month, "", "", "")
    }
    headerRow1.push("TOTAL")

    const headerRow2: (string | number)[] = ["NAMA"]
    for (let i = 0; i < numMonths * 4; i++) {
      headerRow2.push("")
    }
    headerRow2.push("")

    const headerRow3: (string | number)[] = [""]
    for (let m = 0; m < numMonths; m++) {
      headerRow3.push("1", "2", "3", "4")
    }
    headerRow3.push("")

    const dataRows: (string | number)[][] = []
    let grandTotalPaid = 0

    for (const student of sortedStudents) {
      const row: (string | number)[] = [student.nama]
      let studentTotal = 0

      for (let m = monthStart; m <= monthEnd; m++) {
        const status = getStudentWeeklyStatus(student.id, m, year)
        row.push(
          status.week1 ? "V" : "",
          status.week2 ? "V" : "",
          status.week3 ? "V" : "",
          status.week4 ? "V" : ""
        )
        studentTotal += status.totalPaid
      }

      row.push(studentTotal > 0 ? `Rp${studentTotal.toLocaleString("id-ID")}` : "")
      grandTotalPaid += studentTotal
      dataRows.push(row)
    }

    const emptyRow: (string | number)[] = Array(numMonths * 4 + 2).fill("")

    const totalRow: (string | number)[] = Array(numMonths * 4).fill("")
    totalRow.unshift("")
    totalRow.push("TOTAL SEMUA")
    totalRow.push(`Rp${grandTotalPaid.toLocaleString("id-ID")}`)

    return {
      data: [headerRow1, headerRow2, headerRow3, ...dataRows, emptyRow, totalRow],
      monthsToExport,
      title: `Laporan_Pembayaran_${monthsToExport[0]}-${monthsToExport[monthsToExport.length - 1]}_${year}`,
    }
  }

  // Export styled Excel file via API
  const exportStyledExcel = async () => {
    setIsExportingSheets(true)
    try {
      const exportData = buildExportData()
      
      const response = await fetch("/api/export-sheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(exportData),
      })

      if (!response.ok) {
        const result = await response.json()
        throw new Error(result.error || "Export failed")
      }

      // Download the Excel file
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = `${exportData.title}.xlsx`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)
      toast.success("Berhasil!", {
        description: "Laporan pembayaran berhasil diexport ke Excel",
      })
    } catch (error) {
      console.error("Export error:", error)
      const errorMessage = error instanceof Error ? error.message : "Terjadi kesalahan saat export"
      toast.error("Gagal export Excel", {
        description: errorMessage,
      })
    } finally {
      setIsExportingSheets(false)
    }
  }

  // Export to Google Sheets format (payment tracking per student)
  const exportToGoogleSheets = () => {
    const monthStart = parseInt(selectedMonthStart)
    const monthEnd = parseInt(selectedMonthEnd)
    const monthsToExport = MONTH_NAMES.slice(monthStart - 1, monthEnd)
    const numMonths = monthsToExport.length

    // Sort students by name
    const sortedStudents = [...students].sort((a, b) => a.nama.localeCompare(b.nama))

    // Calculate weekly payment status for each student for all months in range
    const getStudentWeeklyStatus = (studentId: string, month: number, year: number) => {
      const studentPayments = payments.filter(
        (p) => p.studentId === studentId && p.bulan === month && p.tahun === year
      )
      const totalPaid = studentPayments.reduce((sum, p) => sum + p.nominal, 0)
      const weeksCovered = Math.floor(totalPaid / WEEKLY_REQUIREMENT)
      return {
        week1: weeksCovered >= 1,
        week2: weeksCovered >= 2,
        week3: weeksCovered >= 3,
        week4: weeksCovered >= 4,
        totalPaid,
      }
    }

    // Build header rows
    // Row 1: Month names spanning 4 columns each + TOTAL
    const headerRow1: (string | number)[] = [""]
    for (const month of monthsToExport) {
      headerRow1.push(month, "", "", "")
    }
    headerRow1.push("TOTAL")

    // Row 2: NAMA + empty cells for weeks + empty for total
    const headerRow2: (string | number)[] = ["NAMA"]
    for (let i = 0; i < numMonths * 4; i++) {
      headerRow2.push("")
    }
    headerRow2.push("")

    // Row 3: Empty + week indicators (optional, for clarity)
    const headerRow3: (string | number)[] = [""]
    for (let m = 0; m < numMonths; m++) {
      headerRow3.push("1", "2", "3", "4")
    }
    headerRow3.push("")

    // Data rows
    const dataRows: (string | number)[][] = []
    let grandTotalPaid = 0
    let grandTotalUnpaid = 0

    for (const student of sortedStudents) {
      const row: (string | number)[] = [student.nama]
      let studentTotal = 0

      for (let m = monthStart; m <= monthEnd; m++) {
        const status = getStudentWeeklyStatus(student.id, m, year)
        // Use checkmark symbol for paid, empty for unpaid
        row.push(
          status.week1 ? "V" : "",
          status.week2 ? "V" : "",
          status.week3 ? "V" : "",
          status.week4 ? "V" : ""
        )
        studentTotal += status.totalPaid
      }

      row.push(studentTotal > 0 ? `Rp${studentTotal.toLocaleString("id-ID")}` : "")
      grandTotalPaid += studentTotal
      
      // Calculate unpaid for this student (4 weeks per month * 5000)
      const expectedTotal = numMonths * 4 * WEEKLY_REQUIREMENT
      grandTotalUnpaid += Math.max(0, expectedTotal - studentTotal)
      
      dataRows.push(row)
    }

    // Empty rows before totals
    const emptyRow: (string | number)[] = Array(numMonths * 4 + 2).fill("")
    
    // Total row
    const totalRow: (string | number)[] = Array(numMonths * 4).fill("")
    totalRow.unshift("")
    totalRow.push("TOTAL SEMUA")
    totalRow.push(`Rp${grandTotalPaid.toLocaleString("id-ID")}`)

    // Combine all rows
    const allRows = [
      headerRow1,
      headerRow2,
      headerRow3,
      ...dataRows,
      emptyRow,
      totalRow,
    ]

    // Create workbook with styling
    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.aoa_to_sheet(allRows)

    // Set column widths
    const colWidths = [{ wch: 20 }] // Name column
    for (let i = 0; i < numMonths * 4; i++) {
      colWidths.push({ wch: 4 }) // Week columns
    }
    colWidths.push({ wch: 15 }) // Total column
    ws["!cols"] = colWidths

    // Set merge cells for month headers
    const merges = []
    for (let m = 0; m < numMonths; m++) {
      merges.push({
        s: { r: 0, c: 1 + m * 4 },
        e: { r: 0, c: 4 + m * 4 },
      })
    }
    ws["!merges"] = merges

    XLSX.utils.book_append_sheet(wb, ws, "Laporan Pembayaran")

    // Export as xlsx
    XLSX.writeFile(wb, `Laporan_Pembayaran_${monthsToExport[0]}-${monthsToExport[monthsToExport.length - 1]}_${year}.xlsx`)
    toast.success("Berhasil!", {
      description: "Laporan pembayaran berhasil diexport ke Excel",
    })
  }

  // Export to CSV (compatible with Google Sheets)
  const exportToCSV = () => {
    const csvData = [
      ["Laporan Keuangan Kas Kelas " + year],
      [""],
      ["Bulan", "Pemasukan", "Pengeluaran", "Saldo"],
      ...monthlyData.map((m) => [m.bulan, m.pemasukan, m.pengeluaran, m.saldo]),
      [""],
      ["Total", totalPemasukan, totalPengeluaran, totalSaldo],
    ]

    const csvContent = csvData.map((row) => row.join(",")).join("\n")
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
    const link = document.createElement("a")
    link.href = URL.createObjectURL(blob)
    link.download = `Laporan_Kas_Kelas_${year}.csv`
    link.click()
    toast.success("Berhasil!", {
      description: `Laporan keuangan tahun ${year} berhasil diexport ke CSV`,
    })
  }

  if (loadingPayments || loadingIncomes || loadingExpenses || loadingStudents) {
    return <DashboardSkeleton />
  }

  // Laporan page is only viewable by logged-in users
  if (!user) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
        <div className="mb-4 rounded-full bg-muted p-4">
          <FileSpreadsheet className="h-8 w-8 text-muted-foreground" />
        </div>
        <h2 className="mb-2 text-xl font-semibold text-foreground">Login Diperlukan</h2>
        <p className="mb-4 max-w-md text-muted-foreground">
          Halaman laporan keuangan hanya dapat diakses oleh pengguna yang sudah login.
        </p>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <LogIn className="h-4 w-4" />
          <span>Klik tombol Login di pojok kanan atas</span>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap gap-4">
          <div className="space-y-2">
            <Label htmlFor="year">Pilih Tahun</Label>
            <Select value={selectedYear} onValueChange={setSelectedYear}>
              <SelectTrigger id="year" className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {years.map((y) => (
                  <SelectItem key={y} value={y}>
                    {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="monthStart">Bulan Mulai</Label>
            <Select value={selectedMonthStart} onValueChange={setSelectedMonthStart}>
              <SelectTrigger id="monthStart" className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MONTH_NAMES.map((m, i) => (
                  <SelectItem key={i} value={(i + 1).toString()}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="monthEnd">Bulan Akhir</Label>
            <Select value={selectedMonthEnd} onValueChange={setSelectedMonthEnd}>
              <SelectTrigger id="monthEnd" className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MONTH_NAMES.map((m, i) => (
                  <SelectItem key={i} value={(i + 1).toString()} disabled={i + 1 < parseInt(selectedMonthStart)}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button 
            variant="default" 
            onClick={exportStyledExcel}
            disabled={isExportingSheets}
          >
            <FileSpreadsheet className="mr-2 h-4 w-4" />
            {isExportingSheets ? "Exporting..." : "Export Pembayaran"}
          </Button>
          <Button variant="outline" onClick={exportToGoogleSheets} className="bg-transparent">
            <Download className="mr-2 h-4 w-4" />
            Download Excel
          </Button>
          <Button variant="outline" onClick={exportToCSV} className="bg-transparent">
            <FileSpreadsheet className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
          <Button onClick={exportToExcel}>
            <Download className="mr-2 h-4 w-4" />
            Export Laporan
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Pemasukan {year}
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-chart-2" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-chart-2">{formatRupiah(totalPemasukan)}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Pengeluaran {year}
            </CardTitle>
            <TrendingDown className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{formatRupiah(totalPengeluaran)}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Saldo Akhir {year}
            </CardTitle>
            <Wallet className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${totalSaldo >= 0 ? "text-chart-2" : "text-destructive"}`}>
              {formatRupiah(totalSaldo)}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bar Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Grafik Pemasukan & Pengeluaran</CardTitle>
          <CardDescription>Perbandingan pemasukan dan pengeluaran per bulan tahun {year}</CardDescription>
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

      {/* Line Chart & Pie Chart */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Grafik Saldo Kumulatif</CardTitle>
            <CardDescription>Perkembangan saldo sepanjang tahun {year}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={balanceData}>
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
                  <Line
                    type="monotone"
                    dataKey="saldo"
                    name="Saldo"
                    stroke="var(--chart-1)"
                    strokeWidth={2}
                    dot={{ fill: "var(--chart-1)" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Kategori Pengeluaran</CardTitle>
            <CardDescription>Distribusi pengeluaran berdasarkan kategori</CardDescription>
          </CardHeader>
          <CardContent>
            {categoryData.length === 0 ? (
              <div className="flex h-64 items-center justify-center text-muted-foreground">
                Belum ada data pengeluaran
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={2}
                      dataKey="value"
                      label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                      labelLine={false}
                    >
                      {categoryData.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value: number) => formatRupiah(value)}
                      contentStyle={{
                        backgroundColor: "var(--card)",
                        border: "1px solid var(--border)",
                        borderRadius: "var(--radius)",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Monthly Table */}
      <Card>
        <CardHeader>
          <CardTitle>Tabel Data Bulanan</CardTitle>
          <CardDescription>Detail pemasukan dan pengeluaran per bulan tahun {year}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="py-3 text-left text-sm font-medium text-muted-foreground">Bulan</th>
                  <th className="py-3 text-right text-sm font-medium text-muted-foreground">Pemasukan</th>
                  <th className="py-3 text-right text-sm font-medium text-muted-foreground">Pengeluaran</th>
                  <th className="py-3 text-right text-sm font-medium text-muted-foreground">Saldo</th>
                </tr>
              </thead>
              <tbody>
                {monthlyData.map((m, i) => (
                  <tr key={i} className="border-b border-border">
                    <td className="py-3 text-sm font-medium text-foreground">{m.bulan}</td>
                    <td className="py-3 text-right text-sm text-chart-2">{formatRupiah(m.pemasukan)}</td>
                    <td className="py-3 text-right text-sm text-destructive">{formatRupiah(m.pengeluaran)}</td>
                    <td className={`py-3 text-right text-sm font-medium ${m.saldo >= 0 ? "text-chart-2" : "text-destructive"}`}>
                      {formatRupiah(m.saldo)}
                    </td>
                  </tr>
                ))}
                <tr className="bg-muted/50 font-bold">
                  <td className="py-3 text-sm text-foreground">Total</td>
                  <td className="py-3 text-right text-sm text-chart-2">{formatRupiah(totalPemasukan)}</td>
                  <td className="py-3 text-right text-sm text-destructive">{formatRupiah(totalPengeluaran)}</td>
                  <td className={`py-3 text-right text-sm ${totalSaldo >= 0 ? "text-chart-2" : "text-destructive"}`}>
                    {formatRupiah(totalSaldo)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
