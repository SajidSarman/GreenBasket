"use client"

import Image from "next/image"
import Link from "next/link"
import { useState } from "react"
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

export function HomeHero() {
  const [activeSlide, setActiveSlide] = useState(0)
  const slide = heroSlides[activeSlide]
  const shouldReduceMotion = useReducedMotion() !== false
  const slideTransition = {
    duration: shouldReduceMotion ? 0 : 0.35,
    ease: "easeOut" as const,
  }

  function showPreviousSlide() {
    setActiveSlide(
      (current) => (current - 1 + heroSlides.length) % heroSlides.length
    )
  }

  function showNextSlide() {
    setActiveSlide((current) => (current + 1) % heroSlides.length)
  }

  return (
    <section
      aria-label="GreenBasket highlights"
      aria-roledescription="carousel"
      className="gb-container py-5 sm:py-8"
    >
      <div className="relative isolate overflow-hidden rounded-[2rem] border border-border bg-card shadow-sm">
        <div className="grid min-h-[30rem] items-center gap-8 px-6 py-10 sm:px-10 lg:min-h-[34rem] lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 lg:px-16">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={slide.heading}
              initial={shouldReduceMotion ? false : { opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={
                shouldReduceMotion ? { opacity: 1 } : { opacity: 0, x: -16 }
              }
              transition={slideTransition}
              className="relative z-10 max-w-2xl"
              aria-live="polite"
            >
              <p className="gb-eyebrow">{slide.eyebrow}</p>
              <h1 className="mt-4 max-w-xl text-4xl leading-[1.08] font-semibold tracking-tight sm:text-5xl lg:text-6xl">
                {slide.heading}
              </h1>
              <p className="mt-5 max-w-lg text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
                {slide.description}
              </p>
              <Button
                render={<Link href="/shop" />}
                nativeButton={false}
                size="lg"
                className="mt-8"
              >
                Shop Now
                <ArrowRight aria-hidden="true" />
              </Button>
            </motion.div>
          </AnimatePresence>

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
              className="relative mx-auto aspect-square w-full max-w-[27rem] overflow-hidden rounded-[2rem] bg-market-mint"
            >
              <Image
                src={slide.image}
                alt={slide.imageAlt}
                fill
                sizes="(max-width: 1024px) 90vw, 42vw"
                loading="eager"
                className="object-cover"
              />
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="flex items-center justify-between border-t border-border/70 px-5 py-4 sm:px-8">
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
                  onClick={() => setActiveSlide(index)}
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
      </div>
    </section>
  )
}
