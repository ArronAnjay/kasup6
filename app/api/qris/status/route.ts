import { NextRequest, NextResponse } from "next/server"

const QRIS_API_KEY = process.env.QRIS_API_KEY || ""
const QRIS_API_SECRET = process.env.QRIS_API_SECRET || ""
const QRIS_STATUS_URL = "https://qris.pw/api/check-payment.php"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const transactionId = searchParams.get("transactionId")

    if (!transactionId) {
      return NextResponse.json(
        { error: "Missing transactionId parameter" },
        { status: 400 }
      )
    }

    if (!QRIS_API_KEY || !QRIS_API_SECRET) {
      return NextResponse.json(
        { error: "QRIS API credentials not configured" },
        { status: 500 }
      )
    }

    // Call QRIS.pw Check Payment API
    const response = await fetch(`${QRIS_STATUS_URL}?transaction_id=${transactionId}`, {
      method: "GET",
      headers: {
        "X-API-Key": QRIS_API_KEY,
        "X-API-Secret": QRIS_API_SECRET,
      },
    })

    const data = await response.json()

    if (!response.ok || !data.success) {
      return NextResponse.json(
        { error: data.error || "Failed to get transaction status" },
        { status: response.status || 400 }
      )
    }

    // Map qris.pw status to our format
    // qris.pw statuses: pending, paid, expired, failed, cancelled
    // We map to: pending, settlement, expire, cancel, deny
    let transactionStatus = data.status
    if (data.status === "paid") {
      transactionStatus = "settlement"
    } else if (data.status === "expired") {
      transactionStatus = "expire"
    } else if (data.status === "cancelled" || data.status === "failed") {
      transactionStatus = "cancel"
    }

    return NextResponse.json({
      transactionId: data.transaction_id,
      orderId: data.order_id,
      transactionStatus: transactionStatus,
      grossAmount: data.amount?.toString(),
      paidAt: data.paid_at,
      expiresAt: data.expires_at,
      createdAt: data.created_at,
    })
  } catch (error) {
    console.error("Error checking transaction status:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
