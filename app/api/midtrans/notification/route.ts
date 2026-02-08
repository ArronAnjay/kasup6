import { NextRequest, NextResponse } from "next/server"
import crypto from "crypto"

const MIDTRANS_SERVER_KEY = process.env.MIDTRANS_SERVER_KEY || ""

// Verify signature from Midtrans
function verifySignature(
  orderId: string,
  statusCode: string,
  grossAmount: string,
  serverKey: string,
  signatureKey: string
): boolean {
  const payload = orderId + statusCode + grossAmount + serverKey
  const hash = crypto.createHash("sha512").update(payload).digest("hex")
  return hash === signatureKey
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    const {
      order_id,
      status_code,
      gross_amount,
      signature_key,
      transaction_status,
      fraud_status,
      transaction_id,
      payment_type,
      settlement_time,
    } = body

    // Verify signature
    const isValidSignature = verifySignature(
      order_id,
      status_code,
      gross_amount,
      MIDTRANS_SERVER_KEY,
      signature_key
    )

    if (!isValidSignature) {
      console.error("Invalid signature for order:", order_id)
      return NextResponse.json(
        { error: "Invalid signature" },
        { status: 403 }
      )
    }

    // Log notification
    console.log("Midtrans Notification:", {
      orderId: order_id,
      transactionId: transaction_id,
      transactionStatus: transaction_status,
      fraudStatus: fraud_status,
      paymentType: payment_type,
      grossAmount: gross_amount,
      settlementTime: settlement_time,
    })

    // Handle transaction status
    // settlement = payment successful
    // pending = waiting for payment
    // expire = payment expired
    // cancel = payment cancelled
    // deny = payment denied

    if (transaction_status === "settlement" && fraud_status === "accept") {
      // Payment successful - you can update your database here
      // For now, we'll just log it
      console.log(`Payment successful for order ${order_id}`)
      
      // TODO: Update payment status in Firebase
      // This would require initializing Firebase Admin SDK here
    } else if (transaction_status === "expire") {
      console.log(`Payment expired for order ${order_id}`)
    } else if (transaction_status === "cancel" || transaction_status === "deny") {
      console.log(`Payment failed for order ${order_id}: ${transaction_status}`)
    }

    // Always respond with 200 OK to acknowledge receipt
    return NextResponse.json({ status: "OK" })
  } catch (error) {
    console.error("Error processing Midtrans notification:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
