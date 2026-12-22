import type { Metadata } from "next"

import { GoogleRegistrationCompletion } from "@/components/auth/google-registration-completion"
import { getSafeRedirectPath } from "@/lib/auth-redirect"
import type { RegistrationRole } from "@/lib/api/users"

export const metadata: Metadata = {
  title: "Complete registration | GreenBasket",
}

type SearchParams = Record<string, string | string[] | undefined>

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

function parseRegistrationRole(
  value: string | undefined
): RegistrationRole | null {
  return value === "customer" || value === "manager" ? value : null
}

export default async function GoogleRegistrationCompletePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const params = await searchParams
  const initialRole = parseRegistrationRole(firstValue(params.role))
  const callbackURL = getSafeRedirectPath(firstValue(params.callbackURL))

  return (
    <GoogleRegistrationCompletion
      initialRole={initialRole}
      callbackURL={callbackURL}
    />
  )
}
