"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState, type FormEvent } from "react"
import {
  CircleAlert,
  CircleCheck,
  CircleUserRound,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { ApiClientError } from "@/lib/api/client"
import {
  getCurrentUserProfile,
  updateCurrentUserProfile,
  type SavedDeliveryAddress,
  type UpdateUserProfileInput,
  type UserProfile,
  type UserRole,
  type UserStatus,
} from "@/lib/api/users"
import { authClient } from "@/lib/auth-client"
import { getSafeRedirectPath } from "@/lib/auth-redirect"
import { dashboardPaths } from "@/lib/dashboard-routes"

type ProfileState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; profile: UserProfile }

type ProfileResult = {
  sessionId: string
  retry: number
  state: Exclude<ProfileState, { status: "loading" }>
}

type ProfileFieldErrors = {
  name?: string
  photoUrl?: string
}

type AddressField = keyof SavedDeliveryAddress
type AddressFormValues = Record<AddressField, string>
type AddressFieldErrors = Partial<Record<AddressField, string>>

const roleLabels: Record<UserRole, string> = {
  customer: "Customer",
  manager: "Store manager",
  admin: "Administrator",
}

const statusLabels: Record<UserStatus, string> = {
  active: "Active",
  pending: "Pending",
  disabled: "Disabled",
}

const addressLimits: Record<AddressField, number> = {
  recipientName: 100,
  phone: 30,
  address: 300,
  city: 100,
  area: 100,
}

const addressLabels: Record<AddressField, string> = {
  recipientName: "Recipient name",
  phone: "Contact number",
  address: "Delivery address",
  city: "City",
  area: "Area",
}

const addressFieldIds: Record<AddressField, string> = {
  recipientName: "profile-address-recipient-name",
  phone: "profile-address-phone",
  address: "profile-address-address",
  city: "profile-address-city",
  area: "profile-address-area",
}

const addressFields: AddressField[] = [
  "recipientName",
  "phone",
  "address",
  "city",
  "area",
]

const emptyAddressValues: AddressFormValues = {
  recipientName: "",
  phone: "",
  address: "",
  city: "",
  area: "",
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback
}

function isHttpUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === "http:" || url.protocol === "https:"
  } catch {
    return false
  }
}

function hasControlCharacters(value: string) {
  return /[\u0000-\u001F\u007F]/.test(value)
}

function addressValuesFromProfile(
  address: SavedDeliveryAddress | null
): AddressFormValues {
  if (!address) return { ...emptyAddressValues }
  return {
    recipientName: address.recipientName,
    phone: address.phone,
    address: address.address,
    city: address.city,
    area: address.area,
  }
}

function validateAddress(values: AddressFormValues): AddressFieldErrors {
  const errors: AddressFieldErrors = {}

  for (const field of addressFields) {
    const trimmed = values[field].trim()
    const label = addressLabels[field]
    if (!trimmed) {
      errors[field] = `${label} is required.`
    } else if (trimmed.length > addressLimits[field]) {
      errors[field] = `${label} must be ${addressLimits[field]} characters or fewer.`
    } else if (hasControlCharacters(trimmed)) {
      errors[field] = `${label} cannot contain control characters or line breaks.`
    }
  }

  return errors
}

function ProfileSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-busy="true">
      <span className="sr-only">Loading your profile</span>
      <Skeleton className="h-44 w-full rounded-2xl" />
      <Skeleton className="h-64 w-full rounded-2xl" />
      <Skeleton className="h-80 w-full rounded-2xl" />
    </div>
  )
}

function ProfileAvatar({
  name,
  photoUrl,
}: {
  name: string
  photoUrl: string | null
}) {
  const [imageFailed, setImageFailed] = useState(false)

  return (
    <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-primary">
      {photoUrl && !imageFailed ? (
        /* eslint-disable-next-line @next/next/no-img-element -- Profile images use backend-provided dynamic hosts; avoid enabling an unrestricted Next image host pattern. */
        <img
          src={photoUrl}
          alt={`${name || "Profile"} photo`}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
          className="size-full object-cover"
        />
      ) : (
        <CircleUserRound aria-hidden="true" className="size-10" />
      )}
    </div>
  )
}

