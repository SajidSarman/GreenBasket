"use client"

import { useEffect, useState } from "react"
import {
  Ban,
  CircleAlert,
  CircleCheck,
  RefreshCw,
  Users,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { toast } from "@/components/ui/toast"
import {
  AdminErrorAlert,
  getAdminErrorInfo,
  type AdminApiErrorInfo,
} from "@/components/admin/admin-feedback"
import {
  activateAdminManager,
  disableAdminManager,
  getAdminManagers,
  type AdminManager,
} from "@/lib/api/admin"
import { authClient } from "@/lib/auth-client"

type ManagersState =
  | { status: "loading" }
  | { status: "error"; error: AdminApiErrorInfo }
  | { status: "ready"; managers: AdminManager[] }

type ManagersResult = {
  sessionId: string
  retry: number
  refresh: number
  state: Exclude<ManagersState, { status: "loading" }>
}

type ManagerAction = "activate" | "disable"

type ManagerActionError = {
  message: string
  code?: string
}

const dateTimeFormatter = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
})

const statusLabels: Record<AdminManager["status"], string> = {
  pending: "Pending",
  active: "Active",
  disabled: "Disabled",
}

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return dateTimeFormatter.format(date)
}

function ManagersSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-busy="true">
      <span className="sr-only">Loading managers</span>
      <Skeleton className="h-10 w-full max-w-md rounded-xl" />
      <Skeleton className="h-80 w-full rounded-2xl" />
    </div>
  )
}

function getManagerActionError(
  error: unknown,
  action: ManagerAction
): ManagerActionError {
  const info = getAdminErrorInfo(
    error,
    `We couldn't ${action} this manager. Please try again.`
  )

  if (info.code === "RESOURCE_CONFLICT") {
    return {
      code: info.code,
      message:
        "This manager's status changed elsewhere. The list was refreshed so you can review the latest state.",
    }
  }

  if (info.code === "NOT_FOUND") {
    return {
      code: info.code,
      message: "This manager no longer exists. The list was refreshed.",
    }
  }

  return { code: info.code, message: info.message }
}

