"use client"

import { useEffect, useState, type FormEvent } from "react"
import {
  Ban,
  CircleAlert,
  FolderTree,
  Pencil,
  Plus,
  RefreshCw,
  Search,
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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select"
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
import { AdminCategoryFormDialog } from "@/components/admin/admin-category-form-dialog"
import {
  deactivateAdminCategory,
  getAdminCategories,
  type AdminCategory,
  type AdminCategoryPage,
  type AdminCategorySort,
} from "@/lib/api/admin"
import { authClient } from "@/lib/auth-client"

const PAGE_SIZE = 20

type CategoriesState =
  | { status: "loading" }
  | { status: "error"; error: AdminApiErrorInfo }
  | { status: "ready"; data: AdminCategoryPage }

type CategoriesResult = {
  sessionId: string
  page: number
  q: string
  sort: AdminCategorySort
  retry: number
  refresh: number
  state: Exclude<CategoriesState, { status: "loading" }>
}

function CategoriesSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-busy="true">
      <span className="sr-only">Loading categories</span>
      <Skeleton className="h-10 w-full max-w-md rounded-xl" />
      <Skeleton className="h-80 w-full rounded-2xl" />
    </div>
  )
}

function CategoryThumbnail({
  imageUrl,
  name,
}: {
  imageUrl: string | null
  name: string
}) {
  const [imageFailed, setImageFailed] = useState(false)

  if (!imageUrl || imageFailed) {
    return (
      <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted text-muted-foreground">
        <FolderTree aria-hidden="true" className="size-5" />
      </div>
    )
  }

  return (
    <div className="size-10 shrink-0 overflow-hidden rounded-lg bg-muted">
      {/* eslint-disable-next-line @next/next/no-img-element -- Category images use backend-uploaded dynamic hosts; avoid enabling an unrestricted Next image host pattern. */}
      <img
        src={imageUrl}
        alt=""
        aria-hidden="true"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setImageFailed(true)}
        className="size-full object-cover"
        title={name}
      />
    </div>
  )
}

