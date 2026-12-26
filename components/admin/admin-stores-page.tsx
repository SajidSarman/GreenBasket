"use client"

import { useEffect, useState } from "react"
import {
  Building2,
  CircleAlert,
  Pencil,
  Plus,
  RefreshCw,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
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
import { AdminStoreFormDialog } from "@/components/admin/admin-store-form-dialog"
import {
  getAdminManagers,
  getAdminStores,
  type AdminManager,
  type AdminStore,
} from "@/lib/api/admin"
import { authClient } from "@/lib/auth-client"

type StoresState =
  | { status: "loading" }
  | { status: "error"; error: AdminApiErrorInfo }
  | { status: "ready"; stores: AdminStore[]; managers: AdminManager[] }

type StoresResult = {
  sessionId: string
  retry: number
  refresh: number
  state: Exclude<StoresState, { status: "loading" }>
}

function StoresSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-busy="true">
      <span className="sr-only">Loading stores and manager assignments</span>
      <Skeleton className="h-10 w-full max-w-md rounded-xl" />
      <Skeleton className="h-80 w-full rounded-2xl" />
    </div>
  )
}

export function AdminStoresPage() {
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const authSessionId = session?.session.id
  const [retryCount, setRetryCount] = useState(0)
  const [refreshCount, setRefreshCount] = useState(0)
  const [result, setResult] = useState<StoresResult | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editingStore, setEditingStore] = useState<AdminStore | null>(null)
  const [formKey, setFormKey] = useState(0)

  const state: StoresState =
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
    void Promise.all([getAdminStores(), getAdminManagers()])
      .then(([stores, managers]) => {
        if (active) {
          setResult({
            sessionId: authSessionId,
            retry: retryCount,
            refresh: refreshCount,
            state: { status: "ready", stores, managers },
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
                "We couldn't load stores and managers. Please try again."
              ),
            },
          })
        }
      })

    return () => {
      active = false
    }
  }, [authSessionId, retryCount, refreshCount])

  function openCreateForm() {
    setEditingStore(null)
    setFormKey((key) => key + 1)
    setFormOpen(true)
  }

  function openEditForm(store: AdminStore) {
    setEditingStore(store)
    setFormKey((key) => key + 1)
    setFormOpen(true)
  }

  function handleSaved(savedStore: AdminStore, mode: "created" | "updated") {
    setFormOpen(false)
    toast.add({
      title: mode === "created" ? "Store created" : "Store updated",
      description:
        mode === "created"
          ? `${savedStore.name} is ready with its manager assignment.`
          : `${savedStore.name} has been updated.`,
      type: "success",
    })
    setRefreshCount((count) => count + 1)
  }

  const eligibleManagers =
    state.status === "ready"
      ? state.managers.filter(
          (manager) =>
            manager.status === "active" && manager.storeId === null
        )
      : []
  const canCreateStore =
    state.status === "ready" && eligibleManagers.length > 0

  return (
    <section aria-labelledby="admin-stores-title" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2
            id="admin-stores-title"
            className="text-xl font-semibold tracking-tight"
          >
            Stores
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Create stores, manage their details and status, and assign eligible
            managers.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setRefreshCount((count) => count + 1)}
          >
            <RefreshCw aria-hidden="true" />
            Refresh
          </Button>
          {state.status === "ready" && (
            <Button
              type="button"
              onClick={openCreateForm}
              disabled={!canCreateStore}
            >
              <Plus aria-hidden="true" />
              Add store
            </Button>
          )}
        </div>
      </div>

      {state.status === "ready" && !canCreateStore && (
        <Alert>
          <CircleAlert aria-hidden="true" />
          <AlertTitle>No eligible manager for a new store</AlertTitle>
          <AlertDescription>
            Only active managers without an assigned store can be assigned.
            Activate a pending manager on the Managers page before creating a
            new store.
          </AlertDescription>
        </Alert>
      )}

      {sessionPending || state.status === "loading" ? (
        <StoresSkeleton />
      ) : state.status === "error" ? (
        <AdminErrorAlert
          title="Stores could not be loaded"
          error={state.error}
          onRetry={() => setRetryCount((count) => count + 1)}
        />
      ) : state.stores.length === 0 ? (
        <Empty className="min-h-72 border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Building2 aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>No stores yet</EmptyTitle>
            <EmptyDescription>
              Create the first store and assign an active manager who does not
              have a store yet.
            </EmptyDescription>
          </EmptyHeader>
          {canCreateStore && (
            <Button type="button" onClick={openCreateForm}>
              <Plus aria-hidden="true" />
              Add store
            </Button>
          )}
        </Empty>
      ) : (
        <div className="rounded-2xl border border-border">
          <Table className="min-w-[900px]">
            <TableCaption className="sr-only">
              Stores and their manager assignments
            </TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Store</TableHead>
                <TableHead scope="col">Status</TableHead>
                <TableHead scope="col">Manager</TableHead>
                <TableHead scope="col">Contact</TableHead>
                <TableHead scope="col" className="text-right">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {state.stores.map((store) => {
                const assignedManager = state.managers.find(
                  (manager) => manager.id === store.managerId
                )

                return (
                  <TableRow key={store.id}>
                    <TableCell>
                      <div className="max-w-64 space-y-0.5 whitespace-normal">
                        <p className="font-medium">{store.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {store.slug}
                        </p>
                        {store.address && (
                          <p className="text-xs text-muted-foreground">
                            {store.address}
                          </p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          store.status === "active" ? "default" : "secondary"
                        }
                      >
                        {store.status === "active" ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="max-w-64 space-y-0.5 whitespace-normal">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-medium">
                            {assignedManager?.name ?? "Assigned manager"}
                          </span>
                          {assignedManager?.status === "disabled" && (
                            <Badge variant="destructive">Disabled</Badge>
                          )}
                        </div>
                        {assignedManager && (
                          <p className="break-all text-xs text-muted-foreground">
                            {assignedManager.email}
                          </p>
                        )}
                        <p className="break-all font-mono text-xs text-muted-foreground">
                          {store.managerId}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>
                      {store.contact ? (
                        <span className="whitespace-normal">
                          {store.contact}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEditForm(store)}
                        >
                          <Pencil aria-hidden="true" />
                          Edit
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {formOpen && state.status === "ready" && (
        <AdminStoreFormDialog
          key={formKey}
          store={editingStore}
          managers={state.managers}
          onOpenChange={setFormOpen}
          onSaved={handleSaved}
        />
      )}
    </section>
  )
}
