import { NextRequest, NextResponse } from "next/server"

const MIDTRANS_SERVER_KEY = process.env.MIDTRANS_SERVER_KEY || ""
const MIDTRANS_IS_PRODUCTION = process.env.MIDTRANS_IS_PRODUCTION === "true"
const MIDTRANS_API_URL = MIDTRANS_IS_PRODUCTION
  ? "https://api.midtrans.com/v2/charge"
  : "https://api.sandbox.midtrans.com/v2/charge"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { orderId, amount, studentName, studentNis } = body

    if (!orderId || !amount) {
      return NextResponse.json(
        { error: "Missing required fields: orderId, amount" },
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

    // Prepare charge request payload
    const chargePayload = {
      payment_type: "qris",
      transaction_details: {
        order_id: orderId,
        gross_amount: amount,
      },
      customer_details: {
        first_name: studentName || "Siswa",
        email: `${studentNis || "siswa"}@kelas.local`,
      },
      qris: {
        acquirer: "gopay",
      },
      custom_expiry: {
        expiry_duration: 15,
        unit: "minute",
      },
    }

    // Call Midtrans API
    const response = await fetch(MIDTRANS_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Basic ${auth}`,
      },
      body: JSON.stringify(chargePayload),
    })

    const data = await response.json()

    // Log full response for debugging
    console.log("[v0] Midtrans full response:", JSON.stringify(data, null, 2))

    if (!response.ok) {
      console.error("Midtrans API Error:", data)
      return NextResponse.json(
        { error: data.status_message || "Failed to create QRIS transaction" },
        { status: response.status }
      )
    }

    // Extract QR code URL from actions
    const qrCodeAction = data.actions?.find(
      (action: { name: string }) => action.name === "generate-qr-code"
    )

    const responseData = {
      success: true,
      transactionId: data.transaction_id,
      orderId: data.order_id,
      qrCodeUrl: qrCodeAction?.url || null,
      qrString: data.qr_string || null,
      grossAmount: data.gross_amount,
      transactionStatus: data.transaction_status,
      expiryTime: data.expiry_time,
    }

    console.log("[v0] Returning QRIS data:", responseData)

    return NextResponse.json(responseData)
  } catch (error) {
    console.error("Error creating QRIS transaction:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