export function AdminCategoriesPage() {
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const authSessionId = session?.session.id
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState("")
  const [q, setQ] = useState("")
  const [sort, setSort] = useState<AdminCategorySort>("createdAt:desc")
  const [retryCount, setRetryCount] = useState(0)
  const [refreshCount, setRefreshCount] = useState(0)
  const [result, setResult] = useState<CategoriesResult | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editingCategory, setEditingCategory] = useState<AdminCategory | null>(
    null
  )
  const [formKey, setFormKey] = useState(0)
  const [categoryToDeactivate, setCategoryToDeactivate] =
    useState<AdminCategory | null>(null)
  const [deactivatingId, setDeactivatingId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<AdminApiErrorInfo | null>(null)

  const state: CategoriesState =
    !authSessionId
      ? { status: "loading" }
      : result?.sessionId === authSessionId &&
          result.page === page &&
          result.q === q &&
          result.sort === sort &&
          result.retry === retryCount &&
          result.refresh === refreshCount
        ? result.state
        : { status: "loading" }

  useEffect(() => {
    if (!authSessionId) return

    let active = true
    void getAdminCategories({ page, limit: PAGE_SIZE, q, sort })
      .then((data) => {
        if (active) {
          setResult({
            sessionId: authSessionId,
            page,
            q,
            sort,
            retry: retryCount,
            refresh: refreshCount,
            state: { status: "ready", data },
          })
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setResult({
            sessionId: authSessionId,
            page,
            q,
            sort,
            retry: retryCount,
            refresh: refreshCount,
            state: {
              status: "error",
              error: getAdminErrorInfo(
                error,
                "We couldn't load categories. Please try again."
              ),
            },
          })
        }
      })

    return () => {
      active = false
    }
  }, [authSessionId, page, q, sort, retryCount, refreshCount])

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setQ(searchInput.trim())
    setPage(1)
    setActionError(null)
  }

  function clearSearch() {
    setSearchInput("")
    setQ("")
    setPage(1)
    setActionError(null)
  }

  function openCreateForm() {
    setEditingCategory(null)
    setFormKey((key) => key + 1)
    setFormOpen(true)
  }

  function openEditForm(category: AdminCategory) {
    setEditingCategory(category)
    setFormKey((key) => key + 1)
    setFormOpen(true)
  }

  function handleSaved(
    savedCategory: AdminCategory,
    mode: "created" | "updated"
  ) {
    setFormOpen(false)
    toast.add({
      title: mode === "created" ? "Category created" : "Category updated",
      description:
        mode === "created"
          ? `${savedCategory.name} is now available in the catalogue.`
          : `${savedCategory.name} has been updated.`,
      type: "success",
    })
    if (mode === "created") {
      setPage(1)
    }
    setRefreshCount((count) => count + 1)
  }

  async function handleDeactivate(category: AdminCategory) {
    if (deactivatingId) return

    setDeactivatingId(category.id)
    setActionError(null)
    try {
      await deactivateAdminCategory(category.id)
      toast.add({
        title: "Category deactivated",
        description: `${category.name} is now inactive and hidden from the storefront.`,
        type: "success",
      })
      setCategoryToDeactivate(null)
      setRefreshCount((count) => count + 1)
    } catch (error) {
      setCategoryToDeactivate(null)
      const info = getAdminErrorInfo(
        error,
        "We couldn't deactivate this category. Please try again."
      )
      setActionError(info)
      if (info.code === "NOT_FOUND" || info.code === "RESOURCE_CONFLICT") {
        setRefreshCount((count) => count + 1)
      }
    } finally {
      setDeactivatingId(null)
    }
  }

  function goToPage(nextPage: number) {
    setPage(nextPage)
    setActionError(null)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  return (
    <section aria-labelledby="admin-categories-title" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2
            id="admin-categories-title"
            className="text-xl font-semibold tracking-tight"
          >
            Categories
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Create and edit catalogue categories, and deactivate categories
            that should no longer appear in the storefront.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={Boolean(deactivatingId)}
            onClick={() => {
              setActionError(null)
              setRefreshCount((count) => count + 1)
            }}
          >
            <RefreshCw aria-hidden="true" />
            Refresh
          </Button>
          {state.status === "ready" && (
            <Button type="button" onClick={openCreateForm}>
              <Plus aria-hidden="true" />
              Add category
            </Button>
          )}
        </div>
      </div>

      {actionError && state.status !== "error" && (
        <Alert
          variant="destructive"
          className="items-center sm:grid-cols-[auto_1fr_auto]"
        >
          <CircleAlert aria-hidden="true" />
          <div>
            <AlertTitle>Category action could not be completed</AlertTitle>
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

      <form
        role="search"
        noValidate
        onSubmit={handleSearchSubmit}
        className="flex flex-wrap items-end gap-3"
      >
        <div className="min-w-56 flex-1 space-y-2">
          <Label htmlFor="admin-category-search">Search categories</Label>
          <Input
            id="admin-category-search"
            name="q"
            type="search"
            maxLength={100}
            placeholder="Name, slug, or description"
            value={searchInput}
            onChange={(event) => setSearchInput(event.currentTarget.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="admin-category-sort">Sort</Label>
          <NativeSelect
            id="admin-category-sort"
            name="sort"
            className="w-48"
            value={sort}
            onChange={(event) => {
              setSort(event.currentTarget.value as AdminCategorySort)
              setPage(1)
              setActionError(null)
            }}
          >
            <NativeSelectOption value="createdAt:desc">
              Newest first
            </NativeSelectOption>
            <NativeSelectOption value="name:asc">
              Name A–Z
            </NativeSelectOption>
            <NativeSelectOption value="name:desc">
              Name Z–A
            </NativeSelectOption>
          </NativeSelect>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="outline">
            <Search aria-hidden="true" />
            Search
          </Button>
          {(q || searchInput) && (
            <Button type="button" variant="ghost" onClick={clearSearch}>
              Clear
            </Button>
          )}
        </div>
      </form>

      {sessionPending || state.status === "loading" ? (
        <CategoriesSkeleton />
      ) : state.status === "error" ? (
        <AdminErrorAlert
          title="Categories could not be loaded"
          error={state.error}
          onRetry={() => setRetryCount((count) => count + 1)}
        />
      ) : state.data.categories.length === 0 ? (
        <Empty className="min-h-72 border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FolderTree aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>
              {q ? "No categories match your search" : "No categories yet"}
            </EmptyTitle>
            <EmptyDescription>
              {q
                ? `No categories matched "${q}". Try a different search or clear it.`
                : "Create the first category so managers can add products to the catalogue."}
            </EmptyDescription>
          </EmptyHeader>
          {q ? (
            <Button type="button" variant="outline" onClick={clearSearch}>
              Clear search
            </Button>
          ) : (
            <Button type="button" onClick={openCreateForm}>
              <Plus aria-hidden="true" />
              Add category
            </Button>
          )}
        </Empty>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground" aria-live="polite">
              Showing {state.data.categories.length} of {state.data.total}{" "}
              categories
            </p>
            {state.data.totalPages > 1 && (
              <p className="text-sm text-muted-foreground">
                Page {state.data.page} of {state.data.totalPages}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-border">
            <Table className="min-w-[760px]">
              <TableCaption className="sr-only">
                Catalogue categories, including inactive ones
              </TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Category</TableHead>
                  <TableHead scope="col">Description</TableHead>
                  <TableHead scope="col">Status</TableHead>
                  <TableHead scope="col" className="text-right">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {state.data.categories.map((category) => {
                  const isDeactivating = deactivatingId === category.id
                  const isBusy = Boolean(deactivatingId)

                  return (
                    <TableRow key={category.id}>
                      <TableCell>
                        <div className="flex min-w-0 items-center gap-3">
                          <CategoryThumbnail
                            key={`${category.id}-${category.imageUrl ?? "none"}`}
                            imageUrl={category.imageUrl}
                            name={category.name}
                          />
                          <div className="min-w-0 max-w-56 whitespace-normal">
                            <p className="font-medium">{category.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {category.slug}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {category.description ? (
                          <p className="max-w-72 truncate text-sm text-muted-foreground">
                            {category.description}
                          </p>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={category.isActive ? "default" : "secondary"}
                        >
                          {category.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => openEditForm(category)}
                            aria-label={`Edit ${category.name}`}
                          >
                            <Pencil aria-hidden="true" />
                            Edit
                          </Button>
                          {category.isActive && (
                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => {
                                setActionError(null)
                                setCategoryToDeactivate(category)
                              }}
                              aria-label={`Deactivate ${category.name}`}
                            >
                              {isDeactivating ? (
                                <Spinner aria-hidden="true" />
                              ) : (
                                <Ban aria-hidden="true" />
                              )}
                              Deactivate
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>

          {state.data.totalPages > 1 && (
            <nav
              className="flex items-center justify-center gap-3"
              aria-label="Category pages"
            >
              <Button
                type="button"
                variant="outline"
                onClick={() => goToPage(page - 1)}
                disabled={page <= 1 || Boolean(deactivatingId)}
              >
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {state.data.page} of {state.data.totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                onClick={() => goToPage(page + 1)}
                disabled={
                  page >= state.data.totalPages || Boolean(deactivatingId)
                }
              >
                Next
              </Button>
            </nav>
          )}
        </>
      )}

      {formOpen && (
        <AdminCategoryFormDialog
          key={formKey}
          category={editingCategory}
          onOpenChange={setFormOpen}
          onSaved={handleSaved}
        />
      )}

      {categoryToDeactivate && (
        <AlertDialog
          open
          onOpenChange={(open) => {
            if (!open && !deactivatingId) {
              setCategoryToDeactivate(null)
            }
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                Deactivate {categoryToDeactivate.name}?
              </AlertDialogTitle>
              <AlertDialogDescription>
                This is a soft state change: the category and its products are
                hidden from public product listings, cart results, and new
                orders, while existing products and historical order snapshots
                are preserved. This dashboard does not provide a way to
                reactivate a category.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={Boolean(deactivatingId)}>
                Keep active
              </AlertDialogCancel>
              <Button
                type="button"
                variant="destructive"
                disabled={Boolean(deactivatingId)}
                onClick={() => {
                  const category = categoryToDeactivate
                  setCategoryToDeactivate(null)
                  void handleDeactivate(category)
                }}
              >
                <Ban aria-hidden="true" />
                Deactivate category
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </section>
  )
}
