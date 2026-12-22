const REDIRECT_BASE_URL = "https://greenbasket.invalid"

export function getSafeRedirectPath(value: string | null | undefined) {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    /[\u0000-\u001f]/.test(value)
  ) {
    return "/"
  }

  try {
    const destination = new URL(value, REDIRECT_BASE_URL)
    if (destination.origin !== REDIRECT_BASE_URL) return "/"

    return `${destination.pathname}${destination.search}${destination.hash}`
  } catch {
    return "/"
  }
}
