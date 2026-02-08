import { NextRequest, NextResponse } from "next/server"

const MIDTRANS_SERVER_KEY = process.env.MIDTRANS_SERVER_KEY || ""
const MIDTRANS_IS_PRODUCTION = process.env.MIDTRANS_IS_PRODUCTION === "true"
const MIDTRANS_API_URL = MIDTRANS_IS_PRODUCTION
  ? "https://api.midtrans.com/v2"
  : "https://api.sandbox.midtrans.com/v2"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const orderId = searchParams.get("orderId")

    if (!orderId) {
      return NextResponse.json(
        { error: "Missing orderId parameter" },
        { status: 400 }
      )
    }

    if (!MIDTRANS_SERVER_KEY) {
      return NextResponse.json(
        { error: "Midtrans server key not configured" },
        { status: 500 }
      )
    }

    // Create base64 encoded auth
    const auth = Buffer.from(`${MIDTRANS_SERVER_KEY}:`).toString("base64")

    // Call Midtrans Status API
    const response = await fetch(`${MIDTRANS_API_URL}/${orderId}/status`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Basic ${auth}`,
      },
    })

    const data = await response.json()

    if (!response.ok) {
      return NextResponse.json(
        { error: data.status_message || "Failed to get transaction status" },
        { status: response.status }
      )
    }

    return NextResponse.json({
      orderId: data.order_id,
      transactionId: data.transaction_id,
      transactionStatus: data.transaction_status,
      fraudStatus: data.fraud_status,
      grossAmount: data.gross_amount,
      paymentType: data.payment_type,
      transactionTime: data.transaction_time,
      settlementTime: data.settlement_time,
    })
  } catch (error) {
    console.error("Error checking transaction status:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
