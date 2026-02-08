import { NextRequest, NextResponse } from "next/server"
import * as XLSX from "xlsx"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { data, title, monthsToExport } = body

    const numMonths = monthsToExport.length
    const totalColumns = 1 + numMonths * 4 + 1 // Name + weeks + Total

    // Create workbook
    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.aoa_to_sheet(data)

    // Set column widths
    const colWidths = [{ wch: 25 }] // Name column
    for (let i = 0; i < numMonths * 4; i++) {
      colWidths.push({ wch: 5 }) // Week columns
    }
    colWidths.push({ wch: 18 }) // Total column
    ws["!cols"] = colWidths

    // Set merge cells for month headers (row 1)
    const merges = []
    for (let m = 0; m < numMonths; m++) {
      merges.push({
        s: { r: 0, c: 1 + m * 4 },
        e: { r: 0, c: 4 + m * 4 },
      })
    }
    ws["!merges"] = merges

    // Apply styles using xlsx-style compatible properties
    // Note: Basic xlsx doesn't support full styling, but we can structure the data well
    
    XLSX.utils.book_append_sheet(wb, ws, "Laporan Pembayaran")

    // Generate buffer
    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" })
    
    // Return as downloadable file
    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${title}.xlsx"`,
      },
    })
  } catch (error) {
    console.error("Excel export error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to export to Excel" },
      { status: 500 }
    )
  }
}
