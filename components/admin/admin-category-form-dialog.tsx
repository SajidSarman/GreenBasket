"use client"

import { useRef, useState, type ChangeEvent, type FormEvent } from "react"
import { CircleAlert, ImagePlus, Save, Upload } from "lucide-react"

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
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { ApiClientError } from "@/lib/api/client"
import {
  createAdminCategory,
  updateAdminCategory,
  type AdminCategory,
  type CreateAdminCategoryInput,
  type UpdateAdminCategoryInput,
} from "@/lib/api/admin"
import { uploadImage } from "@/lib/api/uploads"

type CategoryFormValues = {
  name: string
  slug: string
  description: string
  imageUrl: string
}

type CategoryFormField = keyof CategoryFormValues
type CategoryFormErrors = Partial<Record<CategoryFormField, string>>

const MAX_IMAGE_BYTES = 4 * 1024 * 1024
const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function isSafeHttpUrl(value: string) {
  try {
    const url = new URL(value)
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      url.username.length === 0 &&
      url.password.length === 0
    )
  } catch {
    return false
  }
}

function getCategorySaveErrorMessage(error: unknown) {
  if (error instanceof ApiClientError) {
    if (error.code === "RESOURCE_CONFLICT") {
      return "A category with this slug or these details already exists. Change the slug or details and try again."
    }
    if (error.code === "NOT_FOUND") {
      return "This category no longer exists. Close this form and refresh the category list."
    }
  }

  return error instanceof Error && error.message
    ? error.message
    : "We couldn't save the category. Please try again."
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

function CategoryImagePreview({
  src,
  alt,
}: {
  src: string
  alt: string
}) {
  const [imageFailed, setImageFailed] = useState(false)

  if (!src || imageFailed) {
    return (
      <div className="flex size-24 shrink-0 flex-col items-center justify-center gap-1 overflow-hidden rounded-xl bg-muted text-muted-foreground">
        <ImagePlus aria-hidden="true" className="size-7" />
        <span className="px-2 text-center text-[0.65rem] leading-tight">
          {src ? "Preview unavailable" : "No image yet"}
        </span>
      </div>
    )
  }

  return (
    <div className="size-24 shrink-0 overflow-hidden rounded-xl bg-muted">
      {/* eslint-disable-next-line @next/next/no-img-element -- Category images use backend-uploaded dynamic hosts; avoid enabling an unrestricted Next image host pattern. */}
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

export function AdminCategoryFormDialog({
  category,
  onOpenChange,
  onSaved,
}: {
  category: AdminCategory | null
  onOpenChange: (open: boolean) => void
  onSaved: (category: AdminCategory, mode: "created" | "updated") => void
}) {
  const isEditing = category !== null
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [values, setValues] = useState<CategoryFormValues>(() => ({
    name: category?.name ?? "",
    slug: category?.slug ?? "",
    description: category?.description ?? "",
    imageUrl: category?.imageUrl ?? "",
  }))
  const [fieldErrors, setFieldErrors] = useState<CategoryFormErrors>({})
  const [imageError, setImageError] = useState<string | null>(null)
  const [imageUploadName, setImageUploadName] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  const isBusy = isUploading || isSaving

  function clearError(field: CategoryFormField) {
    setFieldErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
    setSaveError(null)
  }

  function updateField(field: CategoryFormField, value: string) {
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
      setImageError(
        "The image is too large. Choose an image that is 4 MB or smaller."
      )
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

    const errors: CategoryFormErrors = {}
    const name = values.name.trim()
    const slug = values.slug.trim()
    const description = values.description.trim()
    const imageUrl = values.imageUrl.trim()
    const originalImageUrl = (category?.imageUrl ?? "").trim()

    if (!name) {
      errors.name = "Category name is required."
    } else if (name.length > 100) {
      errors.name = "Category name must be 100 characters or fewer."
    }

    if (!slug) {
      errors.slug = "Slug is required."
    } else if (slug.length > 100) {
      errors.slug = "Slug must be 100 characters or fewer."
    } else if (!slugPattern.test(slug)) {
      errors.slug =
        "Use lowercase letters, digits, and single hyphens only, such as fresh-produce."
    }

    if (description.length > 500) {
      errors.description = "Description must be 500 characters or fewer."
    }

    if (imageUrl && !isSafeHttpUrl(imageUrl)) {
      errors.imageUrl = "Enter a valid http or https image URL."
    }

    setFieldErrors(errors)
    setSaveError(null)
    if (Object.keys(errors).length > 0) return

    setIsSaving(true)
    try {
      if (isEditing) {
        const changes: UpdateAdminCategoryInput = {}
        const originalDescription = (category.description ?? "").trim()

        if (name !== category.name) changes.name = name
        if (slug !== category.slug) changes.slug = slug
        if (description !== originalDescription) {
          changes.description = description
        }
        if (imageUrl !== originalImageUrl) {
          changes.imageUrl = imageUrl ? imageUrl : null
        }

        if (Object.keys(changes).length === 0) {
          onOpenChange(false)
          return
        }

        const savedCategory = await updateAdminCategory(category.id, changes)
        onSaved(savedCategory, "updated")
      } else {
        const input: CreateAdminCategoryInput = { name, slug }
        if (description) input.description = description
        if (imageUrl) input.imageUrl = imageUrl

        const savedCategory = await createAdminCategory(input)
        onSaved(savedCategory, "created")
      }
    } catch (error) {
      setSaveError(getCategorySaveErrorMessage(error))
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
            {isEditing ? "Edit category" : "Create category"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update category details. Only changed fields are sent, and the active state is managed by deactivation."
              : "Create a category for the storefront catalogue. New categories start active."}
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
              <AlertTitle>Category could not be saved</AlertTitle>
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label htmlFor="category-image-url">
              Image URL <span className="text-muted-foreground">(optional)</span>
            </Label>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <CategoryImagePreview
                key={values.imageUrl}
                src={values.imageUrl.trim()}
                alt={values.name.trim() || "Category preview"}
              />
              <div className="min-w-0 flex-1 space-y-2">
                <Input
                  id="category-image-url"
                  name="imageUrl"
                  type="url"
                  inputMode="url"
                  placeholder="https://images.example.com/category.jpg"
                  disabled={isBusy}
                  value={values.imageUrl}
                  onChange={(event) =>
                    updateField("imageUrl", event.currentTarget.value)
                  }
                  aria-invalid={Boolean(fieldErrors.imageUrl || imageError)}
                  aria-describedby={
                    fieldErrors.imageUrl || imageError
                      ? "category-image-error"
                      : "category-image-help"
                  }
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="sr-only"
                  tabIndex={-1}
                  disabled={isBusy}
                  onChange={(event) => void handleImageChange(event)}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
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
                        ? "Replace with uploaded image"
                        : "Upload image"}
                  </Button>
                   <Button
                     type="button"
                     variant="outline"
                     size="sm"
                     disabled={isBusy || !values.imageUrl}
                     onClick={() => {
                       updateField("imageUrl", "")
                       setImageUploadName("")
                     }}
                   >
                     Remove
                   </Button>
                   {imageUploadName && !isUploading && (
                    <span className="min-w-0 truncate text-xs text-muted-foreground">
                      Uploaded {imageUploadName}
                    </span>
                  )}
                </div>
                <p
                  id="category-image-help"
                  className="text-xs text-muted-foreground"
                >
                  Paste an http or https image URL, or upload a JPEG, PNG, WebP,
                  or GIF image up to 4 MB.
                </p>
                {(fieldErrors.imageUrl || imageError) && (
                  <p
                    id="category-image-error"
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
              <Label htmlFor="category-name">Name</Label>
              <Input
                id="category-name"
                name="name"
                required
                maxLength={100}
                disabled={isBusy}
                value={values.name}
                onChange={(event) =>
                  updateField("name", event.currentTarget.value)
                }
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={
                  fieldErrors.name ? "category-name-error" : undefined
                }
              />
              {fieldErrors.name && (
                <p
                  id="category-name-error"
                  className="text-sm text-destructive"
                >
                  {fieldErrors.name}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="category-slug">Slug</Label>
              <Input
                id="category-slug"
                name="slug"
                required
                maxLength={100}
                placeholder="fresh-produce"
                disabled={isBusy}
                value={values.slug}
                onChange={(event) =>
                  updateField("slug", event.currentTarget.value)
                }
                aria-invalid={Boolean(fieldErrors.slug)}
                aria-describedby={
                  fieldErrors.slug ? "category-slug-error" : "category-slug-help"
                }
              />
              <p
                id="category-slug-help"
                className="text-xs text-muted-foreground"
              >
                Lowercase letters, digits, and single hyphens only. Unique
                across categories.
              </p>
              {fieldErrors.slug && (
                <p
                  id="category-slug-error"
                  className="text-sm text-destructive"
                >
                  {fieldErrors.slug}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="category-description">
              Description{" "}
              <span className="text-muted-foreground">(optional)</span>
            </Label>
            <Textarea
              id="category-description"
              name="description"
              rows={4}
              maxLength={500}
              disabled={isBusy}
              value={values.description}
              onChange={(event) =>
                updateField("description", event.currentTarget.value)
              }
              aria-invalid={Boolean(fieldErrors.description)}
              aria-describedby={
                fieldErrors.description
                  ? "category-description-error"
                  : "category-description-help"
              }
            />
            <p
              id="category-description-help"
              className="text-xs text-muted-foreground"
            >
              {values.description.trim().length}/500 characters.
            </p>
            {fieldErrors.description && (
              <p
                id="category-description-error"
                className="text-sm text-destructive"
              >
                {fieldErrors.description}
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
                  {isEditing ? "Save changes" : "Create category"}
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
