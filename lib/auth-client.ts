import { createAuthClient } from "better-auth/react"
import { jwtClient } from "better-auth/client/plugins"

export const authClient = createAuthClient({
  /** The base URL of the server (optional if you're using the same domain) */
  baseURL: process.env.BETTER_AUTH_URL,
  plugins: [jwtClient()],
})

export const { getSession, signIn, signOut, signUp, useSession } = authClient

export function signInWithGoogle(options: {
  callbackURL: string
  newUserCallbackURL: string
  errorCallbackURL: string
}) {
  return authClient.signIn.social({ provider: "google", ...options })
}
