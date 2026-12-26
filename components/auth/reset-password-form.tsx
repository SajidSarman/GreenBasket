"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, type FormEvent } from "react"
import { CircleAlert } from "lucide-react"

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
import { toast } from "@/components/ui/toast"
import { authClient } from "@/lib/auth-client"
import { getPasswordErrors, passwordRules } from "@/lib/password-validation"

type FieldErrors = Partial<Record<"password" | "confirmPassword", string>>

export function ResetPasswordForm({
  token,
  errorParam,
}: {
  token: string | null
  errorParam: string | null
}) {
  const router = useRouter()
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [passwordTouched, setPasswordTouched] = useState(false)
  const [hasSubmitted, setHasSubmitted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const passwordErrors = getPasswordErrors(password)
  const showPasswordChecks = passwordTouched || hasSubmitted
  const isInvalidLink = !token || Boolean(errorParam)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setHasSubmitted(true)

    if (!token) return

    const errors: FieldErrors = {}
    if (getPasswordErrors(password).length > 0) {
      errors.password = "Meet all password requirements."
    }
    if (!confirmPassword) {
      errors.confirmPassword = "Confirm your new password."
    } else if (confirmPassword !== password) {
      errors.confirmPassword = "Passwords do not match."
    }

    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setIsSubmitting(true)
    try {
      const result = await authClient.resetPassword({
        newPassword: password,
        token,
      })

      if (result.error) {
        toast.add({
          title: "Could not reset password",
          description:
            result.error.message ||
            "This reset link may be invalid or expired. Request a new link and try again.",
          type: "error",
          priority: "high",
        })
        return
      }

      toast.add({
        title: "Password updated",
        description: "Your password was reset. Sign in with your new password.",
        type: "success",
      })
      router.replace("/login")
    } catch (error) {
      toast.add({
        title: "Could not reset password",
        description:
          error instanceof Error && error.message
            ? error.message
            : "Please try again or request a new reset link.",
        type: "error",
        priority: "high",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isInvalidLink) {
    return (
      <main className="gb-section flex flex-1 items-center py-10 sm:py-16">
        <section className="gb-container flex w-full justify-center">
          <Card className="w-full max-w-xl">
            <CardHeader>
              <p className="gb-eyebrow">Account recovery</p>
              <CardTitle className="flex items-center gap-2 text-2xl sm:text-3xl">
                <CircleAlert
                  aria-hidden="true"
                  className="size-6 text-destructive"
                />
                Reset link unavailable
              </CardTitle>
              <CardDescription>
                This password reset link is invalid or has expired. Request a
                new link to continue.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-3">
                <Button
                  render={<Link href="/forgot-password" />}
                  nativeButton={false}
                >
                  Request a new link
                </Button>
                <Button
                  render={<Link href="/login" />}
                  nativeButton={false}
                  variant="outline"
                >
                  Back to sign in
                </Button>
              </div>
            </CardContent>
          </Card>
        </section>
      </main>
    )
  }

  return (
    <main className="gb-section flex flex-1 items-center py-10 sm:py-16">
      <section className="gb-container flex w-full justify-center">
        <Card className="w-full max-w-xl">
          <CardHeader>
            <p className="gb-eyebrow">Account recovery</p>
            <CardTitle className="text-2xl sm:text-3xl">
              Choose a new password
            </CardTitle>
            <CardDescription>
              Use at least 6 characters, including uppercase and lowercase
              letters.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form
              noValidate
              onSubmit={(event) => void handleSubmit(event)}
              className="space-y-5"
            >
              <div className="space-y-2">
                <Label htmlFor="reset-password">New password</Label>
                <Input
                  id="reset-password"
                  name="newPassword"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={password}
                  onBlur={() => setPasswordTouched(true)}
                  onChange={(event) => {
                    setPassword(event.currentTarget.value)
                    setFieldErrors((current) => ({
                      ...current,
                      password: undefined,
                      confirmPassword: undefined,
                    }))
                  }}
                  aria-invalid={
                    showPasswordChecks && passwordErrors.length > 0
                  }
                  aria-describedby={
                    fieldErrors.password
                      ? "reset-password-rules reset-password-error"
                      : "reset-password-rules"
                  }
                />
                <div id="reset-password-rules" aria-live="polite">
                  {!showPasswordChecks ? (
                    <p className="text-xs text-muted-foreground">
                      Use at least 6 characters, including uppercase and
                      lowercase letters.
                    </p>
                  ) : (
                    <ul className="space-y-1 text-xs">
                      {passwordRules.map((rule) => {
                        const isMet = rule.test(password)
                        return (
                          <li
                            key={rule.label}
                            className={
                              isMet ? "text-primary" : "text-destructive"
                            }
                          >
                            {isMet ? "✓" : "•"} {rule.label}
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>
                {fieldErrors.password && (
                  <p
                    id="reset-password-error"
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="reset-confirm-password">
                  Confirm new password
                </Label>
                <Input
                  id="reset-confirm-password"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(event) => {
                    setConfirmPassword(event.currentTarget.value)
                    setFieldErrors((current) => ({
                      ...current,
                      confirmPassword: undefined,
                    }))
                  }}
                  aria-invalid={Boolean(fieldErrors.confirmPassword)}
                  aria-describedby={
                    fieldErrors.confirmPassword
                      ? "reset-confirm-password-error"
                      : undefined
                  }
                />
                {fieldErrors.confirmPassword && (
                  <p
                    id="reset-confirm-password-error"
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {fieldErrors.confirmPassword}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={isSubmitting}
              >
                {isSubmitting ? "Updating…" : "Update password"}
              </Button>

              <p className="text-center text-sm text-muted-foreground">
                <Link
                  href="/login"
                  className="font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  Back to sign in
                </Link>
              </p>
            </form>
          </CardContent>
        </Card>
      </section>
    </main>
  )
}
