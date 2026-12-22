"use client"

import { useRouter } from "next/navigation"
import { useState } from "react"

import { AccountRoleFields } from "@/components/auth/auth-form"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { toast } from "@/components/ui/toast"
import { createBackendUser, type RegistrationRole } from "@/lib/api/users"
import { getSafeRedirectPath } from "@/lib/auth-redirect"
import { authClient } from "@/lib/auth-client"

export function GoogleRegistrationCompletion({
  initialRole,
  callbackURL,
}: {
  initialRole: RegistrationRole | null
  callbackURL: string
}) {
  const router = useRouter()
  const { data: session, isPending } = authClient.useSession()
  const [role, setRole] = useState<RegistrationRole>(initialRole ?? "customer")
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleComplete() {
    if (!session) return

    setIsSubmitting(true)
    try {
      const profile = await createBackendUser(role)
      toast.add({
        title: "Account ready",
        description:
          profile.role === "manager" && profile.status === "pending"
            ? "Your manager account is pending approval."
            : "Your GreenBasket account is ready.",
        type: "success",
      })
      router.replace(getSafeRedirectPath(callbackURL))
    } catch (error) {
      toast.add({
        title: "Profile setup failed",
        description:
          error instanceof Error
            ? error.message
            : "Your GreenBasket profile could not be completed. Please try again.",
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
            <p className="gb-eyebrow">Google account connected</p>
            <CardTitle className="text-2xl sm:text-3xl">
              Finish your GreenBasket profile
            </CardTitle>
            <CardDescription>
              Choose a customer or manager account. Existing GreenBasket roles
              are not changed by this step.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {isPending ? (
              <p role="status" className="text-sm text-muted-foreground">
                Checking your sign-in…
              </p>
            ) : session ? (
              <>
                <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm">
                  <p className="font-medium">{session.user.name}</p>
                  <p className="text-muted-foreground">{session.user.email}</p>
                </div>
                <AccountRoleFields
                  role={role}
                  onChange={setRole}
                  idPrefix="google-role"
                />
                <Button
                  type="button"
                  className="w-full"
                  disabled={isSubmitting}
                  onClick={() => void handleComplete()}
                >
                  {isSubmitting ? "Please wait…" : "Complete registration"}
                </Button>
              </>
            ) : (
              <div className="space-y-3">
                <p role="alert" className="text-sm text-destructive">
                  Your Google session is unavailable. Please sign in again.
                </p>
                <Button
                  render={<a href="/login" />}
                  nativeButton={false}
                  variant="outline"
                >
                  Return to sign in
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </main>
  )
}
