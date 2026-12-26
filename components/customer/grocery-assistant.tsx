"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import {
  CircleAlert,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  UserRound,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  Bubble,
  BubbleContent,
} from "@/components/ui/bubble"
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
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageHeader,
} from "@/components/ui/message"
import { Spinner } from "@/components/ui/spinner"
import {
  ASSISTANT_MESSAGE_MAX_LENGTH,
  askGroceryAssistant,
  validateAssistantMessage,
} from "@/lib/api/assistant"
import { ApiClientError } from "@/lib/api/client"

type ChatMessage = {
  id: string
  role: "user" | "assistant"
  content: string
}

type AssistantErrorState = {
  title: string
  message: string
  code?: string
  retryAfterSeconds?: number
}

const suggestedQuestions = [
  {
    label: "Recommendations",
    question: "Which fresh vegetables are good value right now?",
  },
  {
    label: "Alternatives",
    question:
      "What can I use instead of eggs if they are unavailable in the catalogue?",
  },
  {
    label: "Weekly list",
    question: "Suggest a weekly grocery list for a family of four.",
  },
  {
    label: "Meal ideas",
    question: "What groceries do I need for a simple vegetable curry?",
  },
  {
    label: "Units and quantities",
    question:
      "How much rice should I buy for four people, and what do the product units mean?",
  },
  {
    label: "Current offers",
    question: "Which products currently have a discount?",
  },
]

function getAssistantError(error: unknown): AssistantErrorState {
  if (error instanceof ApiClientError) {
    if (error.code === "RATE_LIMITED" || error.status === 429) {
      const retryAfterSeconds =
        error.retryAfterSeconds && error.retryAfterSeconds > 0
          ? error.retryAfterSeconds
          : undefined
      return {
        title: "Assistant limit reached",
        message: error.message || "Please wait before asking another question.",
        code: error.code,
        retryAfterSeconds,
      }
    }

    if (error.code === "ASSISTANT_UNAVAILABLE" || error.status === 503) {
      return {
        title: "Assistant temporarily unavailable",
        message:
          "The grocery assistant could not answer right now. Please try again shortly.",
        code: error.code,
      }
    }

    if (error.status === 401) {
      return {
        title: "Session expired",
        message:
          "Your session could not be verified. Please sign in again to use the assistant.",
        code: error.code,
      }
    }

    if (error.status === 403) {
      return {
        title: "Assistant access unavailable",
        message:
          "Only active customer accounts can use the grocery assistant.",
        code: error.code,
      }
    }

    return {
      title: "Could not get an answer",
      message: error.message || "The assistant request failed. Please try again.",
      code: error.code,
    }
  }

  return {
    title: "Could not get an answer",
    message:
      error instanceof Error && error.message
        ? error.message
        : "The assistant request failed. Please try again.",
  }
}

type GroceryAssistantProps = {
  variant?: "page" | "panel"
}

