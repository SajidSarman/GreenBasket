"use client"

import { useState, type FormEvent } from "react"
import { CircleAlert, Save } from "lucide-react"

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
  createAdminStore,
  updateAdminStore,
  type AdminManager,
  type AdminStore,
  type AdminStoreStatus,
  type CreateAdminStoreInput,
  type UpdateAdminStoreInput,
} from "@/lib/api/admin"

type StoreFormValues = {
  name: string
  slug: string
  description: string
  address: string
  contact: string
  status: AdminStoreStatus
  managerId: string
}

type StoreFormField = keyof StoreFormValues
type StoreFormErrors = Partial<Record<StoreFormField, string>>

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function getStoreSaveErrorMessage(error: unknown) {
  if (error instanceof ApiClientError) {
    if (error.code === "MANAGER_NOT_ELIGIBLE") {
      return "The selected manager is not eligible. Close this form, refresh the list, and choose an active manager without an assigned store."
    }
    if (error.code === "STORE_ASSIGNMENT_CONFLICT") {
      return "This manager is already assigned to another store, or the assignment conflicts with an existing record. Close this form, refresh the list, and choose another manager."
    }
    if (error.code === "RESOURCE_CONFLICT") {
      return "The store slug or manager assignment conflicts with an existing record. Change the slug or selected manager and try again."
    }
    if (error.code === "NOT_FOUND") {
      return "This store no longer exists. Close this form and refresh the store list."
    }
  }

  return error instanceof Error && error.message
    ? error.message
    : "We couldn't save the store. Please try again."
}

