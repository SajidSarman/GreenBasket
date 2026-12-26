"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import {
  Ban,
  CircleAlert,
  Package,
  PackageOpen,
  Pencil,
  Plus,
  TriangleAlert,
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
  ManagerAccessState,
  getManagerErrorInfo,
  type ManagerApiErrorInfo,
} from "@/components/manager/manager-feedback"
import {
  ManagerProductFormDialog,
  type ManagerCategoriesState,
} from "@/components/manager/manager-product-form-dialog"
import {
  deactivateManagerProduct,
  getManagerProducts,
  type ManagerProduct,
  type ManagerProductPage,
} from "@/lib/api/manager"
import { getProductCategories } from "@/lib/api/products"
import { authClient } from "@/lib/auth-client"
import { formatPrice } from "@/lib/format-price"

const PAGE_SIZE = 10

type ProductsState =
  | { status: "loading" }
  | { status: "error"; error: ManagerApiErrorInfo }
  | { status: "ready"; data: ManagerProductPage }

type ProductsResult = {
  sessionId: string
  page: number
  retry: number
  refresh: number
  state: Exclude<ProductsState, { status: "loading" }>
}

function ProductsSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-busy="true">
      <span className="sr-only">Loading store products</span>
      <Skeleton className="h-10 w-full max-w-md rounded-xl" />
      <Skeleton className="h-80 w-full rounded-2xl" />
    </div>
  )
}

function ProductThumbnail({
  productId,
  imageUrl,
  name,
}: {
  productId: string
  imageUrl: string
  name: string
}) {
  const [imageFailed, setImageFailed] = useState(false)

  return (
    <Link
      href={`/shop/${productId}`}
      aria-label={`View public page for ${name}`}
      className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {!imageFailed ? (
        /* eslint-disable-next-line @next/next/no-img-element -- Product images use backend-uploaded dynamic hosts; avoid enabling an unrestricted Next image host pattern. */
        <img
          src={imageUrl}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
          className="size-full object-cover"
        />
      ) : (
        <PackageOpen aria-hidden="true" className="size-7" strokeWidth={1.4} />
      )}
    </Link>
  )
}

function StockBadge({ stock }: { stock: number }) {
  if (stock === 0) {
    return <Badge variant="destructive">Out of stock</Badge>
  }
  if (stock <= 5) {
    return (
      <Badge
        variant="secondary"
        className="bg-amber-500/15 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300"
      >
        <TriangleAlert aria-hidden="true" data-icon="inline-start" />
        Low stock
      </Badge>
    )
  }

  return <Badge variant="outline">In stock</Badge>
}

