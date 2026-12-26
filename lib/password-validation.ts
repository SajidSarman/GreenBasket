export const passwordRules = [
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

export function getPasswordErrors(value: string) {
  return passwordRules
    .filter((rule) => !rule.test(value))
    .map((rule) => rule.label)
}
