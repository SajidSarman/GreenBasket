"use client"

import { RouteErrorState } from "@/components/states/route-error-state"

type ErrorProps = {
  error: Error & { digest?: string }
  retry: () => void
}

export default function Error({ error, retry }: ErrorProps) {
  return (
    <RouteErrorState retry={retry} errorReference={error.digest} />
  )
}
