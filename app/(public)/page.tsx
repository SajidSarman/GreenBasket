import { HomeHero } from "@/components/home/home-hero"
import {
  HowItWorks,
  WhyChooseGreenBasket,
} from "@/components/home/home-information"
import { ProductCollections } from "@/components/home/product-collections"

export default function Page() {
  return (
    <main className="flex-1">
      <HomeHero />
      <WhyChooseGreenBasket />
      <ProductCollections />
      <HowItWorks />
    </main>
  )
}
