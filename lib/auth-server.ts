import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { getSafeRedirectPath } from "@/lib/auth-redirect"
import { getAuth } from "@/lib/auth"

export async function getServerSession() {
  const requestHeaders = await headers()
  return (await getAuth()).api.getSession({ headers: requestHeaders })
}

export async function requireServerSession(callbackURL: string) {
  const session = await getServerSession()
  if (!session) {
    const safeCallbackURL = getSafeRedirectPath(callbackURL)
    redirect(`/login?callbackURL=${encodeURIComponent(safeCallbackURL)}`)
  }

  return session
}
