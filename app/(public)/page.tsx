export default function Page() {
  return (
    <section className="gb-section flex min-h-svh items-center">
      <section className="gb-container" aria-labelledby="foundation-title">
        <div className="max-w-2xl rounded-[var(--radius-xl)] border border-border bg-card p-6 shadow-sm sm:p-10">
          <p className="gb-eyebrow">Frontend foundation</p>
          <h1
            id="foundation-title"
            className="mt-3 text-3xl leading-tight font-semibold tracking-tight sm:text-5xl"
          >
            GreenBasket
          </h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-muted-foreground">
            A fresh, accessible marketplace system built for local groceries,
            clear decisions, and reliable delivery.
          </p>
          <p className="mt-7 text-sm text-muted-foreground">
            Press{" "}
            <kbd className="rounded border border-border px-1.5 py-0.5 font-mono text-xs">
              D
            </kbd>{" "}
            to toggle theme
          </p>
        </div>
      </section>
    </section>
  )
}
