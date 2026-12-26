import { apiUpload } from "@/lib/api/client"

export type UploadImageMimeType =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "image/gif"

export type UploadedImage = {
  url: string
  displayUrl: string
  width: number | null
  height: number | null
  size: number
  mimeType: UploadImageMimeType
}

const allowedMimeTypes: UploadImageMimeType[] = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isNonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0
}

function parseSafeHttpUrl(value: unknown, field: string) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`The upload response is missing a valid ${field}.`)
  }

  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new Error(`The upload response contains an invalid ${field}.`)
  }

  if (
    (url.protocol !== "http:" && url.protocol !== "https:") ||
    url.username.length > 0 ||
    url.password.length > 0
  ) {
    throw new Error(`The upload response contains an unsupported ${field}.`)
  }

  return url.toString()
}

function parseUploadedImage(value: unknown): UploadedImage {
  if (
    !isRecord(value) ||
    (value.width !== null && !isNonNegativeSafeInteger(value.width)) ||
    (value.height !== null && !isNonNegativeSafeInteger(value.height)) ||
    !isNonNegativeSafeInteger(value.size) ||
    !allowedMimeTypes.includes(value.mimeType as UploadImageMimeType)
  ) {
    throw new Error("The image upload response is invalid.")
  }

  return {
    url: parseSafeHttpUrl(value.url, "url"),
    displayUrl: parseSafeHttpUrl(value.displayUrl, "displayUrl"),
    width: value.width,
    height: value.height,
    size: value.size,
    mimeType: value.mimeType as UploadImageMimeType,
  }
}

export function uploadImage(file: File) {
  const formData = new FormData()
  formData.append("image", file)

  return apiUpload("/uploads/image", formData, parseUploadedImage)
}
