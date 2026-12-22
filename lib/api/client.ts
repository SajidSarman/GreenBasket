"use client"

import { authClient } from "@/lib/auth-client"

const API_BASE_PATH = "/api/v1"

type JsonRecord = Record<string, unknown>

export class ApiClientError extends Error {
  constructor(
    message: string,
    readonly status: number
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

export async function apiGet<T>(
  path: string,
  parseData: (value: unknown) => T
): Promise<T> {
  const { data: tokenData, error: tokenError } = await authClient.token()
  if (tokenError || !tokenData || typeof tokenData.token !== "string") {
    throw new ApiClientError("Could not obtain an API access token.", 401)
  }

  let response: Response
  try {
    response = await fetch(`${API_BASE_PATH}${path}`, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${tokenData.token}`,
      },
      cache: "no-store",
    })
  } catch {
    throw new ApiClientError("Could not reach the GreenBasket API.", 0)
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new ApiClientError(
      "The API returned an invalid response.",
      response.status
    )
  }

  if (!isRecord(payload) || payload.success !== true || !("data" in payload)) {
    throw new ApiClientError(errorMessage(payload), response.status)
  }

  if (!response.ok) {
    throw new ApiClientError(errorMessage(payload), response.status)
  }

  return parseData(payload.data)
}
