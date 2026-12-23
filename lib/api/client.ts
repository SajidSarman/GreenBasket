"use client"

import { authClient } from "@/lib/auth-client"

const API_BASE_PATH = "/api/v1"

type JsonRecord = Record<string, unknown>

export class ApiClientError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string
  ) {
    super(message)
    this.name = "ApiClientError"
  }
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

async function apiRequest<T>(
  path: string,
  parseData: (value: unknown) => T,
  method: "GET" | "POST" | "PUT",
  body?: Record<string, unknown>,
  requiresAuth = true
): Promise<T> {
  let token: string | undefined
  if (requiresAuth) {
    const { data: tokenData, error: tokenError } = await authClient.token()
    if (tokenError || !tokenData || typeof tokenData.token !== "string") {
      throw new ApiClientError("Could not obtain an API access token.", 401)
    }
    token = tokenData.token
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
  }
  if (token) headers.Authorization = `Bearer ${token}`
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

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    if (!response.ok) {
      throw new ApiClientError("The API request could not be completed.", response.status)
    }

    throw new ApiClientError("The API returned an invalid response.", response.status)
  }

  if (!isRecord(payload) || payload.success !== true || !("data" in payload)) {
    throw new ApiClientError(
      errorMessage(payload),
      response.status,
      errorCode(payload)
    )
  }

  if (!response.ok) {
    throw new ApiClientError(
      errorMessage(payload),
      response.status,
      errorCode(payload)
    )
  }

  return parseData(payload.data)
}

export function apiGet<T>(path: string, parseData: (value: unknown) => T) {
  return apiRequest(path, parseData, "GET")
}

export function apiPublicGet<T>(
  path: string,
  parseData: (value: unknown) => T
) {
  return apiRequest(path, parseData, "GET", undefined, false)
}

export function apiPost<T>(
  path: string,
  body: Record<string, unknown>,
  parseData: (value: unknown) => T
) {
  return apiRequest(path, parseData, "POST", body)
}

export function apiPut<T>(
  path: string,
  body: Record<string, unknown>,
  parseData: (value: unknown) => T
) {
  return apiRequest(path, parseData, "PUT", body)
}
