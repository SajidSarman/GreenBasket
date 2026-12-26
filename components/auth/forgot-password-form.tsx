"use client"

import Link from "next/link"
import { useState, type FormEvent } from "react"
import { CircleCheck, Mail } from "lucide-react"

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

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("")
  const [emailError, setEmailError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedEmail = email.trim()
    if (!trimmedEmail) {
      setEmailError("Enter your email address.")
      return
    }
    if (!isValidEmail(trimmedEmail)) {
      setEmailError("Enter a valid email address.")
      return
    }

    setEmailError(null)
    setIsSubmitting(true)

    try {
      const result = await authClient.requestPasswordReset({
        email: trimmedEmail,
        redirectTo: `${window.location.origin}/reset-password`,
      })

      if (result.error) {
        toast.add({
          title: "Could not send reset email",
          description:
            result.error.message ||
            "Password reset email delivery is unavailable. Please try again later.",
          type: "error",
          priority: "high",
        })
        return
      }

      setSubmittedEmail(trimmedEmail)
      toast.add({
        title: "Check your email",
        description:
          "If an account exists for that address, a password reset link is on its way.",
        type: "success",
      })
    } catch (error) {
      toast.add({
        title: "Could not send reset email",
        description:
          error instanceof Error && error.message
            ? error.message
            : "Password reset email delivery is unavailable. Please try again later.",
        type: "error",
        priority: "high",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="gb-section flex flex-1 items-center py-10 sm:py-16">
      <section className="gb-container flex w-full justify-center">
        <Card className="w-full max-w-xl">
          <CardHeader>
            <p className="gb-eyebrow">Account recovery</p>
            <CardTitle className="text-2xl sm:text-3xl">
              Forgot your password?
            </CardTitle>
            <CardDescription>
              Enter your account email and we will send you a link to choose a
              new password.
            </CardDescription>
          </CardHeader>

          <CardContent>
            {submittedEmail ? (
              <div role="status" className="space-y-5">
                <div className="flex items-start gap-3 rounded-2xl border border-border bg-muted/40 p-4">
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                    <CircleCheck aria-hidden="true" className="size-5" />
                  </span>
                  <div className="space-y-1 text-sm">
                    <p className="font-medium">Check your inbox</p>
                    <p className="text-muted-foreground">
                      If an account exists for{" "}
                      <span className="font-medium text-foreground">
                        {submittedEmail}
                      </span>
                      , a password reset link is on its way. The link expires in
                      one hour.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setSubmittedEmail(null)
                      setEmail(submittedEmail)
                    }}
                  >
                    <Mail aria-hidden="true" />
                    Use a different email
                  </Button>
                  <Button
                    render={<Link href="/login" />}
                    nativeButton={false}
                  >
                    Back to sign in
                  </Button>
                </div>
              </div>
            ) : (
              <form
                noValidate
                onSubmit={(event) => void handleSubmit(event)}
                className="space-y-5"
              >
                <div className="space-y-2">
                  <Label htmlFor="forgot-email">Email</Label>
                  <Input
                    id="forgot-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(event) => {
                      setEmail(event.currentTarget.value)
                      if (emailError) setEmailError(null)
                    }}
                    aria-invalid={Boolean(emailError)}
                    aria-describedby={
                      emailError ? "forgot-email-error" : undefined
                    }
                  />
                  {emailError && (
                    <p
                      id="forgot-email-error"
                      role="alert"
                      className="text-sm text-destructive"
                    >
                      {emailError}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Sending…" : "Send reset link"}
                </Button>

                <p className="text-center text-sm text-muted-foreground">
                  Remembered your password?{" "}
                  <Link
                    href="/login"
                    className="font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    Sign in
                  </Link>
                </p>
              </form>
            )}
          </CardContent>
        </Card>
      </section>
    </main>
  )
}
