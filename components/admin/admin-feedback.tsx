"use client"

import { CircleAlert, RefreshCw } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { ApiClientError } from "@/lib/api/client"

export type AdminApiErrorInfo = {
  message: string
  code?: string
}

export function getAdminErrorInfo(
  error: unknown,
  fallback: string
): AdminApiErrorInfo {
  return {
    message:
      error instanceof Error && error.message ? error.message : fallback,
    code: error instanceof ApiClientError ? error.code : undefined,
  }
}

export function AdminErrorAlert({
  title,
  error,
  onRetry,
}: {
  title: string
  error: AdminApiErrorInfo
  onRetry: () => void
}) {
  return (
    <Alert
      variant="destructive"
      className="items-center sm:grid-cols-[auto_1fr_auto]"
    >
      <CircleAlert aria-hidden="true" />
      <div>
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription>{error.message}</AlertDescription>
      </div>
      <Button type="button" variant="outline" onClick={onRetry}>
        <RefreshCw aria-hidden="true" />
        Try again
      </Button>
    </Alert>
  )
}