export function AdminStoreFormDialog({
  store,
  managers,
  onOpenChange,
  onSaved,
}: {
  store: AdminStore | null
  managers: AdminManager[]
  onOpenChange: (open: boolean) => void
  onSaved: (store: AdminStore, mode: "created" | "updated") => void
}) {
  const isEditing = store !== null
  const [values, setValues] = useState<StoreFormValues>(() => ({
    name: store?.name ?? "",
    slug: store?.slug ?? "",
    description: store?.description ?? "",
    address: store?.address ?? "",
    contact: store?.contact ?? "",
    status: store?.status ?? "active",
    managerId: store?.managerId ?? "",
  }))
  const [fieldErrors, setFieldErrors] = useState<StoreFormErrors>({})
  const [saveError, setSaveError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const eligibleManagers = managers.filter(
    (manager) => manager.status === "active" && manager.storeId === null
  )
  const managerOptions = eligibleManagers.map((manager) => ({
    id: manager.id,
    label: `${manager.name} (${manager.email})`,
  }))

  if (
    isEditing &&
    store.managerId &&
    !managerOptions.some((option) => option.id === store.managerId)
  ) {
    const currentManager = managers.find(
      (manager) => manager.id === store.managerId
    )
    managerOptions.unshift({
      id: store.managerId,
      label: currentManager
        ? `${currentManager.name} (${currentManager.email}) — current, ${currentManager.status}`
        : "Current manager — current assignment",
    })
  }

  function clearError(field: StoreFormField) {
    setFieldErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
    setSaveError(null)
  }

  function updateField(field: StoreFormField, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    clearError(field)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving) return

    const errors: StoreFormErrors = {}
    const name = values.name.trim()
    const slug = values.slug.trim()
    const description = values.description.trim()
    const address = values.address.trim()
    const contact = values.contact.trim()
    const managerId = values.managerId.trim()

    if (!name) {
      errors.name = "Store name is required."
    } else if (name.length > 100) {
      errors.name = "Store name must be 100 characters or fewer."
    }

    if (!slug) {
      errors.slug = "Slug is required."
    } else if (slug.length > 100) {
      errors.slug = "Slug must be 100 characters or fewer."
    } else if (!slugPattern.test(slug)) {
      errors.slug =
        "Use lowercase letters, digits, and single hyphens only, such as fresh-market."
    }

    if (description.length > 500) {
      errors.description = "Description must be 500 characters or fewer."
    }
    if (address.length > 300) {
      errors.address = "Address must be 300 characters or fewer."
    }
    if (contact.length > 100) {
      errors.contact = "Contact must be 100 characters or fewer."
    }

    if (!isEditing && !managerId) {
      errors.managerId =
        eligibleManagers.length === 0
          ? "No eligible manager is available. Activate a manager first; only active managers without a store can be assigned."
          : "Select an active manager without an assigned store."
    }

    setFieldErrors(errors)
    setSaveError(null)
    if (Object.keys(errors).length > 0) return

    setIsSaving(true)
    try {
      if (isEditing) {
        const changes: UpdateAdminStoreInput = {}
        const originalDescription = (store.description ?? "").trim()
        const originalAddress = (store.address ?? "").trim()
        const originalContact = (store.contact ?? "").trim()

        if (name !== store.name) changes.name = name
        if (slug !== store.slug) changes.slug = slug
        if (description !== originalDescription) {
          changes.description = description
        }
        if (address !== originalAddress) changes.address = address
        if (contact !== originalContact) changes.contact = contact
        if (values.status !== store.status) changes.status = values.status
        if (managerId !== (store.managerId ?? "")) {
          changes.managerId = managerId
        }

        if (Object.keys(changes).length === 0) {
          onOpenChange(false)
          return
        }

        const savedStore = await updateAdminStore(store.id, changes)
        onSaved(savedStore, "updated")
      } else {
        const input: CreateAdminStoreInput = {
          name,
          slug,
          managerId,
          status: values.status,
        }
        if (description) input.description = description
        if (address) input.address = address
        if (contact) input.contact = contact

        const savedStore = await createAdminStore(input)
        onSaved(savedStore, "created")
      }
    } catch (error) {
      setSaveError(getStoreSaveErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && isSaving) return
        onOpenChange(open)
      }}
    >
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit store" : "Create store"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update store details, status, or manager assignment. Only changed fields are sent."
              : "Create a store and assign an active manager who does not have a store yet."}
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
              <AlertTitle>Store could not be saved</AlertTitle>
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="store-name">Name</Label>
              <Input
                id="store-name"
                name="name"
                required
                maxLength={100}
                disabled={isSaving}
                value={values.name}
                onChange={(event) =>
                  updateField("name", event.currentTarget.value)
                }
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={
                  fieldErrors.name ? "store-name-error" : undefined
                }
              />
              {fieldErrors.name && (
                <p id="store-name-error" className="text-sm text-destructive">
                  {fieldErrors.name}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="store-slug">Slug</Label>
              <Input
                id="store-slug"
                name="slug"
                required
                maxLength={100}
                placeholder="fresh-market"
                disabled={isSaving}
                value={values.slug}
                onChange={(event) =>
                  updateField("slug", event.currentTarget.value)
                }
                aria-invalid={Boolean(fieldErrors.slug)}
                aria-describedby={
                  fieldErrors.slug ? "store-slug-error" : "store-slug-help"
                }
              />
              <p id="store-slug-help" className="text-xs text-muted-foreground">
                Lowercase letters, digits, and single hyphens only. Unique
                across stores.
              </p>
              {fieldErrors.slug && (
                <p id="store-slug-error" className="text-sm text-destructive">
                  {fieldErrors.slug}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="store-manager">Assigned manager</Label>
              <NativeSelect
                id="store-manager"
                name="managerId"
                className="w-full"
                required={!isEditing}
                disabled={isSaving}
                value={values.managerId}
                onChange={(event) =>
                  updateField("managerId", event.currentTarget.value)
                }
                aria-invalid={Boolean(fieldErrors.managerId)}
                aria-describedby={
                  fieldErrors.managerId
                    ? "store-manager-error"
                    : "store-manager-help"
                }
              >
                <NativeSelectOption value="" disabled>
                  Select an active unassigned manager
                </NativeSelectOption>
                {managerOptions.map((option) => (
                  <NativeSelectOption key={option.id} value={option.id}>
                    {option.label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <p id="store-manager-help" className="text-xs text-muted-foreground">
                {isEditing
                  ? "Only active managers without a store are eligible for a new assignment."
                  : "Only active managers without an assigned store are eligible."}
              </p>
              {!isEditing && eligibleManagers.length === 0 && (
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  No eligible managers are available right now. Activate a
                  pending manager on the Managers page first.
                </p>
              )}
              {fieldErrors.managerId && (
                <p
                  id="store-manager-error"
                  className="text-sm text-destructive"
                >
                  {fieldErrors.managerId}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="store-status">Status</Label>
              <NativeSelect
                id="store-status"
                name="status"
                className="w-full"
                disabled={isSaving}
                value={values.status}
                onChange={(event) =>
                  updateField("status", event.currentTarget.value)
                }
              >
                <NativeSelectOption value="active">Active</NativeSelectOption>
                <NativeSelectOption value="inactive">
                  Inactive
                </NativeSelectOption>
              </NativeSelect>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="store-description">
              Description{" "}
              <span className="text-muted-foreground">(optional)</span>
            </Label>
            <Textarea
              id="store-description"
              name="description"
              rows={3}
              maxLength={500}
              disabled={isSaving}
              value={values.description}
              onChange={(event) =>
                updateField("description", event.currentTarget.value)
              }
              aria-invalid={Boolean(fieldErrors.description)}
              aria-describedby={
                fieldErrors.description
                  ? "store-description-error"
                  : "store-description-help"
              }
            />
            <p
              id="store-description-help"
              className="text-xs text-muted-foreground"
            >
              {values.description.trim().length}/500 characters.
            </p>
            {fieldErrors.description && (
              <p
                id="store-description-error"
                className="text-sm text-destructive"
              >
                {fieldErrors.description}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="store-address">
                Address{" "}
                <span className="text-muted-foreground">(optional)</span>
              </Label>
              <Textarea
                id="store-address"
                name="address"
                rows={2}
                maxLength={300}
                disabled={isSaving}
                value={values.address}
                onChange={(event) =>
                  updateField("address", event.currentTarget.value)
                }
                aria-invalid={Boolean(fieldErrors.address)}
                aria-describedby={
                  fieldErrors.address ? "store-address-error" : undefined
                }
              />
              {fieldErrors.address && (
                <p
                  id="store-address-error"
                  className="text-sm text-destructive"
                >
                  {fieldErrors.address}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="store-contact">
                Contact{" "}
                <span className="text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="store-contact"
                name="contact"
                maxLength={100}
                disabled={isSaving}
                value={values.contact}
                onChange={(event) =>
                  updateField("contact", event.currentTarget.value)
                }
                aria-invalid={Boolean(fieldErrors.contact)}
                aria-describedby={
                  fieldErrors.contact ? "store-contact-error" : undefined
                }
              />
              {fieldErrors.contact && (
                <p
                  id="store-contact-error"
                  className="text-sm text-destructive"
                >
                  {fieldErrors.contact}
                </p>
              )}
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                isSaving || (!isEditing && eligibleManagers.length === 0)
              }
            >
              {isSaving ? (
                <>
                  <Spinner aria-hidden="true" />
                  Saving…
                </>
              ) : (
                <>
                  <Save aria-hidden="true" />
                  {isEditing ? "Save changes" : "Create store"}
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