export function GroceryAssistant({
  variant = "page",
}: GroceryAssistantProps = {}) {
  const isPanel = variant === "panel"
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState("")
  const [inputError, setInputError] = useState<string | null>(null)
  const [error, setError] = useState<AssistantErrorState | null>(null)
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(
    null
  )
  const [isSending, setIsSending] = useState(false)
  const [rateLimitSeconds, setRateLimitSeconds] = useState(0)
  const nextId = useRef(0)
  const transcriptRef = useRef<HTMLDivElement>(null)

  const isRateLimited = rateLimitSeconds > 0

  useEffect(() => {
    if (rateLimitSeconds <= 0) return

    const clearsRateLimitError = rateLimitSeconds === 1
    const timeout = window.setTimeout(() => {
      setRateLimitSeconds((current) => Math.max(0, current - 1))
      if (clearsRateLimitError) {
        setError((current) =>
          current?.code === "RATE_LIMITED" ? null : current
        )
      }
    }, 1000)
    return () => window.clearTimeout(timeout)
  }, [rateLimitSeconds])

  useEffect(() => {
    const transcript = transcriptRef.current
    if (!transcript) return

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches
    transcript.scrollTo({
      top: transcript.scrollHeight,
      behavior: reduceMotion ? "auto" : "smooth",
    })
  }, [messages, isSending])

  function createMessageId() {
    nextId.current += 1
    return `assistant-message-${nextId.current}`
  }

  async function requestAnswer(
    message: string,
    options: { appendUserMessage: boolean }
  ) {
    if (isSending || isRateLimited) return

    setIsSending(true)
    setError(null)
    setLastFailedMessage(null)

    if (options.appendUserMessage) {
      setMessages((current) => [
        ...current,
        { id: createMessageId(), role: "user", content: message },
      ])
      setDraft("")
    }

    try {
      const reply = await askGroceryAssistant(message)
      setMessages((current) => [
        ...current,
        {
          id: createMessageId(),
          role: "assistant",
          content: reply.answer,
        },
      ])
    } catch (requestError) {
      const assistantError = getAssistantError(requestError)
      setError(assistantError)
      setLastFailedMessage(message)

      if (assistantError.retryAfterSeconds) {
        setRateLimitSeconds(assistantError.retryAfterSeconds)
      }
    } finally {
      setIsSending(false)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSending || isRateLimited) return

    const validation = validateAssistantMessage(draft)
    if (!validation.ok) {
      setInputError(validation.error)
      return
    }

    setInputError(null)
    void requestAnswer(validation.message, { appendUserMessage: true })
  }

  function handleSuggestion(question: string) {
    if (isSending || isRateLimited) return
    setInputError(null)
    void requestAnswer(question, { appendUserMessage: true })
  }

  function handleNewChat() {
    if (isSending) return
    setMessages([])
    setDraft("")
    setInputError(null)
    setError(null)
    setLastFailedMessage(null)
  }

  return (
    <section
      aria-labelledby={isPanel ? undefined : "assistant-heading"}
      aria-label={isPanel ? "Grocery assistant chat" : undefined}
      className={
        isPanel ? "flex min-h-0 flex-1 flex-col gap-3" : "space-y-5"
      }
    >
      {isPanel ? (
        messages.length > 0 ? (
          <div className="flex shrink-0 justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleNewChat}
              disabled={isSending}
            >
              <Trash2 aria-hidden="true" />
              New chat
            </Button>
          </div>
        ) : null
      ) : (
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="gb-eyebrow">AI grocery helper</p>
            <h2
              id="assistant-heading"
              className="mt-2 flex items-center gap-2 text-2xl font-semibold tracking-tight"
            >
              <Sparkles aria-hidden="true" className="size-6 text-primary" />
              Grocery assistant
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Ask about currently available products, prices, alternatives, meal
              groceries, weekly lists, or product units. Answers use the current
              GreenBasket catalogue and cannot place orders or reserve stock.
            </p>
          </div>
          {messages.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleNewChat}
              disabled={isSending}
            >
              <Trash2 aria-hidden="true" />
              New chat
            </Button>
          )}
        </div>
      )}

      <Card
        size={isPanel ? "sm" : "default"}
        className={isPanel ? "min-h-0 flex-1" : undefined}
      >
        {(!isPanel || messages.length === 0) && (
          <CardHeader className={isPanel ? "shrink-0 gap-2" : undefined}>
            <CardTitle
              className={
                isPanel ? "text-xs font-medium text-muted-foreground" : "text-base"
              }
            >
              Suggested questions
            </CardTitle>
            {!isPanel && (
              <CardDescription>
                Pick a prompt to start, or type your own grocery question below.
              </CardDescription>
            )}
            <div
              className={
                isPanel
                  ? "mt-1 flex flex-wrap gap-1.5"
                  : "mt-2 grid gap-2 sm:grid-cols-2"
              }
            >
              {suggestedQuestions.map((item) => (
                <Button
                  key={item.label}
                  type="button"
                  variant="outline"
                  size={isPanel ? "xs" : "sm"}
                  className={
                    isPanel
                      ? "h-auto rounded-full px-2.5 py-1 text-xs whitespace-nowrap"
                      : "h-auto items-start justify-start px-3 py-2 text-left whitespace-normal"
                  }
                  disabled={isSending || isRateLimited}
                  onClick={() => handleSuggestion(item.question)}
                  aria-label={
                    isPanel ? `${item.label}: ${item.question}` : undefined
                  }
                >
                  {isPanel ? (
                    <span>{item.label}</span>
                  ) : (
                    <span className="flex flex-col items-start gap-0.5">
                      <span className="text-xs font-semibold tracking-wide text-primary uppercase">
                        {item.label}
                      </span>
                      <span className="text-sm font-normal text-foreground">
                        {item.question}
                      </span>
                    </span>
                  )}
                </Button>
              ))}
            </div>
          </CardHeader>
        )}

        <CardContent
          className={
            isPanel ? "flex min-h-0 flex-1 flex-col gap-3" : "space-y-4"
          }
        >
          <div
            ref={transcriptRef}
            role="log"
            aria-live="polite"
            aria-relevant="additions text"
            aria-label="Assistant conversation"
            className={
              isPanel
                ? "min-h-0 flex-1 space-y-4 overflow-y-auto rounded-xl border border-border bg-background p-3"
                : "max-h-[28rem] min-h-52 space-y-5 overflow-y-auto rounded-xl border border-border bg-background p-4 sm:p-5"
            }
          >
            {messages.length === 0 && !isSending ? (
              <div
                className={
                  isPanel
                    ? "flex min-h-32 flex-col items-center justify-center gap-2 px-2 text-center"
                    : "flex min-h-44 flex-col items-center justify-center gap-3 px-2 text-center"
                }
              >
                <span className="inline-flex size-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
                  <Sparkles aria-hidden="true" className="size-6" />
                </span>
                <p className="font-medium">Start with a grocery question</p>
                <p className="max-w-md text-sm text-muted-foreground">
                  {isPanel
                    ? "Ask for affordable vegetables, a substitute for an unavailable item, or help planning a weekly shop."
                    : "For example, ask for affordable vegetables, a substitute for an unavailable item, or help planning a weekly shop."}
                </p>
              </div>
            ) : (
              messages.map((message) => {
                const isUser = message.role === "user"
                return (
                  <Message
                    key={message.id}
                    align={isUser ? "end" : "start"}
                    className="gap-3"
                  >
                    <MessageAvatar
                      aria-hidden="true"
                      className={
                        isUser
                          ? "bg-primary text-primary-foreground"
                          : "bg-accent text-accent-foreground"
                      }
                    >
                      {isUser ? (
                        <UserRound className="size-4" />
                      ) : (
                        <Sparkles className="size-4" />
                      )}
                    </MessageAvatar>
                    <MessageContent>
                      <MessageHeader className="px-0">
                        {isUser ? "You" : "GreenBasket Assistant"}
                      </MessageHeader>
                      <Bubble
                        variant={isUser ? "default" : "muted"}
                        align={isUser ? "end" : "start"}
                      >
                        <BubbleContent className="whitespace-pre-wrap">
                          {message.content}
                        </BubbleContent>
                      </Bubble>
                    </MessageContent>
                  </Message>
                )
              })
            )}

            {isSending && (
              <div
                role="status"
                className="flex items-center gap-3 text-sm text-muted-foreground"
              >
                <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                  <Sparkles aria-hidden="true" className="size-4" />
                </span>
                <span className="flex items-center gap-2">
                  <Spinner aria-label="Assistant is thinking" />
                  Checking the GreenBasket catalogue…
                </span>
              </div>
            )}
          </div>

          {error && (
            <Alert variant="destructive" className="sm:grid-cols-[auto_1fr_auto]">
              <CircleAlert aria-hidden="true" />
              <div>
                <AlertTitle>{error.title}</AlertTitle>
                <AlertDescription>
                  {error.message}
                  {isRateLimited &&
                    ` You can try again in ${rateLimitSeconds} seconds.`}
                </AlertDescription>
              </div>
              {lastFailedMessage && !isSending && !isRateLimited && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    void requestAnswer(lastFailedMessage, {
                      appendUserMessage: false,
                    })
                  }
                >
                  <RefreshCw aria-hidden="true" />
                  Try again
                </Button>
              )}
            </Alert>
          )}

          {isRateLimited && !error && (
            <Alert>
              <CircleAlert aria-hidden="true" />
              <div>
                <AlertTitle>Assistant limit reached</AlertTitle>
                <AlertDescription>
                  You can ask another question in {rateLimitSeconds} seconds.
                </AlertDescription>
              </div>
            </Alert>
          )}

          <form
            onSubmit={handleSubmit}
            className={isPanel ? "shrink-0 space-y-2" : "space-y-2"}
            noValidate
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="assistant-message">Your grocery question</Label>
              <span className="text-xs text-muted-foreground">
                {draft.length}/{ASSISTANT_MESSAGE_MAX_LENGTH}
              </span>
            </div>
            <div
              className={
                isPanel
                  ? "flex items-start gap-2"
                  : "flex flex-col gap-2 sm:flex-row"
              }
            >
              <Input
                id="assistant-message"
                name="message"
                type="text"
                autoComplete="off"
                maxLength={ASSISTANT_MESSAGE_MAX_LENGTH}
                placeholder="Ask about products, prices, units, or meal ideas…"
                value={draft}
                disabled={isSending || isRateLimited}
                onChange={(event) => {
                  setDraft(event.currentTarget.value)
                  if (inputError) setInputError(null)
                }}
                aria-invalid={Boolean(inputError)}
                aria-describedby={
                  inputError
                    ? "assistant-message-error assistant-message-help"
                    : "assistant-message-help"
                }
                className={isPanel ? "min-w-0 flex-1" : undefined}
              />
              <Button
                type="submit"
                disabled={
                  isSending || isRateLimited || draft.trim().length === 0
                }
                className={isPanel ? "min-w-20" : "sm:min-w-28"}
              >
                {isSending ? (
                  <Spinner aria-label="Sending question" />
                ) : (
                  <Send aria-hidden="true" />
                )}
                {isSending ? "Asking…" : "Ask"}
              </Button>
            </div>
            <p
              id="assistant-message-help"
              className="text-xs text-muted-foreground"
            >
              Up to {ASSISTANT_MESSAGE_MAX_LENGTH} characters. Answers are
              limited to catalogue facts and may be unavailable temporarily.
            </p>
            {inputError && (
              <p
                id="assistant-message-error"
                role="alert"
                className="text-sm text-destructive"
              >
                {inputError}
              </p>
            )}
          </form>
        </CardContent>
      </Card>
    </section>
  )
}
