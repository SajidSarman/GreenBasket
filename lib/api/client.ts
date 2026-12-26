"use client"

import { authClient } from "@/lib/auth-client"

const API_BASE_PATH = "/api/v1"

type JsonRecord = Record<string, unknown>

export class ApiClientError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly retryAfterSeconds?: number
  ) {
    super(message)
    this.name = "ApiClientError"
  }
}

function parseRetryAfterSeconds(response: Response): number | undefined {
  const header = response.headers.get("Retry-After")?.trim()
  if (!header) return undefined

  if (/^\d+$/.test(header)) {
    const seconds = Number(header)
    return Number.isSafeInteger(seconds) && seconds > 0 ? seconds : undefined
  }

  const date = Date.parse(header)
  if (Number.isNaN(date)) return undefined

  const seconds = Math.ceil((date - Date.now()) / 1000)
  return seconds > 0 ? seconds : undefined
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function errorMessage(payload: unknown) {
  if (
    isRecord(payload) &&
    isRecord(payload.error) &&
    typeof payload.error.message === "string"
  ) {
    return payload.error.message
  }

  return "The API request failed."
}

function errorCode(payload: unknown) {
  if (
    isRecord(payload) &&
    isRecord(payload.error) &&
    typeof payload.error.code === "string"
  ) {
    return payload.error.code
  }

  return undefined
}

async function getAccessToken() {
  const { data: tokenData, error: tokenError } = await authClient.token()
  if (tokenError || !tokenData || typeof tokenData.token !== "string") {
    throw new ApiClientError("Could not obtain an API access token.", 401)
  }

  return tokenData.token
}

async function parseApiResponse<T>(
  response: Response,
  parseResponse: (data: unknown, meta: unknown) => T
): Promise<T> {
  const retryAfterSeconds = parseRetryAfterSeconds(response)
  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    if (!response.ok) {
      throw new ApiClientError(
        "The API request could not be completed.",
        response.status,
        undefined,
        retryAfterSeconds
      )
    }

    throw new ApiClientError(
      "The API returned an invalid response.",
      response.status,
      undefined,
      retryAfterSeconds
    )
  }

  if (!isRecord(payload) || payload.success !== true || !("data" in payload)) {
    throw new ApiClientError(
      errorMessage(payload),
      response.status,
      errorCode(payload),
      retryAfterSeconds
    )
  }

  if (!response.ok) {
    throw new ApiClientError(
      errorMessage(payload),
      response.status,
      errorCode(payload),
      retryAfterSeconds
    )
  }

  return parseResponse(payload.data, payload.meta)
}

async function apiRequest<T>(
  path: string,
  parseResponse: (data: unknown, meta: unknown) => T,
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
  body?: Record<string, unknown>,
  requiresAuth = true
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  }
  if (requiresAuth) {
    headers.Authorization = `Bearer ${await getAccessToken()}`
  }
  if (body !== undefined) {
    headers["Content-Type"] = "application/json"
  }

  let response: Response
  try {
    response = await fetch(`${API_BASE_PATH}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    })
  } catch {
    throw new ApiClientError("Could not reach the GreenBasket API.", 0)
  }

  return parseApiResponse(response, parseResponse)
}

export function apiGet<T>(path: string, parseData: (value: unknown) => T) {
  return apiRequest(path, (data) => parseData(data), "GET")
}

export function apiGetWithMeta<T>(
  path: string,
  parseData: (value: unknown) => T
) {
  return apiRequest(
    path,
    (data, meta) => ({ data: parseData(data), meta }),
    "GET"
  )
}

export function apiPublicGet<T>(
  path: string,
  parseData: (value: unknown) => T
) {
  return apiRequest(path, (data) => parseData(data), "GET", undefined, false)
}

export function apiPublicGetWithMeta<T>(
  path: string,
  parseData: (value: unknown) => T
) {
  return apiRequest(
    path,
    (data, meta) => ({ data: parseData(data), meta }),
    "GET",
    undefined,
    false
  )
}

export function apiPost<T>(
  path: string,
  body: Record<string, unknown>,
  parseData: (value: unknown) => T
) {
  return apiRequest(path, (data) => parseData(data), "POST", body)
}

export async function apiUpload<T>(
  path: string,
  formData: FormData,
  parseData: (value: unknown) => T
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    Authorization: `Bearer ${await getAccessToken()}`,
  }

  let response: Response
  try {
    response = await fetch(`${API_BASE_PATH}${path}`, {
      method: "POST",
      headers,
      body: formData,
      cache: "no-store",
    })
  } catch {
    throw new ApiClientError("Could not reach the GreenBasket API.", 0)
  }

  return parseApiResponse(response, (data) => parseData(data))
}

export function apiPatch<T>(
  path: string,
  body: Record<string, unknown> | undefined,
  parseData: (value: unknown) => T
) {
  return apiRequest(path, (data) => parseData(data), "PATCH", body)
}

export function apiPut<T>(
  path: string,
  body: Record<string, unknown>,
  parseData: (value: unknown) => T
) {
  return apiRequest(path, (data) => parseData(data), "PUT", body)
}

export function apiDelete<T>(
  path: string,
  parseData: (value: unknown) => T
) {
  return apiRequest(path, (data) => parseData(data), "DELETE")
}
