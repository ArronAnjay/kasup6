import { NextResponse } from "next/server"

export async function GET() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME
  const uploadPreset = process.env.CLOUDINARY_UPLOAD_PRESET

  if (!cloudName || !uploadPreset) {
    return NextResponse.json(
      { error: "Cloudinary configuration missing" },
      { status: 500 }
    )
  }

  return NextResponse.json({ cloudName, uploadPreset })
}
