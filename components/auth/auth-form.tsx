"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState, type FormEvent } from "react"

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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { toast } from "@/components/ui/toast"
import { ApiClientError } from "@/lib/api/client"
import {
  createBackendUser,
  getCurrentUserProfile,
  type RegistrationRole,
} from "@/lib/api/users"
import { getSafeRedirectPath } from "@/lib/auth-redirect"
import { signIn, signInWithGoogle, signUp } from "@/lib/auth-client"

type AuthFormProps = {
  mode: "login" | "register"
}

type FormErrors = Partial<
  Record<"name" | "email" | "photoUrl" | "password", string>
>

const passwordRules = [
  {
    label: "At least 6 characters",
    test: (value: string) => value.length >= 6,
  },
  {
    label: "At least one uppercase letter",
    test: (value: string) => /[A-Z]/.test(value),
  },
  {
    label: "At least one lowercase letter",
    test: (value: string) => /[a-z]/.test(value),
  },
]

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

function isHttpUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === "http:" || url.protocol === "https:"
  } catch {
    return false
  }
}

function getPasswordErrors(value: string) {
  return passwordRules
    .filter((rule) => !rule.test(value))
    .map((rule) => rule.label)
}

function getCallbackURL() {
  const query = new URLSearchParams(window.location.search)
  return getSafeRedirectPath(query.get("callbackURL"))
}

function addErrorToast(title: string, error: unknown, fallback: string) {
  toast.add({
    title,
    description:
      error instanceof Error && error.message ? error.message : fallback,
    type: "error",
    priority: "high",
  })
}

export function AccountRoleFields({
  role,
  onChange,
  idPrefix,
}: {
  role: RegistrationRole
  onChange: (role: RegistrationRole) => void
  idPrefix: string
}) {
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium">Account type</legend>
      <RadioGroup
        value={role}
        onValueChange={(value) => {
          if (value === "customer" || value === "manager") onChange(value)
        }}
        className="sm:grid-cols-2"
        aria-label="Account type"
      >
        <div className="flex items-start gap-3 rounded-2xl border border-border p-4">
          <RadioGroupItem
            id={`${idPrefix}-customer`}
            value="customer"
            aria-labelledby={`${idPrefix}-customer-label`}
          />
          <div className="space-y-1">
            <Label
              id={`${idPrefix}-customer-label`}
              htmlFor={`${idPrefix}-customer`}
              className="cursor-pointer"
            >
              Customer
            </Label>
            <p className="text-sm text-muted-foreground">
              Shop fresh groceries for delivery.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3 rounded-2xl border border-border p-4">
          <RadioGroupItem
            id={`${idPrefix}-manager`}
            value="manager"
            aria-labelledby={`${idPrefix}-manager-label`}
            aria-describedby={`${idPrefix}-manager-description`}
          />
          <div className="space-y-1">
            <Label
              id={`${idPrefix}-manager-label`}
              htmlFor={`${idPrefix}-manager`}
              className="cursor-pointer"
            >
              Store manager
            </Label>
            <p
              id={`${idPrefix}-manager-description`}
              className="text-sm text-muted-foreground"
            >
              Manager accounts stay pending until approved.
            </p>
          </div>
        </div>
      </RadioGroup>
    </fieldset>
  )
}

