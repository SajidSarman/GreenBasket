"use client"

import { useEffect, useMemo, useState, type FormEvent } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { PackageOpen, Search } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  ProductCard,
  ProductCardSkeleton,
} from "@/components/products/product-card"
import {
  getProductCategories,
  getShopProducts,
  type ProductCategory,
  type ProductListFilters,
  type ProductListPage,
} from "@/lib/api/products"
import { authClient } from "@/lib/auth-client"

const PAGE_SIZE = 12

type AvailabilityFilter = "all" | "in_stock" | "out_of_stock"
const availabilityLabels: Record<AvailabilityFilter, string> = {
  all: "All products",
  in_stock: "In stock",
  out_of_stock: "Out of stock",
}
type ProductState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; page: ProductListPage }
type CategoryState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; categories: ProductCategory[] }

function parseMinorUnits(value: string | null) {
  if (value === null || !/^\d+$/.test(value)) return undefined

  const minorUnits = Number(value)
  return Number.isSafeInteger(minorUnits) ? minorUnits : undefined
}

function parsePage(value: string | null) {
  if (value === null || !/^\d+$/.test(value)) return 1

  const page = Number(value)
  return Number.isSafeInteger(page) && page > 0 ? page : 1
}

function parseFilters(query: string): ProductListFilters {
  const params = new URLSearchParams(query)
  const availability = params.get("availability")

  return {
    q: params.get("q")?.trim().slice(0, 100) ?? "",
    category: params.get("category") || undefined,
    minPrice: parseMinorUnits(params.get("minPrice")),
    maxPrice: parseMinorUnits(params.get("maxPrice")),
    availability:
      availability === "in_stock" || availability === "out_of_stock"
        ? availability
        : undefined,
    page: parsePage(params.get("page")),
    limit: PAGE_SIZE,
  }
}

function minorUnitsToBdtInput(minorUnits: number | undefined) {
  if (minorUnits === undefined) return ""

  return `${Math.floor(minorUnits / 100)}.${String(minorUnits % 100).padStart(2, "0")}`
}

function parseBdtInput(value: string, label: string) {
  const trimmed = value.trim()
  if (trimmed === "") return { value: undefined, error: null }

  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(trimmed)
  if (!match) {
    return {
      value: undefined,
      error: `${label} must be a non-negative BDT amount with at most two decimal places.`,
    }
  }

  const taka = Number(match[1])
  const poisha = Number((match[2] ?? "").padEnd(2, "0"))
  const valueInPoisha = taka * 100 + poisha
  if (!Number.isSafeInteger(valueInPoisha)) {
    return { value: undefined, error: `${label} is too large.` }
  }

  return { value: valueInPoisha, error: null }
}

function buildShopHref(
  pathname: string,
  filters: ProductListFilters,
  page = filters.page
) {
  const params = new URLSearchParams()
  if (filters.q) params.set("q", filters.q)
  if (filters.category) params.set("category", filters.category)
  if (filters.minPrice !== undefined) {
    params.set("minPrice", String(filters.minPrice))
  }
  if (filters.maxPrice !== undefined) {
    params.set("maxPrice", String(filters.maxPrice))
  }
  if (filters.availability) params.set("availability", filters.availability)
  if (page > 1) params.set("page", String(page))

  const query = params.toString()
  return query ? `${pathname}?${query}` : pathname
}

