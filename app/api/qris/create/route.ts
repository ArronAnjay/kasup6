import { NextRequest, NextResponse } from "next/server"

const QRIS_API_KEY = process.env.QRIS_API_KEY || ""
const QRIS_API_SECRET = process.env.QRIS_API_SECRET || ""
const QRIS_API_URL = "https://qris.pw/api/create-payment.php"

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

    if (amount < 1000) {
      return NextResponse.json(
        { error: "Minimum amount is Rp 1.000" },
        { status: 400 }
      )
    }

    if (!QRIS_API_KEY || !QRIS_API_SECRET) {
      return NextResponse.json(
        { error: "QRIS API credentials not configured" },
        { status: 500 }
      )
    }

    // Call QRIS.pw API
    const response = await fetch(QRIS_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": QRIS_API_KEY,
        "X-API-Secret": QRIS_API_SECRET,
      },
      body: JSON.stringify({
        amount: amount,
        order_id: orderId,
        customer_name: studentName || "Siswa",
        customer_phone: studentNis || "",
      }),
    })

    const data = await response.json()

    if (!response.ok || !data.success) {
      console.error("QRIS.pw API Error:", data)
      return NextResponse.json(
        { error: data.error || "Failed to create QRIS transaction" },
        { status: response.status || 400 }
      )
    }

    const responseData = {
      success: true,
      transactionId: data.transaction_id,
      orderId: data.order_id,
      qrCodeUrl: data.qris_url || null,
      qrString: data.qris_string || null,
      grossAmount: data.amount.toString(),
      transactionStatus: "pending",
      expiryTime: data.expires_at,
      createdAt: data.created_at,
    }

    return NextResponse.json(responseData)
  } catch (error) {
    console.error("Error creating QRIS transaction:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
