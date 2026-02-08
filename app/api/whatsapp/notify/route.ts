import { NextResponse } from "next/server"
import { formatPaymentMessage, getTargetChatId, type WhatsAppPaymentNotification, formatPhoneNumber } from "@/lib/whatsapp"

async function sendViaN8n(message: string, chatId: string, rawData: Record<string, unknown>) {
  const n8nWebhookUrl = process.env.N8N_WEBHOOK_URL
  if (!n8nWebhookUrl) return null

  const response = await fetch(n8nWebhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chatId,
      message,
      // Send raw data so n8n can format its own message if needed
      studentName: rawData.studentName,
      studentNis: rawData.studentNis,
      nominal: rawData.nominal,
      metode: rawData.metode,
      saldoKas: rawData.saldoKas,
      catatan: rawData.catatan,
      orderId: rawData.orderId,
      tanggal: new Date().toISOString(),
    }),
  })

  if (!response.ok) {
    const errorText = await response.text()
    console.error("n8n webhook error:", errorText)
    return { success: false, error: errorText }
  }

  const result = await response.json().catch(() => ({ success: true }))
  return { success: true, result }
}

async function sendViaWaha(message: string, chatId: string) {
  const wahaUrl = process.env.WAHA_API_URL
  const wahaApiKey = process.env.WAHA_API_KEY
  const wahaSession = process.env.WAHA_SESSION || "default"

  if (!wahaUrl) return null

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  }

  if (wahaApiKey) {
    headers["Authorization"] = `Bearer ${wahaApiKey}`
  }

  const response = await fetch(`${wahaUrl}/api/sendText`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      chatId,
      text: message,
      session: wahaSession,
    }),
  })

  if (!response.ok) {
    const errorText = await response.text()
    console.error("WAHA API error:", errorText)
    return { success: false, error: errorText }
  }

  const result = await response.json()
  return { success: true, messageId: result.id }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()

    const {
      studentName,
      studentNis,
      nominal,
      metode,
      saldoKas,
      catatan,
      orderId,
    } = body

    if (!studentName || !studentNis || !nominal || !metode) {
      return NextResponse.json(
        { error: "Data pembayaran tidak lengkap" },
        { status: 400 }
      )
    }

    const n8nWebhookUrl = process.env.N8N_WEBHOOK_URL
    const wahaUrl = process.env.WAHA_API_URL

    if (!n8nWebhookUrl && !wahaUrl) {
      console.error("Neither N8N_WEBHOOK_URL nor WAHA_API_URL is configured")
      return NextResponse.json(
        { error: "WhatsApp notification is not configured. Set N8N_WEBHOOK_URL or WAHA_API_URL." },
        { status: 500 }
      )
    }

    // Get target: group ID (priority) or phone number (fallback)
    const chatId = getTargetChatId()
    if (!chatId) {
      console.error("Neither WAHA_GROUP_ID nor WAHA_PHONE_NUMBER is configured")
      return NextResponse.json(
        { error: "Set WAHA_GROUP_ID (for group) or WAHA_PHONE_NUMBER (for personal chat)" },
        { status: 500 }
      )
    }

    const notificationData: WhatsAppPaymentNotification = {
      studentName,
      studentNis,
      nominal,
      metode,
      tanggal: new Date(),
      saldoKas: saldoKas || 0,
      catatan,
      orderId,
    }

    const message = formatPaymentMessage(notificationData)

    // Priority: n8n webhook first, then direct WAHA
    let sendResult = null

    if (n8nWebhookUrl) {
      console.log("Sending WhatsApp notification via n8n webhook...")
      sendResult = await sendViaN8n(message, chatId, body)
    }

    // Fallback to direct WAHA if n8n is not configured or failed
    if (!sendResult?.success && wahaUrl) {
      console.log("Sending WhatsApp notification via direct WAHA...")
      sendResult = await sendViaWaha(message, chatId)
    }

    if (!sendResult || !sendResult.success) {
      return NextResponse.json(
        { success: false, error: "Failed to send WhatsApp notification" },
        { status: 200 } // Return 200 so the payment flow is not affected
      )
    }

    return NextResponse.json({
      success: true,
      method: n8nWebhookUrl ? "n8n" : "waha",
      ...sendResult,
    })
  } catch (error) {
    console.error("WhatsApp notification error:", error)
    // Return 200 to not break the payment flow
    return NextResponse.json(
      { success: false, error: "WhatsApp notification failed" },
      { status: 200 }
    )
  }
}
