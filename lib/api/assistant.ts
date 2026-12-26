import { apiPost } from "@/lib/api/client"

export const ASSISTANT_MESSAGE_MAX_LENGTH = 1000

export type AssistantReply = {
  answer: string
}

export type AssistantMessageValidation =
  | { ok: true; message: string }
  | { ok: false; error: string }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function parseAssistantReply(value: unknown): AssistantReply {
  if (
    !isRecord(value) ||
    typeof value.answer !== "string" ||
    value.answer.trim().length === 0
  ) {
    throw new Error("The assistant response is invalid.")
  }

  return { answer: value.answer }
}

export function validateAssistantMessage(
  value: string
): AssistantMessageValidation {
  const message = value.trim()

  if (message.length === 0) {
    return { ok: false, error: "Enter a grocery question." }
  }

  if (message.length > ASSISTANT_MESSAGE_MAX_LENGTH) {
    return {
      ok: false,
      error: `Keep your question to ${ASSISTANT_MESSAGE_MAX_LENGTH} characters or fewer.`,
    }
  }

  if (/[\u0000-\u001F\u007F]/.test(message)) {
    return {
      ok: false,
      error: "Remove line breaks or control characters from your question.",
    }
  }

  return { ok: true, message }
}

export function askGroceryAssistant(message: string) {
  return apiPost("/assistant/chat", { message }, parseAssistantReply)
}
