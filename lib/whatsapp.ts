import { formatRupiah } from "./format"

export interface WhatsAppPaymentNotification {
  studentName: string
  studentNis: string
  nominal: number
  metode: "tunai" | "qris"
  tanggal: Date
  saldoKas: number
  catatan?: string
  orderId?: string
}

export function formatPaymentMessage(data: WhatsAppPaymentNotification): string {
  const date = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(data.tanggal)

  const metodeLabel = data.metode === "tunai" ? "Tunai" : "QRIS"

  let message = `*PEMBAYARAN KAS MASUK*\n`
  message += `━━━━━━━━━━━━━━━━━━━\n`
  message += `Nama  : ${data.studentName}\n`
  message += `NIS   : ${data.studentNis}\n`
  message += `Nominal: ${formatRupiah(data.nominal)}\n`
  message += `Metode : ${metodeLabel}\n`
  message += `Tanggal: ${date}\n`

  if (data.orderId) {
    message += `Order ID: ${data.orderId}\n`
  }

  if (data.catatan) {
    message += `Catatan: ${data.catatan}\n`
  }

  message += `━━━━━━━━━━━━━━━━━━━\n`
  message += `Saldo Kas: ${formatRupiah(data.saldoKas)}\n`
  message += `━━━━━━━━━━━━━━━━━━━`

  return message
}

export function formatPhoneNumber(phone: string): string {
  // Remove all non-digit characters
  let cleaned = phone.replace(/\D/g, "")

  // Convert 08xxx to 628xxx
  if (cleaned.startsWith("0")) {
    cleaned = "62" + cleaned.slice(1)
  }

  // Add 62 if doesn't start with country code
  if (!cleaned.startsWith("62")) {
    cleaned = "62" + cleaned
  }

  return cleaned + "@c.us"
}

/**
 * Get the target chatId for WhatsApp notifications.
 * Priority: Group ID > Phone Number
 *
 * How to find your Group ID:
 * - Via WAHA API: GET /api/{session}/chats (look for groups with @g.us)
 * - Via n8n: Use the WAHA node to list chats, find the group
 * - The format is like: 120363012345678901@g.us
 */
export function getTargetChatId(): string | null {
  const groupId = process.env.WAHA_GROUP_ID
  const phoneNumber = process.env.WAHA_PHONE_NUMBER

  // If group ID is set, use it (already includes @g.us or we append it)
  if (groupId) {
    return groupId.includes("@g.us") ? groupId : `${groupId}@g.us`
  }

  // Fallback to personal phone number
  if (phoneNumber) {
    return formatPhoneNumber(phoneNumber)
  }

  return null
}
