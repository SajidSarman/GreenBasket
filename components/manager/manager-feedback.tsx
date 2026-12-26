"use client"

import Link from "next/link"
import {
  CircleAlert,
  Clock,
  RefreshCw,
  Store,
  UserRoundX,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { ApiClientError } from "@/lib/api/client"

export type ManagerApiErrorInfo = {
  message: string
  code?: string
}

export function getManagerErrorInfo(
  error: unknown,
  fallback: string
): ManagerApiErrorInfo {
  return {
    message:
      error instanceof Error && error.message ? error.message : fallback,
    code: error instanceof ApiClientError ? error.code : undefined,
  }
}

const accessStateCopy: Record<
  string,
  {
    title: string
    description: string
    icon: "pending" | "disabled" | "unassigned"
  }
> = {
  MANAGER_STORE_NOT_ASSIGNED: {
    title: "No store assigned yet",
    description:
      "Your manager account is active, but an administrator has not assigned a store yet. Products, orders, and analytics will appear here after your store assignment is completed.",
    icon: "unassigned",
  },
  MANAGER_PENDING: {
    title: "Manager approval pending",
    description:
      "Your manager application is under review. Store-management tools remain unavailable until an administrator approves your account and assigns a store.",
    icon: "pending",
  },
  ACCOUNT_PENDING: {
    title: "Manager approval pending",
    description:
      "Your manager application is under review. Store-management tools remain unavailable until an administrator approves your account and assigns a store.",
    icon: "pending",
  },
  USER_DISABLED: {
    title: "Manager account disabled",
    description:
      "This manager account is disabled, so store-management tools are unavailable. Contact an administrator if you believe this is a mistake.",
    icon: "disabled",
  },
}

export function ManagerAccessState({
  title,
  error,
  onRetry,
}: {
  title: string
  error: ManagerApiErrorInfo
  onRetry: () => void
}) {
  const copy = error.code ? accessStateCopy[error.code] : undefined

  if (copy) {
    return (
      <Empty className="min-h-72 border border-dashed">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            {copy.icon === "unassigned" ? (
              <Store aria-hidden="true" />
            ) : copy.icon === "pending" ? (
              <Clock aria-hidden="true" />
            ) : (
              <UserRoundX aria-hidden="true" />
            )}
          </EmptyMedia>
          <EmptyTitle>{copy.title}</EmptyTitle>
          <EmptyDescription>{copy.description}</EmptyDescription>
        </EmptyHeader>
        <div className="flex flex-wrap justify-center gap-2">
          <Button type="button" variant="outline" onClick={onRetry}>
            <RefreshCw aria-hidden="true" />
            Check again
          </Button>
          <Button render={<Link href="/profile" />} nativeButton={false}>
            View profile
          </Button>
        </div>
      </Empty>
    )
  }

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
