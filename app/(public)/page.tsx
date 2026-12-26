import { HomeHero } from "@/components/home/home-hero"
import {
  HowItWorks,
  WhyChooseGreenBasket,
} from "@/components/home/home-information"
import { ProductCollections } from "@/components/home/product-collections"
import { RevealOnScroll } from "@/components/home/reveal-on-scroll"

export default function Page() {
  return (
    <main className="flex-1">
      <HomeHero />
      <RevealOnScroll>
        <ProductCollections />
      </RevealOnScroll>
      <RevealOnScroll>
        <HowItWorks />
      </RevealOnScroll>
      <RevealOnScroll>
        <WhyChooseGreenBasket />
      </RevealOnScroll>
    </main>
  )
}
