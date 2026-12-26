"use client"

import Image from "next/image"
import Link from "next/link"
import { useCallback, useEffect, useRef, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { ArrowLeft, ArrowRight } from "lucide-react"

import { Button } from "@/components/ui/button"

const heroSlides = [
  {
    eyebrow: "A fresher kind of grocery run",
    heading: "Good food for the days you live.",
    description:
      "Explore everyday groceries and fresh finds from the GreenBasket marketplace.",
    image:
      "https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=1200&h=1200&q=85",
    imageAlt: "A colorful assortment of fresh tropical fruits",
  },
  {
    eyebrow: "Your neighborhood marketplace",
    heading: "Find your next local favorite.",
    description:
      "Browse products from participating stores and choose what belongs in your basket.",
    image:
      "https://images.unsplash.com/photo-1591586116988-62fe65164f8d?auto=format&fit=crop&w=1200&h=1200&q=85",
    imageAlt: "Fresh vegetables displayed at a neighborhood market",
  },
  {
    eyebrow: "A simpler way to restock",
    heading: "Your grocery list, ready to go.",
    description:
      "Build your basket at your own pace, then place an order when you are ready.",
    image:
      "https://images.unsplash.com/photo-1628102491629-778571d893a3?auto=format&fit=crop&w=1200&h=1200&q=85",
    imageAlt: "A shopper choosing fresh vegetables beside a grocery cart",
  },
] as const

const AUTO_SLIDE_MS = 5000

export function HomeHero() {
  const [activeSlide, setActiveSlide] = useState(0)
  const slide = heroSlides[activeSlide]
  const shouldReduceMotion = useReducedMotion() !== false
  const slideTransition = {
    duration: shouldReduceMotion ? 0 : 0.35,
    ease: "easeOut" as const,
  }

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const isPausedRef = useRef(false)

  const startTimer = useCallback(() => {
    if (shouldReduceMotion || timerRef.current) return
    timerRef.current = setInterval(() => {
      if (!isPausedRef.current) {
        setActiveSlide((current) => (current + 1) % heroSlides.length)
      }
    }, AUTO_SLIDE_MS)
  }, [shouldReduceMotion])

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const restartTimer = useCallback(() => {
    stopTimer()
    startTimer()
  }, [startTimer, stopTimer])

  const handlePause = useCallback(() => {
    isPausedRef.current = true
  }, [])
  const handleResume = useCallback(() => {
    isPausedRef.current = false
  }, [])

  function showPreviousSlide() {
    restartTimer()
    setActiveSlide(
      (current) => (current - 1 + heroSlides.length) % heroSlides.length
    )
  }

  function showNextSlide() {
    restartTimer()
    setActiveSlide((current) => (current + 1) % heroSlides.length)
  }

  useEffect(() => {
    startTimer()
    return () => {
      stopTimer()
    }
  }, [startTimer, stopTimer])

  useEffect(() => {
    const onVisibilityChange = () => {
      isPausedRef.current = document.hidden
    }
    document.addEventListener("visibilitychange", onVisibilityChange)
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange)
    }
  }, [])

  return (
    <section
      aria-label="GreenBasket highlights"
      aria-roledescription="carousel"
      className="relative isolate min-h-[70vh] w-full"
      onMouseEnter={handlePause}
      onMouseLeave={handleResume}
      onFocus={handlePause}
      onBlur={handleResume}
    >
      <div className="absolute inset-0 z-0">
        <Image
          src={slide.image}
          alt={slide.imageAlt}
          fill
          sizes="100vw"
          loading="eager"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/65 via-black/30 to-transparent" />
        <div
          className="absolute inset-0 bg-gradient-to-b from-transparent via-black/20 to-black/40"
        />
      </div>

      <div className="relative z-10 flex min-w-0 items-center gap-8 px-6 pt-10 pb-28 sm:px-10 sm:pb-32 lg:px-16 pointer-events-none">
        <div className="relative z-10 w-full min-w-0 max-w-2xl pointer-events-auto">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={slide.heading}
              initial={shouldReduceMotion ? false : { opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={
                shouldReduceMotion ? { opacity: 1 } : { opacity: 0, x: -16 }
              }
              transition={slideTransition}
              className="relative z-10"
              aria-live="polite"
            >
              <p className="gb-eyebrow text-white">{slide.eyebrow}</p>
              <h1 className="mt-4 max-w-xl text-4xl leading-[1.08] font-semibold tracking-tight sm:text-5xl lg:text-6xl text-white">
                {slide.heading}
              </h1>
              <p className="mt-5 max-w-lg text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8 text-white">
                {slide.description}
              </p>
            </motion.div>
          </AnimatePresence>
              <Button
                render={<Link href="/shop" />}
                nativeButton={false}
                size="lg"
                className="mt-8"
              >
                Shop Now
                <ArrowRight aria-hidden="true" />
              </Button>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={slide.image}
            initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={
              shouldReduceMotion
                ? { opacity: 1 }
                : { opacity: 0, scale: 0.98 }
            }
            transition={slideTransition}
            className="relative z-0 hidden w-full max-w-[27rem] 2xl:block"
          />
        </AnimatePresence>
      </div>

      <div className="absolute bottom-0 left-0 right-0 z-20 flex items-center justify-between border-t border-border/70 px-5 py-4 sm:px-8 pointer-events-auto">
        <p className="text-sm font-medium text-muted-foreground">
          {String(activeSlide + 1).padStart(2, "0")}
          <span className="mx-2 text-border" aria-hidden="true">
            /
          </span>
          {String(heroSlides.length).padStart(2, "0")}
          <span className="sr-only"> highlights</span>
        </p>
        <div className="flex items-center gap-2">
          <div className="mr-2 flex gap-1.5" aria-label="Choose a highlight">
            {heroSlides.map((item, index) => (
              <button
                key={item.heading}
                type="button"
                aria-label={`Show highlight ${index + 1}: ${item.heading}`}
                aria-pressed={activeSlide === index}
                onClick={() => {
                  restartTimer()
                  setActiveSlide(index)
                }}
                className={`h-2.5 rounded-full transition-[width,background-color] duration-200 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none motion-reduce:transition-none ${activeSlide === index ? "w-7 bg-primary" : "w-2.5 bg-border hover:bg-primary/50"}`}
              />
            ))}
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Previous highlight"
            onClick={showPreviousSlide}
          >
            <ArrowLeft aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Next highlight"
            onClick={showNextSlide}
          >
            <ArrowRight aria-hidden="true" />
          </Button>
        </div>
      </div>
    </section>
  )
}
