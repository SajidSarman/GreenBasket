"use client"

import { useRef, useState, type ChangeEvent, type FormEvent } from "react"
import {
  CircleAlert,
  ImagePlus,
  PackageOpen,
  Save,
  Upload,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { ApiClientError } from "@/lib/api/client"
import {
  createManagerProduct,
  updateManagerProduct,
  type CreateManagerProductInput,
  type ManagerProduct,
  type UpdateManagerProductInput,
} from "@/lib/api/manager"
import type { ProductCategory } from "@/lib/api/products"
import { uploadImage } from "@/lib/api/uploads"

export type ManagerCategoriesState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; categories: ProductCategory[] }

type ProductFormValues = {
  categoryId: string
  name: string
  slug: string
  description: string
  imageUrl: string
  unit: string
  price: string
  discountPrice: string
  stock: string
}

type ProductFormField = keyof ProductFormValues
type ProductFormErrors = Partial<Record<ProductFormField, string>>

const MAX_IMAGE_BYTES = 4 * 1024 * 1024
const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]

function minorUnitsToBdtInput(minorUnits: number) {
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

function parseStockInput(value: string) {
  const trimmed = value.trim()
  if (trimmed === "") return { value: undefined, error: "Stock is required." }
  if (!/^\d+$/.test(trimmed)) {
    return {
      value: undefined,
      error: "Stock must be a whole number of 0 or more.",
    }
  }

  const stock = Number(trimmed)
  if (!Number.isSafeInteger(stock)) {
    return { value: undefined, error: "Stock is too large." }
  }

  return { value: stock, error: null }
}

function getProductSaveErrorMessage(error: unknown) {
  if (error instanceof ApiClientError) {
    if (error.code === "CATEGORY_NOT_AVAILABLE") {
      return "The selected category is not active. Choose an active category and try again."
    }
    if (error.code === "MANAGER_STORE_NOT_ASSIGNED") {
      return "No store is assigned to your manager account. Ask an administrator to complete your store assignment."
    }
    if (error.code === "FORBIDDEN") {
      return "Your account cannot update products for this store."
    }
    if (error.code === "NOT_FOUND") {
      return "This product is no longer available. Close this form and refresh the product list."
    }
  }

  return error instanceof Error && error.message
    ? error.message
    : "We couldn't save the product. Please try again."
}

function getUploadErrorMessage(error: unknown) {
  if (error instanceof ApiClientError) {
    if (error.status === 413 || error.code === "PAYLOAD_TOO_LARGE") {
      return "The image is too large. Choose an image that is 4 MB or smaller."
    }
    if (error.code === "UNSUPPORTED_IMAGE_TYPE") {
      return "Choose a supported JPEG, PNG, WebP, or GIF image."
    }
    if (error.code === "RATE_LIMITED") {
      return error.message || "Too many uploads. Wait a moment and try again."
    }
    if (error.code === "IMAGE_UPLOAD_FAILED") {
      return "The image upload service is temporarily unavailable. Please try again."
    }
  }

  return error instanceof Error && error.message
    ? error.message
    : "We couldn't upload the image. Please try again."
}

function ProductImagePreview({
  src,
  alt,
}: {
  src: string
  alt: string
}) {
  const [imageFailed, setImageFailed] = useState(false)

  if (!src || imageFailed) {
    return (
      <div className="flex size-28 shrink-0 flex-col items-center justify-center gap-1 overflow-hidden rounded-xl bg-muted text-muted-foreground">
        {src ? (
          <PackageOpen aria-hidden="true" className="size-8" />
        ) : (
          <ImagePlus aria-hidden="true" className="size-8" />
        )}
        <span className="px-2 text-center text-[0.65rem] leading-tight">
          {src ? "Preview unavailable" : "No image yet"}
        </span>
      </div>
    )
  }

  return (
    <div className="size-28 shrink-0 overflow-hidden rounded-xl bg-muted">
      {/* eslint-disable-next-line @next/next/no-img-element -- Product images use backend-uploaded dynamic hosts; avoid enabling an unrestricted Next image host pattern. */}
      <img
        src={src}
        alt={alt}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setImageFailed(true)}
        className="size-full object-cover"
      />
    </div>
  )
}