export function ManagerProductsPage() {
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const authSessionId = session?.session.id
  const [page, setPage] = useState(1)
  const [retryCount, setRetryCount] = useState(0)
  const [refreshCount, setRefreshCount] = useState(0)
  const [result, setResult] = useState<ProductsResult | null>(null)

  const [categoriesState, setCategoriesState] =
    useState<ManagerCategoriesState>({ status: "loading" })
  const [categoriesRetryCount, setCategoriesRetryCount] = useState(0)

  const [formOpen, setFormOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<ManagerProduct | null>(
    null
  )
  const [formKey, setFormKey] = useState(0)

  const [productToDeactivate, setProductToDeactivate] =
    useState<ManagerProduct | null>(null)
  const [deactivatingId, setDeactivatingId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const state: ProductsState =
    !authSessionId
      ? { status: "loading" }
      : result?.sessionId === authSessionId &&
          result.page === page &&
          result.retry === retryCount &&
          result.refresh === refreshCount
        ? result.state
        : { status: "loading" }

  useEffect(() => {
    let active = true
    void getProductCategories()
      .then((categories) => {
        if (active) {
          setCategoriesState({ status: "ready", categories })
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setCategoriesState({
            status: "error",
            message:
              error instanceof Error && error.message
                ? error.message
                : "We couldn't load active categories.",
          })
        }
      })

    return () => {
      active = false
    }
  }, [categoriesRetryCount])

  useEffect(() => {
    if (!authSessionId) return

    let active = true
    void getManagerProducts({ page, limit: PAGE_SIZE })
      .then((data) => {
        if (active) {
          setResult({
            sessionId: authSessionId,
            page,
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
            retry: retryCount,
            refresh: refreshCount,
            state: {
              status: "error",
              error: getManagerErrorInfo(
                error,
                "We couldn't load your store products. Please try again."
              ),
            },
          })
        }
      })

    return () => {
      active = false
    }
  }, [authSessionId, page, retryCount, refreshCount])

  function retryCategories() {
    setCategoriesState({ status: "loading" })
    setCategoriesRetryCount((count) => count + 1)
  }

  function openCreateForm() {
    setEditingProduct(null)
    setFormKey((key) => key + 1)
    setFormOpen(true)
  }

  function openEditForm(product: ManagerProduct) {
    setEditingProduct(product)
    setFormKey((key) => key + 1)
    setFormOpen(true)
  }

  function handleSaved(
    savedProduct: ManagerProduct,
    mode: "created" | "updated"
  ) {
    setFormOpen(false)
    toast.add({
      title: mode === "created" ? "Product added" : "Product updated",
      description:
        mode === "created"
          ? `${savedProduct.name} is now in your store catalogue.`
          : `${savedProduct.name} has been updated.`,
      type: "success",
    })
    if (mode === "created") {
      setPage(1)
    }
    setRefreshCount((count) => count + 1)
  }

  async function handleDeactivate(product: ManagerProduct) {
    if (deactivatingId) return

    setDeactivatingId(product.id)
    setActionError(null)
    try {
      await deactivateManagerProduct(product.id)
      toast.add({
        title: "Product deactivated",
        description: `${product.name} is now inactive and hidden from the storefront.`,
        type: "success",
      })
      setProductToDeactivate(null)
      setRefreshCount((count) => count + 1)
    } catch (error) {
      setProductToDeactivate(null)
      const info = getManagerErrorInfo(
        error,
        "We couldn't deactivate this product. Please try again."
      )
      setActionError(info.message)
      if (
        info.code === "NOT_FOUND" ||
        info.code === "MANAGER_STORE_NOT_ASSIGNED"
      ) {
        setRefreshCount((count) => count + 1)
      }
    } finally {
      setDeactivatingId(null)
    }
  }

  function goToPage(nextPage: number) {
    setPage(nextPage)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  return (
    <section aria-labelledby="manager-products-title" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2
            id="manager-products-title"
            className="text-xl font-semibold tracking-tight"
          >
            Products
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage the product catalogue for your assigned store.
          </p>
        </div>
        {state.status === "ready" && (
          <Button type="button" onClick={openCreateForm}>
            <Plus aria-hidden="true" />
            Add product
          </Button>
        )}
      </div>

      {actionError && state.status !== "error" && (
        <Alert
          variant="destructive"
          className="items-center sm:grid-cols-[auto_1fr_auto]"
        >
          <CircleAlert aria-hidden="true" />
          <div>
            <AlertTitle>Product action could not be completed</AlertTitle>
            <AlertDescription>{actionError}</AlertDescription>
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
        <ProductsSkeleton />
      ) : state.status === "error" ? (
        <ManagerAccessState
          title="Store products could not be loaded"
          error={state.error}
          onRetry={() => setRetryCount((count) => count + 1)}
        />
      ) : state.data.products.length === 0 ? (
        <Empty className="min-h-72 border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Package aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>No products yet</EmptyTitle>
            <EmptyDescription>
              Add your first product to start selling in your assigned store.
            </EmptyDescription>
          </EmptyHeader>
          <Button type="button" onClick={openCreateForm}>
            <Plus aria-hidden="true" />
            Add product
          </Button>
        </Empty>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground" aria-live="polite">
              Showing {state.data.products.length} of {state.data.total}{" "}
              products
            </p>
            {state.data.totalPages > 1 && (
              <p className="text-sm text-muted-foreground">
                Page {state.data.page} of {state.data.totalPages}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-border">
            <Table className="min-w-[860px]">
              <TableCaption className="sr-only">
                Products in your assigned store
              </TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Product</TableHead>
                  <TableHead scope="col">Category</TableHead>
                  <TableHead scope="col">Price</TableHead>
                  <TableHead scope="col">Stock</TableHead>
                  <TableHead scope="col">Status</TableHead>
                  <TableHead scope="col" className="text-right">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {state.data.products.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell>
                      <div className="flex min-w-0 items-center gap-3">
                        <ProductThumbnail
                          key={`${product.id}-${product.imageUrl}`}
                          productId={product.id}
                          imageUrl={product.imageUrl}
                          name={product.name}
                        />
                        <div className="min-w-0 max-w-64 whitespace-normal">
                          <p className="font-medium">
                            <Link
                              href={`/shop/${product.id}`}
                              className="rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              {product.name}
                            </Link>
                          </p>
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            {product.slug} · {product.unit}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{product.categoryName}</TableCell>
                    <TableCell>
                      {product.discountPrice !== undefined ? (
                        <div className="space-y-0.5">
                          <p className="font-medium">
                            {formatPrice(product.discountPrice)}
                          </p>
                          <p className="text-xs text-muted-foreground line-through">
                            {formatPrice(product.price)}
                          </p>
                        </div>
                      ) : (
                        <p className="font-medium">
                          {formatPrice(product.price)}
                        </p>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        <span className="font-medium tabular-nums">
                          {product.stock}
                        </span>
                        <StockBadge stock={product.stock} />
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={product.isActive ? "default" : "secondary"}
                      >
                        {product.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEditForm(product)}
                        >
                          <Pencil aria-hidden="true" />
                          Edit
                        </Button>
                        {product.isActive && (
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            disabled={deactivatingId === product.id}
                            onClick={() => {
                              setActionError(null)
                              setProductToDeactivate(product)
                            }}
                          >
                            {deactivatingId === product.id ? (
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
                ))}
              </TableBody>
            </Table>
          </div>

          {state.data.totalPages > 1 && (
            <nav
              className="flex items-center justify-center gap-3"
              aria-label="Product pages"
            >
              <Button
                type="button"
                variant="outline"
                onClick={() => goToPage(page - 1)}
                disabled={page <= 1}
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
                disabled={page >= state.data.totalPages}
              >
                Next
              </Button>
            </nav>
          )}
        </>
      )}

      {formOpen && (
        <ManagerProductFormDialog
          key={formKey}
          product={editingProduct}
          categoriesState={categoriesState}
          onRetryCategories={retryCategories}
          onOpenChange={setFormOpen}
          onSaved={handleSaved}
        />
      )}

      {productToDeactivate && (
        <AlertDialog
          open
          onOpenChange={(open) => {
            if (!open && !deactivatingId) {
              setProductToDeactivate(null)
            }
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                Deactivate {productToDeactivate.name}?
              </AlertDialogTitle>
              <AlertDialogDescription>
                This product will be marked inactive and hidden from public
                storefront results. Existing order history stays intact. You
                can still edit the product later.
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
                onClick={() => void handleDeactivate(productToDeactivate)}
              >
                {deactivatingId ? (
                  <>
                    <Spinner aria-hidden="true" />
                    Deactivating…
                  </>
                ) : (
                  <>
                    <Ban aria-hidden="true" />
                    Deactivate product
                  </>
                )}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </section>
  )
}