function ProfileDetailsForm({
  profile,
  onUpdated,
}: {
  profile: UserProfile
  onUpdated: (profile: UserProfile) => void
}) {
  const [name, setName] = useState(profile.name)
  const [photoUrl, setPhotoUrl] = useState(profile.photoUrl ?? "")
  const [fieldErrors, setFieldErrors] = useState<ProfileFieldErrors>({})
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [savedMessage, setSavedMessage] = useState<string | null>(null)
  const canEdit = profile.status === "active"

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving || !canEdit) return

    const errors: ProfileFieldErrors = {}
    const trimmedName = name.trim()
    const trimmedPhotoUrl = photoUrl.trim()

    if (!trimmedName) {
      errors.name = "Name is required."
    }
    if (trimmedPhotoUrl && !isHttpUrl(trimmedPhotoUrl)) {
      errors.photoUrl = "Enter a valid http or https image URL."
    }

    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setIsSaving(true)
    setSaveError(null)
    setSavedMessage(null)

    try {
      const input: UpdateUserProfileInput = { name: trimmedName }
      if (trimmedPhotoUrl) {
        input.photoUrl = trimmedPhotoUrl
      } else if (profile.photoUrl) {
        input.photoUrl = null
      }

      const updatedProfile = await updateCurrentUserProfile(input)
      onUpdated(updatedProfile)
      setName(updatedProfile.name)
      setPhotoUrl(updatedProfile.photoUrl ?? "")
      setSavedMessage("Your profile has been updated.")
    } catch (error) {
      setSaveError(
        getErrorMessage(error, "We couldn't update your profile. Please try again.")
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Edit profile</CardTitle>
        <CardDescription>
          Update your display name and optional profile photo URL. Your email
          address is managed by your sign-in account.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {!canEdit && (
          <Alert>
            <CircleAlert aria-hidden="true" />
            <AlertTitle>Profile editing unavailable</AlertTitle>
            <AlertDescription>
              Your account status is {statusLabels[profile.status].toLowerCase()}.
              Only active accounts can update profile details.
            </AlertDescription>
          </Alert>
        )}

        {saveError && (
          <Alert variant="destructive">
            <CircleAlert aria-hidden="true" />
            <AlertTitle>Profile could not be updated</AlertTitle>
            <AlertDescription>{saveError}</AlertDescription>
          </Alert>
        )}

        {savedMessage && (
          <Alert>
            <CircleCheck aria-hidden="true" />
            <AlertTitle>Profile updated</AlertTitle>
            <AlertDescription>{savedMessage}</AlertDescription>
          </Alert>
        )}

        <form noValidate onSubmit={(event) => void handleSubmit(event)} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="profile-name">Name</Label>
            <Input
              id="profile-name"
              name="name"
              autoComplete="name"
              required
              disabled={isSaving || !canEdit}
              value={name}
              onChange={(event) => {
                setName(event.currentTarget.value)
                setFieldErrors((current) => ({ ...current, name: undefined }))
                setSavedMessage(null)
              }}
              aria-invalid={Boolean(fieldErrors.name)}
              aria-describedby={fieldErrors.name ? "profile-name-error" : undefined}
            />
            {fieldErrors.name && (
              <p id="profile-name-error" className="text-sm text-destructive">
                {fieldErrors.name}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="profile-photo-url">
              Photo URL{" "}
              <span className="text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="profile-photo-url"
              name="photoUrl"
              type="url"
              inputMode="url"
              placeholder="https://example.com/photo.jpg"
              disabled={isSaving || !canEdit}
              value={photoUrl}
              onChange={(event) => {
                setPhotoUrl(event.currentTarget.value)
                setFieldErrors((current) => ({
                  ...current,
                  photoUrl: undefined,
                }))
                setSavedMessage(null)
              }}
              aria-invalid={Boolean(fieldErrors.photoUrl)}
              aria-describedby={
                fieldErrors.photoUrl
                  ? "profile-photo-url-error"
                  : "profile-photo-url-help"
              }
            />
            <p
              id="profile-photo-url-help"
              className="text-xs text-muted-foreground"
            >
              Enter an http or https image URL. Leave blank to keep your current
              photo.
            </p>
            {profile.photoUrl && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSaving || !canEdit}
                onClick={() => {
                  setPhotoUrl("")
                  setFieldErrors((current) => ({
                    ...current,
                    photoUrl: undefined,
                  }))
                  setSavedMessage(null)
                }}
              >
                Remove photo
              </Button>
            )}
            {fieldErrors.photoUrl && (
              <p
                id="profile-photo-url-error"
                className="text-sm text-destructive"
              >
                {fieldErrors.photoUrl}
              </p>
            )}
          </div>

          <Button type="submit" disabled={isSaving || !canEdit}>
            {isSaving ? (
              <>
                <Spinner aria-hidden="true" />
                Saving profile…
              </>
            ) : (
              <>
                <Save aria-hidden="true" />
                Save profile
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

function SavedAddressCard({
  profile,
  onUpdated,
}: {
  profile: UserProfile
  onUpdated: (profile: UserProfile) => void
}) {
  const [values, setValues] = useState<AddressFormValues>(() =>
    addressValuesFromProfile(profile.deliveryAddress)
  )
  const [fieldErrors, setFieldErrors] = useState<AddressFieldErrors>({})
  const [isSaving, setIsSaving] = useState(false)
  const [isClearing, setIsClearing] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [savedMessage, setSavedMessage] = useState<string | null>(null)
  const canEdit = profile.status === "active" && profile.role === "customer"

  function updateField(field: AddressField, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    setFieldErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
    setSavedMessage(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving || isClearing || !canEdit) return

    const errors = validateAddress(values)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setIsSaving(true)
    setSaveError(null)
    setSavedMessage(null)

    try {
      const address: SavedDeliveryAddress = {
        recipientName: values.recipientName.trim(),
        phone: values.phone.trim(),
        address: values.address.trim(),
        city: values.city.trim(),
        area: values.area.trim(),
      }
      const updatedProfile = await updateCurrentUserProfile({
        deliveryAddress: address,
      })
      onUpdated(updatedProfile)
      setValues(addressValuesFromProfile(updatedProfile.deliveryAddress))
      setSavedMessage(
        "Your saved delivery address has been updated and will prefill checkout."
      )
    } catch (error) {
      setSaveError(
        getErrorMessage(
          error,
          "We couldn't update your delivery address. Please try again."
        )
      )
    } finally {
      setIsSaving(false)
    }
  }

  async function handleClearAddress() {
    if (isSaving || isClearing || !canEdit) return

    setIsClearing(true)
    setSaveError(null)
    setSavedMessage(null)

    try {
      const updatedProfile = await updateCurrentUserProfile({
        deliveryAddress: null,
      })
      onUpdated(updatedProfile)
      setValues(addressValuesFromProfile(updatedProfile.deliveryAddress))
      setFieldErrors({})
      setSavedMessage("Your saved delivery address has been cleared.")
    } catch (error) {
      setSaveError(
        getErrorMessage(
          error,
          "We couldn't clear your delivery address. Please try again."
        )
      )
    } finally {
      setIsClearing(false)
    }
  }

  const isBusy = isSaving || isClearing
  const hasSavedAddress = profile.deliveryAddress !== null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Saved delivery address</CardTitle>
        <CardDescription>
          This address is used to prefill checkout. You can still edit the
          delivery details for any order during checkout.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {profile.status !== "active" && (
          <Alert>
            <CircleAlert aria-hidden="true" />
            <AlertTitle>Address editing unavailable</AlertTitle>
            <AlertDescription>
              Only active customer accounts can update a saved delivery
              address.
            </AlertDescription>
          </Alert>
        )}

        {!hasSavedAddress && (
          <p className="text-sm text-muted-foreground">
            No saved delivery address yet. Add one below to prefill checkout.
          </p>
        )}

        {saveError && (
          <Alert variant="destructive">
            <CircleAlert aria-hidden="true" />
            <AlertTitle>Delivery address could not be updated</AlertTitle>
            <AlertDescription>{saveError}</AlertDescription>
          </Alert>
        )}

        {savedMessage && (
          <Alert>
            <CircleCheck aria-hidden="true" />
            <AlertTitle>Saved delivery address</AlertTitle>
            <AlertDescription>{savedMessage}</AlertDescription>
          </Alert>
        )}

        <form
          noValidate
          onSubmit={(event) => void handleSubmit(event)}
          className="space-y-5"
        >
          <div className="space-y-2">
            <Label htmlFor={addressFieldIds.recipientName}>
              Recipient name
            </Label>
            <Input
              id={addressFieldIds.recipientName}
              name="recipientName"
              autoComplete="name"
              required
              maxLength={addressLimits.recipientName}
              disabled={isBusy || !canEdit}
              value={values.recipientName}
              onChange={(event) =>
                updateField("recipientName", event.currentTarget.value)
              }
              aria-invalid={Boolean(fieldErrors.recipientName)}
              aria-describedby={
                fieldErrors.recipientName
                  ? `${addressFieldIds.recipientName}-error`
                  : undefined
              }
            />
            {fieldErrors.recipientName && (
              <p
                id={`${addressFieldIds.recipientName}-error`}
                className="text-sm text-destructive"
              >
                {fieldErrors.recipientName}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor={addressFieldIds.phone}>Contact number</Label>
            <Input
              id={addressFieldIds.phone}
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              maxLength={addressLimits.phone}
              disabled={isBusy || !canEdit}
              value={values.phone}
              onChange={(event) =>
                updateField("phone", event.currentTarget.value)
              }
              aria-invalid={Boolean(fieldErrors.phone)}
              aria-describedby={
                fieldErrors.phone
                  ? `${addressFieldIds.phone}-error`
                  : undefined
              }
            />
            {fieldErrors.phone && (
              <p
                id={`${addressFieldIds.phone}-error`}
                className="text-sm text-destructive"
              >
                {fieldErrors.phone}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor={addressFieldIds.address}>Delivery address</Label>
            <Textarea
              id={addressFieldIds.address}
              name="address"
              autoComplete="street-address"
              required
              maxLength={addressLimits.address}
              disabled={isBusy || !canEdit}
              value={values.address}
              onChange={(event) =>
                updateField("address", event.currentTarget.value)
              }
              aria-invalid={Boolean(fieldErrors.address)}
              aria-describedby={
                fieldErrors.address
                  ? `${addressFieldIds.address}-error`
                  : undefined
              }
            />
            {fieldErrors.address && (
              <p
                id={`${addressFieldIds.address}-error`}
                className="text-sm text-destructive"
              >
                {fieldErrors.address}
              </p>
            )}
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor={addressFieldIds.city}>City</Label>
              <Input
                id={addressFieldIds.city}
                name="city"
                autoComplete="address-level2"
                required
                maxLength={addressLimits.city}
                disabled={isBusy || !canEdit}
                value={values.city}
                onChange={(event) =>
                  updateField("city", event.currentTarget.value)
                }
                aria-invalid={Boolean(fieldErrors.city)}
                aria-describedby={
                  fieldErrors.city
                    ? `${addressFieldIds.city}-error`
                    : undefined
                }
              />
              {fieldErrors.city && (
                <p
                  id={`${addressFieldIds.city}-error`}
                  className="text-sm text-destructive"
                >
                  {fieldErrors.city}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor={addressFieldIds.area}>Area</Label>
              <Input
                id={addressFieldIds.area}
                name="area"
                autoComplete="address-level3"
                required
                maxLength={addressLimits.area}
                disabled={isBusy || !canEdit}
                value={values.area}
                onChange={(event) =>
                  updateField("area", event.currentTarget.value)
                }
                aria-invalid={Boolean(fieldErrors.area)}
                aria-describedby={
                  fieldErrors.area
                    ? `${addressFieldIds.area}-error`
                    : undefined
                }
              />
              {fieldErrors.area && (
                <p
                  id={`${addressFieldIds.area}-error`}
                  className="text-sm text-destructive"
                >
                  {fieldErrors.area}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={isBusy || !canEdit}>
              {isSaving ? (
                <>
                  <Spinner aria-hidden="true" />
                  Saving address…
                </>
              ) : (
                <>
                  <Save aria-hidden="true" />
                  Save address
                </>
              )}
            </Button>
            {hasSavedAddress && (
              <Button
                type="button"
                variant="outline"
                disabled={isBusy || !canEdit}
                onClick={() => void handleClearAddress()}
              >
                {isClearing ? (
                  <>
                    <Spinner aria-hidden="true" />
                    Clearing address…
                  </>
                ) : (
                  <>
                    <Trash2 aria-hidden="true" />
                    Clear saved address
                  </>
                )}
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

export function ProfilePage() {
  const router = useRouter()
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const authSessionId = session?.session.id
  const [retryCount, setRetryCount] = useState(0)
  const [result, setResult] = useState<ProfileResult | null>(null)

  const state: ProfileState =
    !authSessionId
      ? { status: "loading" }
      : result?.sessionId === authSessionId && result.retry === retryCount
        ? result.state
        : { status: "loading" }

  useEffect(() => {
    if (sessionPending || session) return

    const callbackURL = getSafeRedirectPath("/profile")
    router.replace(`/login?callbackURL=${encodeURIComponent(callbackURL)}`)
  }, [router, session, sessionPending])

  useEffect(() => {
    if (!authSessionId) return

    let active = true
    void getCurrentUserProfile()
      .then((profile) => {
        if (active) {
          setResult({
            sessionId: authSessionId,
            retry: retryCount,
            state: { status: "ready", profile },
          })
        }
      })
      .catch((error: unknown) => {
        if (!active) return

        if (
          error instanceof ApiClientError &&
          error.code === "USER_NOT_REGISTERED"
        ) {
          const callbackURL = getSafeRedirectPath("/profile")
          router.replace(
            `/register/complete?callbackURL=${encodeURIComponent(callbackURL)}`
          )
          return
        }

        const code = error instanceof ApiClientError ? error.code : undefined
        const message =
          code === "FORBIDDEN"
            ? "This account cannot access profile details right now."
            : getErrorMessage(
                error,
                "We couldn't load your profile. Please try again."
              )

        setResult({
          sessionId: authSessionId,
          retry: retryCount,
          state: { status: "error", message },
        })
      })

    return () => {
      active = false
    }
  }, [authSessionId, retryCount, router])

  function handleProfileUpdated(updatedProfile: UserProfile) {
    if (!authSessionId) return
    setResult({
      sessionId: authSessionId,
      retry: retryCount,
      state: { status: "ready", profile: updatedProfile },
    })
  }

  return (
    <main className="gb-container flex-1 py-8 sm:py-12">
      <header className="mb-8">
        <p className="gb-eyebrow">Account</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
          Profile
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          View and update your GreenBasket profile details. Active customer
          accounts can also manage a saved delivery address.
        </p>
      </header>

      {sessionPending || state.status === "loading" ? (
        <ProfileSkeleton />
      ) : state.status === "error" ? (
        <Alert
          variant="destructive"
          className="items-center sm:grid-cols-[auto_1fr_auto]"
        >
          <CircleAlert aria-hidden="true" />
          <div>
            <AlertTitle>Profile could not be loaded</AlertTitle>
            <AlertDescription>{state.message}</AlertDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => setRetryCount((count) => count + 1)}
          >
            <RefreshCw aria-hidden="true" />
            Try again
          </Button>
        </Alert>
      ) : (
        <div className="space-y-6">
          <Card>
            <CardContent className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex min-w-0 flex-wrap items-center gap-4">
                <ProfileAvatar
                  key={state.profile.photoUrl ?? "no-photo"}
                  name={state.profile.name}
                  photoUrl={state.profile.photoUrl}
                />
                <div className="min-w-0 space-y-1">
                  <h2 className="text-xl font-semibold tracking-tight">
                    {state.profile.name}
                  </h2>
                  <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Mail aria-hidden="true" className="size-4 shrink-0" />
                    <span className="break-all">{state.profile.email}</span>
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Badge variant="outline">
                      {roleLabels[state.profile.role]}
                    </Badge>
                    <Badge
                      variant={
                        state.profile.status === "active"
                          ? "default"
                          : state.profile.status === "pending"
                            ? "secondary"
                            : "destructive"
                      }
                    >
                      {statusLabels[state.profile.status]}
                    </Badge>
                  </div>
                </div>
              </div>
              <Button
                render={<Link href={dashboardPaths[state.profile.role]} />}
                nativeButton={false}
                variant="outline"
              >
                Go to dashboard
              </Button>
            </CardContent>
          </Card>

          <ProfileDetailsForm
            profile={state.profile}
            onUpdated={handleProfileUpdated}
          />

          {state.profile.role === "customer" && (
            <SavedAddressCard
              profile={state.profile}
              onUpdated={handleProfileUpdated}
            />
          )}

          {state.profile.deliveryAddress && (
            <section aria-label="Saved address preview">
              <Card size="sm">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <MapPin aria-hidden="true" className="size-4" />
                    Current saved address
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-1 text-sm">
                  <p className="font-medium">
                    {state.profile.deliveryAddress.recipientName}
                  </p>
                  <p className="text-muted-foreground">
                    {state.profile.deliveryAddress.address},{" "}
                    {state.profile.deliveryAddress.area},{" "}
                    {state.profile.deliveryAddress.city}
                  </p>
                  <p className="flex items-center gap-1.5 text-muted-foreground">
                    <Phone aria-hidden="true" className="size-3.5 shrink-0" />
                    <span className="break-words">
                      {state.profile.deliveryAddress.phone}
                    </span>
                  </p>
                </CardContent>
              </Card>
            </section>
          )}
        </div>
      )}
    </main>
  )
}