export function ManagerProductFormDialog({
  product,
  categoriesState,
  onRetryCategories,
  onOpenChange,
  onSaved,
}: {
  product: ManagerProduct | null
  categoriesState: ManagerCategoriesState
  onRetryCategories: () => void
  onOpenChange: (open: boolean) => void
  onSaved: (product: ManagerProduct, mode: "created" | "updated") => void
}) {
  const isEditing = product !== null
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [values, setValues] = useState<ProductFormValues>(() => ({
    categoryId: product?.categoryId ?? "",
    name: product?.name ?? "",
    slug: product?.slug ?? "",
    description: product?.description ?? "",
    imageUrl: product?.imageUrl ?? "",
    unit: product?.unit ?? "",
    price: product ? minorUnitsToBdtInput(product.price) : "",
    discountPrice:
      product?.discountPrice !== undefined
        ? minorUnitsToBdtInput(product.discountPrice)
        : "",
    stock: product ? String(product.stock) : "",
  }))
  const [fieldErrors, setFieldErrors] = useState<ProductFormErrors>({})
  const [imageError, setImageError] = useState<string | null>(null)
  const [imageUploadName, setImageUploadName] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  const isBusy = isUploading || isSaving
  const categories = categoriesState.status === "ready" ? categoriesState.categories : []
  const categoryOptions =
    isEditing &&
    product &&
    !categories.some((category) => category.id === product.categoryId)
      ? [
          {
            id: product.categoryId,
            name:
              categoriesState.status === "ready"
                ? `${product.categoryName} (current — inactive or unavailable)`
                : `${product.categoryName} (current)`,
          },
          ...categories,
        ]
      : categories

  function clearError(field: ProductFormField) {
    setFieldErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
    setSaveError(null)
  }

  function updateField(field: ProductFormField, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    clearError(field)
  }

  async function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ""
    if (!file) return

    setImageError(null)
    clearError("imageUrl")

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setImageError("Choose a JPEG, PNG, WebP, or GIF image.")
      return
    }
    if (file.size === 0) {
      setImageError("The selected image file is empty.")
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setImageError("The image is too large. Choose an image that is 4 MB or smaller.")
      return
    }

    setIsUploading(true)
    try {
      const uploadedImage = await uploadImage(file)
      setValues((current) => ({
        ...current,
        imageUrl: uploadedImage.displayUrl,
      }))
      setImageUploadName(file.name)
    } catch (error) {
      setImageError(getUploadErrorMessage(error))
    } finally {
      setIsUploading(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isBusy) return

    const errors: ProductFormErrors = {}
    const categoryId = values.categoryId.trim()
    const name = values.name.trim()
    const slug = values.slug.trim()
    const description = values.description.trim()
    const unit = values.unit.trim()
    const imageUrl = values.imageUrl.trim()

    if (!categoryId) {
      errors.categoryId = "Select a category."
    } else if (
      !isEditing &&
      (categoriesState.status !== "ready" || categories.length === 0)
    ) {
      errors.categoryId =
        "An active category is required before adding a product."
    }
    if (!name) errors.name = "Product name is required."
    if (!slug) errors.slug = "Slug is required."
    if (!description) errors.description = "Description is required."
    if (!imageUrl) errors.imageUrl = "Upload a product image."

    if (!unit) {
      errors.unit = "Unit is required."
    } else if (unit.length > 30) {
      errors.unit = "Unit must be 30 characters or fewer."
    }

    const priceResult = parseBdtInput(values.price, "Price")
    if (priceResult.error) {
      errors.price = priceResult.error
    } else if (priceResult.value === undefined) {
      errors.price = "Price is required."
    } else if (priceResult.value < 1) {
      errors.price = "Price must be greater than zero."
    }

    const discountResult = parseBdtInput(
      values.discountPrice,
      "Discount price"
    )
    if (discountResult.error) {
      errors.discountPrice = discountResult.error
    } else if (
      discountResult.value !== undefined &&
      priceResult.value !== undefined &&
      discountResult.value >= priceResult.value
    ) {
      errors.discountPrice = "Discount price must be less than the price."
    }

    const stockResult = parseStockInput(values.stock)
    if (stockResult.error) {
      errors.stock = stockResult.error
    }

    setFieldErrors(errors)
    setSaveError(null)
    if (Object.keys(errors).length > 0) return

    if (priceResult.value === undefined || stockResult.value === undefined) {
      return
    }

    setIsSaving(true)
    try {
      if (isEditing) {
        const changes: UpdateManagerProductInput = {}

        if (categoryId !== product.categoryId) changes.categoryId = categoryId
        if (name !== product.name) changes.name = name
        if (slug !== product.slug) changes.slug = slug
        if (description !== product.description) {
          changes.description = description
        }
        if (imageUrl !== product.imageUrl) changes.imageUrl = imageUrl
        if (unit !== product.unit) changes.unit = unit
        if (priceResult.value !== product.price) {
          changes.price = priceResult.value
        }
        if (stockResult.value !== product.stock) {
          changes.stock = stockResult.value
        }
        if (
          discountResult.value === undefined &&
          product.discountPrice !== undefined
        ) {
          changes.discountPrice = null
        } else if (
          discountResult.value !== undefined &&
          discountResult.value !== product.discountPrice
        ) {
          changes.discountPrice = discountResult.value
        }

        if (Object.keys(changes).length === 0) {
          onOpenChange(false)
          return
        }

        const savedProduct = await updateManagerProduct(product.id, changes)
        onSaved(savedProduct, "updated")
      } else {
        const input: CreateManagerProductInput = {
          categoryId,
          name,
          slug,
          description,
          imageUrl,
          unit,
          price: priceResult.value,
          stock: stockResult.value,
        }
        if (discountResult.value !== undefined) {
          input.discountPrice = discountResult.value
        }

        const savedProduct = await createManagerProduct(input)
        onSaved(savedProduct, "created")
      }
    } catch (error) {
      setSaveError(getProductSaveErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && isBusy) return
        onOpenChange(open)
      }}
    >
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit product" : "Add product"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update the product details for your assigned store. Only changed fields are sent."
              : "Add a new product to your assigned store. Prices are entered in BDT and sent as integer poisha."}
          </DialogDescription>
        </DialogHeader>

        <form
          noValidate
          onSubmit={(event) => void handleSubmit(event)}
          className="space-y-5"
        >
          {saveError && (
            <Alert variant="destructive">
              <CircleAlert aria-hidden="true" />
              <AlertTitle>Product could not be saved</AlertTitle>
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label htmlFor="product-image">Product image</Label>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <ProductImagePreview
                key={values.imageUrl}
                src={values.imageUrl}
                alt={values.name.trim() || "Product preview"}
              />
              <div className="min-w-0 flex-1 space-y-2">
                <input
                  ref={fileInputRef}
                  id="product-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="sr-only"
                  disabled={isBusy}
                  onChange={(event) => void handleImageChange(event)}
                  aria-invalid={Boolean(fieldErrors.imageUrl || imageError)}
                  aria-describedby={
                    fieldErrors.imageUrl || imageError
                      ? "product-image-error"
                      : "product-image-help"
                  }
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isBusy}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {isUploading ? (
                      <Spinner aria-hidden="true" />
                    ) : (
                      <Upload aria-hidden="true" />
                    )}
                    {isUploading
                      ? "Uploading…"
                      : values.imageUrl
                        ? "Replace image"
                        : "Upload image"}
                  </Button>
                  {imageUploadName && !isUploading && (
                    <span className="min-w-0 truncate text-xs text-muted-foreground">
                      Uploaded {imageUploadName}
                    </span>
                  )}
                </div>
                <p
                  id="product-image-help"
                  className="text-xs text-muted-foreground"
                >
                  JPEG, PNG, WebP, or GIF. Maximum file size: 4 MB.
                  {isEditing
                    ? " Upload a new file to replace the current image."
                    : " The image is uploaded before the product is saved."}
                </p>
                {(fieldErrors.imageUrl || imageError) && (
                  <p
                    id="product-image-error"
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {imageError ?? fieldErrors.imageUrl}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="product-name">Name</Label>
              <Input
                id="product-name"
                name="name"
                required
                disabled={isBusy}
                value={values.name}
                onChange={(event) => updateField("name", event.currentTarget.value)}
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={
                  fieldErrors.name ? "product-name-error" : undefined
                }
              />
              {fieldErrors.name && (
                <p id="product-name-error" className="text-sm text-destructive">
                  {fieldErrors.name}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-slug">Slug</Label>
              <Input
                id="product-slug"
                name="slug"
                required
                disabled={isBusy}
                value={values.slug}
                onChange={(event) => updateField("slug", event.currentTarget.value)}
                aria-invalid={Boolean(fieldErrors.slug)}
                aria-describedby={
                  fieldErrors.slug ? "product-slug-error" : "product-slug-help"
                }
              />
              <p id="product-slug-help" className="text-xs text-muted-foreground">
                Must be unique within your store.
              </p>
              {fieldErrors.slug && (
                <p id="product-slug-error" className="text-sm text-destructive">
                  {fieldErrors.slug}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-category">Category</Label>
              <NativeSelect
                id="product-category"
                name="categoryId"
                className="w-full"
                required
                disabled={isBusy || categoriesState.status !== "ready"}
                value={values.categoryId}
                onChange={(event) =>
                  updateField("categoryId", event.currentTarget.value)
                }
                aria-invalid={Boolean(fieldErrors.categoryId)}
                aria-describedby={
                  fieldErrors.categoryId
                    ? "product-category-error"
                    : "product-category-help"
                }
              >
                <NativeSelectOption value="" disabled>
                  Select a category
                </NativeSelectOption>
                {categoryOptions.map((category) => (
                  <NativeSelectOption key={category.id} value={category.id}>
                    {category.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              {categoriesState.status === "loading" && (
                <p
                  id="product-category-help"
                  className="flex items-center gap-1.5 text-xs text-muted-foreground"
                >
                  <Spinner aria-hidden="true" className="size-3" />
                  Loading active categories…
                </p>
              )}
              {categoriesState.status === "error" && (
                <div className="space-y-1.5">
                  <p className="text-sm text-destructive">
                    Could not load categories: {categoriesState.message}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isBusy}
                    onClick={onRetryCategories}
                  >
                    Retry categories
                  </Button>
                </div>
              )}
              {categoriesState.status === "ready" &&
                categories.length === 0 &&
                !isEditing && (
                  <p
                    id="product-category-help"
                    className="text-xs text-muted-foreground"
                  >
                    No active categories are available. An administrator must
                    create or activate a category before you can add products.
                  </p>
                )}
              {fieldErrors.categoryId && (
                <p
                  id="product-category-error"
                  className="text-sm text-destructive"
                >
                  {fieldErrors.categoryId}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-unit">Unit</Label>
              <Input
                id="product-unit"
                name="unit"
                placeholder="kg, piece, litre"
                required
                maxLength={30}
                disabled={isBusy}
                value={values.unit}
                onChange={(event) => updateField("unit", event.currentTarget.value)}
                aria-invalid={Boolean(fieldErrors.unit)}
                aria-describedby={
                  fieldErrors.unit ? "product-unit-error" : undefined
                }
              />
              {fieldErrors.unit && (
                <p id="product-unit-error" className="text-sm text-destructive">
                  {fieldErrors.unit}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="product-description">Description</Label>
            <Textarea
              id="product-description"
              name="description"
              rows={4}
              required
              disabled={isBusy}
              value={values.description}
              onChange={(event) =>
                updateField("description", event.currentTarget.value)
              }
              aria-invalid={Boolean(fieldErrors.description)}
              aria-describedby={
                fieldErrors.description
                  ? "product-description-error"
                  : undefined
              }
            />
            {fieldErrors.description && (
              <p
                id="product-description-error"
                className="text-sm text-destructive"
              >
                {fieldErrors.description}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="product-price">Price (BDT)</Label>
              <Input
                id="product-price"
                name="price"
                inputMode="decimal"
                placeholder="150.00"
                required
                disabled={isBusy}
                value={values.price}
                onChange={(event) =>
                  updateField("price", event.currentTarget.value)
                }
                aria-invalid={Boolean(fieldErrors.price)}
                aria-describedby={
                  fieldErrors.price ? "product-price-error" : "product-price-help"
                }
              />
              <p id="product-price-help" className="text-xs text-muted-foreground">
                Enter BDT with up to two decimal places. Sent as integer poisha.
              </p>
              {fieldErrors.price && (
                <p id="product-price-error" className="text-sm text-destructive">
                  {fieldErrors.price}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-discount-price">
                Discount price (BDT){" "}
                <span className="text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="product-discount-price"
                name="discountPrice"
                inputMode="decimal"
                placeholder="120.00"
                disabled={isBusy}
                value={values.discountPrice}
                onChange={(event) =>
                  updateField("discountPrice", event.currentTarget.value)
                }
                aria-invalid={Boolean(fieldErrors.discountPrice)}
                aria-describedby={
                  fieldErrors.discountPrice
                    ? "product-discount-error"
                    : "product-discount-help"
                }
              />
              <p
                id="product-discount-help"
                className="text-xs text-muted-foreground"
              >
                Must be less than the regular price. Leave blank for no
                discount.
              </p>
              {fieldErrors.discountPrice && (
                <p id="product-discount-error" className="text-sm text-destructive">
                  {fieldErrors.discountPrice}
                </p>
              )}
            </div>
          </div>

          <div className="max-w-xs space-y-2">
            <Label htmlFor="product-stock">Stock</Label>
            <Input
              id="product-stock"
              name="stock"
              inputMode="numeric"
              placeholder="0"
              required
              disabled={isBusy}
              value={values.stock}
              onChange={(event) => updateField("stock", event.currentTarget.value)}
              aria-invalid={Boolean(fieldErrors.stock)}
              aria-describedby={
                fieldErrors.stock ? "product-stock-error" : "product-stock-help"
              }
            />
            <p id="product-stock-help" className="text-xs text-muted-foreground">
              0 is out of stock; 1–5 is low stock.
            </p>
            {fieldErrors.stock && (
              <p id="product-stock-error" className="text-sm text-destructive">
                {fieldErrors.stock}
              </p>
            )}
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isBusy}>
              {isSaving ? (
                <>
                  <Spinner aria-hidden="true" />
                  Saving…
                </>
              ) : (
                <>
                  <Save aria-hidden="true" />
                  {isEditing ? "Save changes" : "Add product"}
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