export function AuthForm({ mode }: AuthFormProps) {
  const isRegister = mode === "register"
  const router = useRouter()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [photoUrl, setPhotoUrl] = useState("")
  const [password, setPassword] = useState("")
  const [role, setRole] = useState<RegistrationRole>("customer")
  const [fieldErrors, setFieldErrors] = useState<FormErrors>({})
  const [passwordTouched, setPasswordTouched] = useState(false)
  const [hasSubmitted, setHasSubmitted] = useState(false)
  const [accountCreated, setAccountCreated] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const oauthErrorHandled = useRef(false)

  const passwordErrors = getPasswordErrors(password)
  const showPasswordChecks = passwordTouched || hasSubmitted

  useEffect(() => {
    const query = new URLSearchParams(window.location.search)
    if (query.get("oauthError") === "1" && !oauthErrorHandled.current) {
      oauthErrorHandled.current = true
      toast.add({
        title: "Google sign-in failed",
        description: "Please try Google sign-in again or use email instead.",
        type: "error",
        priority: "high",
      })
    }
  }, [])

  function validateForm(): FormErrors {
    const errors: FormErrors = {}

    if (!email.trim()) {
      errors.email = "Enter your email address."
    } else if (!isValidEmail(email.trim())) {
      errors.email = "Enter a valid email address."
    }

    if (!isRegister || accountCreated) return errors

    if (!name.trim()) errors.name = "Enter your name."
    if (photoUrl.trim() && !isHttpUrl(photoUrl.trim())) {
      errors.photoUrl = "Enter a valid http or https image URL."
    }
    if (passwordErrors.length > 0) {
      errors.password = "Meet all password requirements."
    }

    return errors
  }

  function clearFieldError(field: keyof FormErrors) {
    setFieldErrors((current) => ({ ...current, [field]: undefined }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setHasSubmitted(true)

    const errors = validateForm()
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setIsSubmitting(true)
    let identityCreated = accountCreated

    try {
      const callbackURL = getCallbackURL()

      if (isRegister) {
        if (!accountCreated) {
          const result = await signUp.email({
            name: name.trim(),
            email: email.trim(),
            password,
            image: photoUrl.trim() || undefined,
          })

          if (result.error) {
            addErrorToast(
              "Registration failed",
              result.error,
              "Please review your details and try again."
            )
            return
          }

          identityCreated = true
          setAccountCreated(true)
          setPassword("")
        }

        const profile = await createBackendUser(role)
        toast.add({
          title: "Account ready",
          description:
            profile.role === "manager" && profile.status === "pending"
              ? "Your manager account is pending approval."
              : "Your GreenBasket account is ready.",
          type: "success",
        })
      } else {
        const result = await signIn.email({
          email: email.trim(),
          password,
        })

        if (result.error) {
          addErrorToast(
            "Sign-in failed",
            result.error,
            "Check your email and password, then try again."
          )
          return
        }

        try {
          await getCurrentUserProfile()
        } catch (error) {
          if (
            error instanceof ApiClientError &&
            error.code === "USER_NOT_REGISTERED"
          ) {
            router.replace(
              `/register/complete?callbackURL=${encodeURIComponent(callbackURL)}`
            )
            return
          }
        }
      }

      router.replace(callbackURL)
    } catch (error) {
      if (isRegister && identityCreated) {
        setAccountCreated(true)
        addErrorToast(
          "Account created, profile setup incomplete",
          error,
          "Your GreenBasket profile could not be completed. Retry setup when the profile service is available."
        )
      } else {
        addErrorToast(
          isRegister ? "Registration failed" : "Sign-in failed",
          error,
          "Please try again."
        )
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleGoogleSignIn() {
    setIsSubmitting(true)
    try {
      const callbackURL = getCallbackURL()
      const newUserParameters = new URLSearchParams({ callbackURL })
      if (isRegister) newUserParameters.set("role", role)

      const result = await signInWithGoogle({
        callbackURL,
        newUserCallbackURL: `/register/complete?${newUserParameters.toString()}`,
        errorCallbackURL: "/login?oauthError=1",
      })

      if (result.error) {
        addErrorToast(
          "Google sign-in failed",
          result.error,
          "Google sign-in is unavailable. Please try email instead."
        )
      }
    } catch (error) {
      addErrorToast(
        "Google sign-in failed",
        error,
        "Google sign-in is unavailable. Please try email instead."
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const passwordField = !accountCreated && (
    <div className="space-y-2">
      <Label htmlFor="auth-password">Password</Label>
      <Input
        id="auth-password"
        name="password"
        type="password"
        autoComplete={isRegister ? "new-password" : "current-password"}
        required
        value={password}
        onBlur={() => setPasswordTouched(true)}
        onChange={(event) => {
          setPassword(event.currentTarget.value)
          clearFieldError("password")
        }}
        aria-invalid={
          isRegister && showPasswordChecks && passwordErrors.length > 0
        }
        aria-describedby={isRegister ? "password-rules" : undefined}
        className="mt-2"
      />
      {isRegister && (
        <div id="password-rules" aria-live="polite">
          {!showPasswordChecks ? (
            <p className="text-xs text-muted-foreground">
              Use at least 6 characters, including uppercase and lowercase
              letters.
            </p>
          ) : (
            <ul className="space-y-1 text-xs">
              {passwordRules.map((rule) => {
                const isMet = rule.test(password)
                return (
                  <li
                    key={rule.label}
                    className={isMet ? "text-primary" : "text-destructive"}
                  >
                    {isMet ? "✓" : "•"} {rule.label}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )

  return (
    <main className="gb-section flex flex-1 items-center py-10 sm:py-16">
      <section className="gb-container flex w-full justify-center">
        <Card className="w-full max-w-xl">
          <CardHeader>
            <p className="gb-eyebrow">
              {isRegister ? "Join GreenBasket" : "Welcome back"}
            </p>
            <CardTitle className="text-2xl sm:text-3xl">
              {isRegister ? "Create your account" : "Sign in"}
            </CardTitle>
            <CardDescription>
              {isRegister
                ? "Set up your account to shop fresh or manage a store."
                : "Sign in to continue to your GreenBasket account."}
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form noValidate onSubmit={(event) => void handleSubmit(event)}>
              <div className="space-y-5">
                {isRegister && !accountCreated && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="auth-name">Name</Label>
                      <Input
                        id="auth-name"
                        name="name"
                        autoComplete="name"
                        required
                        value={name}
                        onChange={(event) => {
                          setName(event.currentTarget.value)
                          clearFieldError("name")
                        }}
                        aria-invalid={Boolean(fieldErrors.name)}
                        aria-describedby={
                          fieldErrors.name ? "auth-name-error" : undefined
                        }
                      />
                      {fieldErrors.name && (
                        <p
                          id="auth-name-error"
                          className="text-sm text-destructive"
                        >
                          {fieldErrors.name}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="auth-email">Email</Label>
                      <Input
                        id="auth-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(event) => {
                          setEmail(event.currentTarget.value)
                          clearFieldError("email")
                        }}
                        aria-invalid={Boolean(fieldErrors.email)}
                        aria-describedby={
                          fieldErrors.email ? "auth-email-error" : undefined
                        }
                      />
                      {fieldErrors.email && (
                        <p
                          id="auth-email-error"
                          className="text-sm text-destructive"
                        >
                          {fieldErrors.email}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="auth-photo-url">
                        Photo URL{" "}
                        <span className="text-muted-foreground">
                          (optional)
                        </span>
                      </Label>
                      <Input
                        id="auth-photo-url"
                        name="photoUrl"
                        type="url"
                        inputMode="url"
                        autoComplete="url"
                        placeholder="https://example.com/photo.jpg"
                        value={photoUrl}
                        onChange={(event) => {
                          setPhotoUrl(event.currentTarget.value)
                          clearFieldError("photoUrl")
                        }}
                        aria-invalid={Boolean(fieldErrors.photoUrl)}
                        aria-describedby={
                          fieldErrors.photoUrl ? "auth-photo-error" : undefined
                        }
                      />
                      {fieldErrors.photoUrl && (
                        <p
                          id="auth-photo-error"
                          className="text-sm text-destructive"
                        >
                          {fieldErrors.photoUrl}
                        </p>
                      )}
                    </div>
                  </>
                )}

                {(!isRegister || accountCreated) && (
                  <div className="space-y-2">
                    <Label htmlFor="auth-email">Email</Label>
                    <Input
                      id="auth-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(event) => {
                        setEmail(event.currentTarget.value)
                        clearFieldError("email")
                      }}
                      aria-invalid={Boolean(fieldErrors.email)}
                      aria-describedby={
                        fieldErrors.email ? "auth-email-error" : undefined
                      }
                    />
                    {fieldErrors.email && (
                      <p
                        id="auth-email-error"
                        className="text-sm text-destructive"
                      >
                        {fieldErrors.email}
                      </p>
                    )}
                  </div>
                )}

                {passwordField}

                {isRegister && (
                  <>
                    {accountCreated && (
                      <div
                        role="status"
                        className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground"
                      >
                        Your identity account was created, but GreenBasket
                        profile setup is incomplete. You can retry it below.
                      </div>
                    )}
                    <AccountRoleFields
                      role={role}
                      onChange={setRole}
                      idPrefix="register-role"
                    />
                  </>
                )}

                {!isRegister && (
                  <div className="space-y-1">
                    <Button
                      type="button"
                      variant="link"
                      disabled
                      aria-describedby="password-reset-unavailable"
                      className="h-auto px-0"
                    >
                      Forgot password?
                    </Button>
                    <p
                      id="password-reset-unavailable"
                      className="text-xs text-muted-foreground"
                    >
                      Password reset is not configured yet.
                    </p>
                  </div>
                )}

                <Button
                  type="submit"
                  className="w-full"
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? "Please wait…"
                    : accountCreated
                      ? "Retry profile setup"
                      : isRegister
                        ? "Create account"
                        : "Sign in"}
                </Button>
              </div>
            </form>

            <div className="my-5 flex items-center gap-3">
              <span className="h-px flex-1 bg-border" />
              <span className="text-xs text-muted-foreground">OR</span>
              <span className="h-px flex-1 bg-border" />
            </div>

            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={isSubmitting || accountCreated}
              onClick={() => void handleGoogleSignIn()}
            >
              Continue with Google
            </Button>

            <p className="mt-5 text-center text-sm text-muted-foreground">
              {isRegister ? "Already have an account?" : "New to GreenBasket?"}{" "}
              <Link
                href={isRegister ? "/login" : "/register"}
                className="font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {isRegister ? "Sign in" : "Create an account"}
              </Link>
            </p>
          </CardContent>
        </Card>
      </section>
    </main>
  )
}
