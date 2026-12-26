import { HomeHero } from "@/components/home/home-hero"
import { AllProducts } from "@/components/home/all-products"
import {
  HowItWorks,
  WhyChooseGreenBasket,
} from "@/components/home/home-information"
import { ProductCollection } from "@/components/home/product-collections"
import { RevealOnScroll } from "@/components/home/reveal-on-scroll"

export default function Page() {
  return (
    <main className="flex-1">
      <HomeHero />
      <ProductCollection kind="featured" />
      <RevealOnScroll>
        <ProductCollection kind="offers" />
      </RevealOnScroll>
      <RevealOnScroll>
        <AllProducts />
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