export function AdminManagersPage() {
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const authSessionId = session?.session.id
  const [retryCount, setRetryCount] = useState(0)
  const [refreshCount, setRefreshCount] = useState(0)
  const [result, setResult] = useState<ManagersResult | null>(null)
  const [pendingAction, setPendingAction] = useState<{
    id: string
    action: ManagerAction
  } | null>(null)
  const [managerToDisable, setManagerToDisable] =
    useState<AdminManager | null>(null)
  const [actionError, setActionError] = useState<ManagerActionError | null>(
    null
  )

  const state: ManagersState =
    !authSessionId
      ? { status: "loading" }
      : result?.sessionId === authSessionId &&
          result.retry === retryCount &&
          result.refresh === refreshCount
        ? result.state
        : { status: "loading" }

  useEffect(() => {
    if (!authSessionId) return

    let active = true
    void getAdminManagers()
      .then((managers) => {
        if (active) {
          setResult({
            sessionId: authSessionId,
            retry: retryCount,
            refresh: refreshCount,
            state: { status: "ready", managers },
          })
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setResult({
            sessionId: authSessionId,
            retry: retryCount,
            refresh: refreshCount,
            state: {
              status: "error",
              error: getAdminErrorInfo(
                error,
                "We couldn't load manager registrations. Please try again."
              ),
            },
          })
        }
      })

    return () => {
      active = false
    }
  }, [authSessionId, retryCount, refreshCount])

  async function handleStatusAction(
    manager: AdminManager,
    action: ManagerAction
  ) {
    if (pendingAction) return

    setPendingAction({ id: manager.id, action })
    setActionError(null)

    try {
      if (action === "activate") {
        const updatedManager = await activateAdminManager(manager.id)
        toast.add({
          title: "Manager activated",
          description: `${updatedManager.name} is now active and can be assigned to a store.`,
          type: "success",
        })
      } else {
        const updatedManager = await disableAdminManager(manager.id)
        toast.add({
          title: "Manager disabled",
          description: `${updatedManager.name} can no longer access the manager dashboard.`,
          type: "success",
        })
      }
      setRefreshCount((count) => count + 1)
    } catch (error) {
      const actionFailure = getManagerActionError(error, action)
      setActionError(actionFailure)
      if (
        actionFailure.code === "RESOURCE_CONFLICT" ||
        actionFailure.code === "NOT_FOUND"
      ) {
        setRefreshCount((count) => count + 1)
      }
    } finally {
      setPendingAction(null)
    }
  }

  return (
    <section aria-labelledby="admin-managers-title" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2
            id="admin-managers-title"
            className="text-xl font-semibold tracking-tight"
          >
            Managers
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Activate pending manager registrations and disable manager accounts.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={Boolean(pendingAction)}
          onClick={() => {
            setActionError(null)
            setRefreshCount((count) => count + 1)
          }}
        >
          <RefreshCw aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {actionError && state.status !== "error" && (
        <Alert
          variant="destructive"
          className="items-center sm:grid-cols-[auto_1fr_auto]"
        >
          <CircleAlert aria-hidden="true" />
          <div>
            <AlertTitle>Manager account could not be updated</AlertTitle>
            <AlertDescription>{actionError.message}</AlertDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setActionError(null)}
          >
            Dismiss
          </Button>
        </Alert>
      )}

      {sessionPending || state.status === "loading" ? (
        <ManagersSkeleton />
      ) : state.status === "error" ? (
        <AdminErrorAlert
          title="Managers could not be loaded"
          error={state.error}
          onRetry={() => setRetryCount((count) => count + 1)}
        />
      ) : state.managers.length === 0 ? (
        <Empty className="min-h-72 border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Users aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>No managers yet</EmptyTitle>
            <EmptyDescription>
              Manager registrations will appear here for activation or
              disabling.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="rounded-2xl border border-border">
          <Table className="min-w-[820px]">
            <TableCaption className="sr-only">
              Registered store managers
            </TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Manager</TableHead>
                <TableHead scope="col">Status</TableHead>
                <TableHead scope="col">Store assignment</TableHead>
                <TableHead scope="col">Registered</TableHead>
                <TableHead scope="col" className="text-right">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {state.managers.map((manager) => {
                const isPendingAction = pendingAction?.id === manager.id
                const isBusy = Boolean(pendingAction)

                return (
                  <TableRow key={manager.id}>
                    <TableCell>
                      <div className="space-y-0.5 whitespace-normal">
                        <p className="font-medium">{manager.name}</p>
                        <p className="break-all text-xs text-muted-foreground">
                          {manager.email}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          manager.status === "active"
                            ? "default"
                            : manager.status === "pending"
                              ? "secondary"
                              : "destructive"
                        }
                      >
                        {statusLabels[manager.status]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {manager.storeName ? (
                        <span>{manager.storeName}</span>
                      ) : (
                        <span className="text-muted-foreground">
                          Not assigned
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <time
                        dateTime={manager.createdAt}
                        className="text-sm text-muted-foreground"
                      >
                        {formatDate(manager.createdAt)}
                      </time>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        {manager.status === "pending" && (
                          <Button
                            type="button"
                            size="sm"
                            disabled={isBusy}
                            onClick={() =>
                              void handleStatusAction(manager, "activate")
                            }
                            aria-label={`Activate ${manager.name}`}
                          >
                            {isPendingAction &&
                            pendingAction?.action === "activate" ? (
                              <Spinner aria-hidden="true" />
                            ) : (
                              <CircleCheck aria-hidden="true" />
                            )}
                            Activate
                          </Button>
                        )}
                        {manager.status !== "disabled" && (
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => {
                              setActionError(null)
                              setManagerToDisable(manager)
                            }}
                            aria-label={`Disable ${manager.name}`}
                          >
                            {isPendingAction &&
                            pendingAction?.action === "disable" ? (
                              <Spinner aria-hidden="true" />
                            ) : (
                              <Ban aria-hidden="true" />
                            )}
                            Disable
                          </Button>
                        )}
                        {manager.status === "disabled" && (
                          <span className="text-xs text-muted-foreground">
                            No actions available
                          </span>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {managerToDisable && (
        <AlertDialog
          open
          onOpenChange={(open) => {
            if (!open && !pendingAction) {
              setManagerToDisable(null)
            }
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                Disable {managerToDisable.name}?
              </AlertDialogTitle>
              <AlertDialogDescription>
                Disabling this manager blocks their account and prevents access
                to manager tools. This dashboard cannot re-enable a disabled
                manager, and their store assignment is retained on the store
                record.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={Boolean(pendingAction)}>
                Keep enabled
              </AlertDialogCancel>
              <Button
                type="button"
                variant="destructive"
                disabled={Boolean(pendingAction)}
                onClick={() => {
                  const manager = managerToDisable
                  setManagerToDisable(null)
                  void handleStatusAction(manager, "disable")
                }}
              >
                <Ban aria-hidden="true" />
                Disable manager
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </section>
  )
}