function ShopFilters({
  filters,
  categoryState,
  onApply,
  onClear,
}: {
  filters: ProductListFilters
  categoryState: CategoryState
  onApply: (filters: ProductListFilters) => void
  onClear: () => void
}) {
  const [searchText, setSearchText] = useState(filters.q)
  const [categoryId, setCategoryId] = useState(filters.category ?? "all")
  const [minimumPrice, setMinimumPrice] = useState(
    minorUnitsToBdtInput(filters.minPrice)
  )
  const [maximumPrice, setMaximumPrice] = useState(
    minorUnitsToBdtInput(filters.maxPrice)
  )
  const [availability, setAvailability] = useState<AvailabilityFilter>(
    filters.availability ?? "all"
  )
  const [validationError, setValidationError] = useState<string | null>(null)

  function getCategoryLabel() {
    if (categoryState.status === "loading") return "Loading categories…"
    if (categoryId === "all") return "All categories"
    if (categoryState.status !== "ready") return "Selected category"

    return (
      categoryState.categories.find(
        (category) => category.id === categoryId
      )?.name ?? "Selected category"
    )
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const minPriceResult = parseBdtInput(minimumPrice, "Minimum price")
    const maxPriceResult = parseBdtInput(maximumPrice, "Maximum price")
    const error = minPriceResult.error ?? maxPriceResult.error
    if (error) {
      setValidationError(error)
      return
    }
    if (
      minPriceResult.value !== undefined &&
      maxPriceResult.value !== undefined &&
      minPriceResult.value > maxPriceResult.value
    ) {
      setValidationError("Minimum price cannot be greater than maximum price.")
      return
    }

    setValidationError(null)
    onApply({
      q: searchText.trim().slice(0, 100),
      category: categoryId === "all" ? undefined : categoryId,
      minPrice: minPriceResult.value,
      maxPrice: maxPriceResult.value,
      availability: availability === "all" ? undefined : availability,
      page: 1,
      limit: PAGE_SIZE,
    })
  }

  return (
    <form
      onSubmit={applyFilters}
      className="mb-8 grid gap-4 rounded-2xl border border-border bg-card p-5 sm:grid-cols-2 lg:grid-cols-6"
    >
      <label className="space-y-2 sm:col-span-2 lg:col-span-2">
        <span className="text-sm font-medium">Search products</span>
        <Input
          type="search"
          maxLength={100}
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          placeholder="Search groceries"
        />
      </label>

      <label className="space-y-2">
        <span className="text-sm font-medium">Category</span>
        <Select
          value={categoryId}
          onValueChange={(value) => setCategoryId(value ?? "all")}
          disabled={categoryState.status !== "ready"}
        >
          <SelectTrigger className="w-full" aria-label="Filter by category">
            <SelectValue>{getCategoryLabel()}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {categoryState.status === "ready" &&
              categoryState.categories.map((category) => (
                <SelectItem key={category.id} value={category.id}>
                  {category.name}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
      </label>

      <label className="space-y-2">
        <span className="text-sm font-medium">Availability</span>
        <Select
          value={availability}
          onValueChange={(value) => {
            if (
              value === "all" ||
              value === "in_stock" ||
              value === "out_of_stock"
            ) {
              setAvailability(value)
            }
          }}
        >
          <SelectTrigger className="w-full" aria-label="Filter by availability">
            <SelectValue>{availabilityLabels[availability]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All products</SelectItem>
            <SelectItem value="in_stock">In stock</SelectItem>
            <SelectItem value="out_of_stock">Out of stock</SelectItem>
          </SelectContent>
        </Select>
      </label>

      <label className="space-y-2">
        <span className="text-sm font-medium">Min price (BDT)</span>
        <Input
          type="number"
          min="0"
          step="0.01"
          inputMode="decimal"
          value={minimumPrice}
          onChange={(event) => setMinimumPrice(event.target.value)}
          placeholder="0.00"
          aria-invalid={validationError !== null}
        />
      </label>

      <label className="space-y-2">
        <span className="text-sm font-medium">Max price (BDT)</span>
        <Input
          type="number"
          min="0"
          step="0.01"
          inputMode="decimal"
          value={maximumPrice}
          onChange={(event) => setMaximumPrice(event.target.value)}
          placeholder="0.00"
          aria-invalid={validationError !== null}
        />
      </label>

      <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-6">
        <Button type="submit">
          <Search aria-hidden="true" />
          Search
        </Button>
        <Button type="button" variant="outline" onClick={onClear}>
          Clear filters
        </Button>
      </div>
      {validationError && (
        <p
          className="text-sm text-destructive sm:col-span-2 lg:col-span-6"
          role="alert"
        >
          {validationError}
        </p>
      )}
    </form>
  )
}

export function ShopPageSkeleton() {
  return (
    <main className="flex-1">
      <header className="gb-container pt-10 pb-8 sm:pt-14">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="mt-3 h-10 w-64" />
        <Skeleton className="mt-3 h-5 w-full max-w-xl" />
      </header>
      <section className="gb-container pb-16">
        <Skeleton className="mb-8 h-40 rounded-2xl" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <ProductCardSkeleton key={index} />
          ))}
        </div>
      </section>
    </main>
  )
}

export function ShopPage() {
  const pathname = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()
  const query = searchParams.toString()
  const filters = useMemo(() => parseFilters(query), [query])
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const [productRetry, setProductRetry] = useState(0)
  const [productResult, setProductResult] = useState<{
    query: string
    retry: number
    state: Exclude<ProductState, { status: "loading" }>
  } | null>(null)
  const productState =
    productResult?.query === query && productResult.retry === productRetry
      ? productResult.state
      : ({ status: "loading" } as const)
  const [categoryRetry, setCategoryRetry] = useState(0)
  const [categoryResult, setCategoryResult] = useState<{
    retry: number
    state: Exclude<CategoryState, { status: "loading" }>
  } | null>(null)
  const categoryState =
    categoryResult?.retry === categoryRetry
      ? categoryResult.state
      : ({ status: "loading" } as const)

  useEffect(() => {
    let active = true

    void getShopProducts(filters)
      .then((page) => {
        if (active) {
          setProductResult({
            query,
            retry: productRetry,
            state: { status: "ready", page },
          })
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setProductResult({
            query,
            retry: productRetry,
            state: {
              status: "error",
              message:
                error instanceof Error
                  ? error.message
                  : "We couldn't load products. Please try again.",
            },
          })
        }
      })

    return () => {
      active = false
    }
  }, [filters, productRetry, query])

  useEffect(() => {
    let active = true

    void getProductCategories()
      .then((categories) => {
        if (active) {
          setCategoryResult({
            retry: categoryRetry,
            state: { status: "ready", categories },
          })
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setCategoryResult({
            retry: categoryRetry,
            state: {
              status: "error",
              message:
                error instanceof Error
                  ? error.message
                  : "We couldn't load categories. Please try again.",
            },
          })
        }
      })

    return () => {
      active = false
    }
  }, [categoryRetry])

  function applyShopFilters(nextFilters: ProductListFilters) {
    router.push(buildShopHref(pathname, nextFilters), { scroll: false })
  }

  function clearFilters() {
    router.push(pathname, { scroll: false })
  }

  function goToPage(page: number) {
    router.push(buildShopHref(pathname, filters, page), { scroll: false })
  }

  return (
    <main className="flex-1">
      <header className="gb-container pt-10 pb-8 sm:pt-14">
        <p className="gb-eyebrow">Good food, ready to discover</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">
          Shop groceries
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Search the marketplace and narrow your choices by category, price, and
          availability.
        </p>
      </header>

      <section className="gb-container pb-16" aria-label="Shop products">
        <ShopFilters
          key={query}
          filters={filters}
          categoryState={categoryState}
          onApply={applyShopFilters}
          onClear={clearFilters}
        />

        {categoryState.status === "error" && (
          <Alert
            variant="destructive"
            className="mb-6 items-center sm:grid-cols-[auto_1fr_auto]"
          >
            <PackageOpen aria-hidden="true" />
            <div>
              <AlertTitle>Categories could not be loaded</AlertTitle>
              <AlertDescription>{categoryState.message}</AlertDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCategoryRetry((count) => count + 1)}
            >
              Try again
            </Button>
          </Alert>
        )}

        {productState.status === "loading" && (
          <div
            className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
            role="status"
          >
            <span className="sr-only">Loading products</span>
            {Array.from({ length: PAGE_SIZE }, (_, index) => (
              <ProductCardSkeleton key={index} />
            ))}
          </div>
        )}

        {productState.status === "error" && (
          <Alert
            variant="destructive"
            className="items-center sm:grid-cols-[auto_1fr_auto]"
          >
            <PackageOpen aria-hidden="true" />
            <div>
              <AlertTitle>Products could not be loaded</AlertTitle>
              <AlertDescription>{productState.message}</AlertDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => setProductRetry((count) => count + 1)}
            >
              Try again
            </Button>
          </Alert>
        )}

        {productState.status === "ready" &&
          productState.page.products.length === 0 && (
            <Empty className="min-h-64 border border-dashed">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <PackageOpen aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>No products found</EmptyTitle>
                <EmptyDescription>
                  Try another search or adjust your filters.
                </EmptyDescription>
              </EmptyHeader>
              <Button type="button" variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            </Empty>
          )}

        {productState.status === "ready" &&
          productState.page.products.length > 0 && (
            <>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground" aria-live="polite">
                  Showing {productState.page.products.length} of{" "}
                  {productState.page.total} products
                </p>
                {productState.page.totalPages > 1 && (
                  <p className="text-sm text-muted-foreground">
                    Page {filters.page} of {productState.page.totalPages}
                  </p>
                )}
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {productState.page.products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    session={session}
                    sessionPending={sessionPending}
                    showDetails
                    loginRedirect="/shop"
                  />
                ))}
              </div>
              {productState.page.totalPages > 1 && (
                <nav
                  className="mt-8 flex items-center justify-center gap-3"
                  aria-label="Product pages"
                >
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => goToPage(filters.page - 1)}
                    disabled={filters.page <= 1}
                  >
                    Previous
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    Page {filters.page} of {productState.page.totalPages}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => goToPage(filters.page + 1)}
                    disabled={filters.page >= productState.page.totalPages}
                  >
                    Next
                  </Button>
                </nav>
              )}
            </>
          )}
      </section>
    </main>
  )
}
