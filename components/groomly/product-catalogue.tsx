'use client'

import { ImageOff } from 'lucide-react'

type ProductFocus = 'hair' | 'beard'

type PublicProduct = {
  id: string
  focus: ProductFocus
  name: string
  brand: string
  category: string
  description: string
  use: string
  recommendation: string
  priceZar: number
  retailer: string
  productUrl: string
  priceVerifiedAt: string
  availability: string
}

const publicProducts: PublicProduct[] = [
  {
    id: 'fino-beard-oil-50ml',
    focus: 'beard',
    name: 'Beard Grooming Oil 50ml',
    brand: 'FINO Man',
    category: 'Beard conditioning',
    description: 'A lightweight, non-greasy oil to soften beard hair and moisturise the skin underneath.',
    use: 'Pump a small amount into your hands and massage gently through your beard and onto the skin. Follow the product label.',
    recommendation: 'A cosmetic conditioning option for a beard-care routine. It does not create follicles or guarantee growth.',
    priceZar: 165,
    retailer: 'Clicks',
    productUrl: 'https://www.clicks.co.za/fino_beard-oil-50ml/p/287285',
    priceVerifiedAt: '2026-11-28',
    availability: 'Listed in stock when checked; availability can vary by location.',
  },
]

const categories: Record<ProductFocus, string[]> = {
  hair: ['Shampoo suited to your scalp', 'Conditioner for your hair lengths'],
  beard: ['Gentle beard wash', 'Beard conditioner or oil', 'Beard comb or brush'],
}

function isPriceStale(verifiedAt: string) {
  const verifiedTime = Date.parse(`${verifiedAt}T00:00:00Z`)
  return !Number.isFinite(verifiedTime) || Date.now() - verifiedTime > 30 * 24 * 60 * 60 * 1000
}

function displayDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-ZA', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

export function ProductCatalogue({ focus }: { focus: ProductFocus }) {
  const products = publicProducts.filter((product) => product.focus === focus)

  return <>
    <div>
      <p className="eyebrow">Clicks · Dis-Chem · South Africa</p>
      <h2 className="editorial-title mt-1 text-3xl">Thoughtful product picks.</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Public recommendations with direct retailer listings. Product prices and availability can change; each listing shows when it was last checked.</p>
    </div>

    {products.length ? products.map((product) => {
      const stalePrice = isPriceStale(product.priceVerifiedAt)
      return <article key={product.id} className="surface overflow-hidden">
        <div className="grid gap-4 p-4 sm:grid-cols-[minmax(12rem,.7fr)_1.3fr] sm:p-5">
          <div role="img" aria-label={`Product photo unavailable for ${product.brand} ${product.name}`} className="flex min-h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/50 p-5 text-center">
            <span aria-hidden="true" className="grid size-11 place-items-center rounded-full bg-background text-muted-foreground"><ImageOff size={19} /></span>
            <p className="mt-3 text-xs font-semibold">Product photo unavailable</p>
            <p className="mt-1 max-w-48 text-[10px] leading-4 text-muted-foreground">We could not independently verify an official product image. View the retailer listing for its current photo.</p>
          </div>
          <div className="flex flex-col">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-secondary px-3 py-1 text-[10px] font-semibold text-primary">{product.category}</span>
              <span className="text-[10px] text-muted-foreground">{product.retailer}</span>
            </div>
            <h3 className="editorial-title mt-3 text-2xl">{product.name}</h3>
            <p className="mt-1 text-xs font-semibold text-muted-foreground">{product.brand}</p>
            <p className="mt-3 text-xs leading-5 text-muted-foreground">{product.description}</p>
            <div className="mt-4 grid gap-3 rounded-xl bg-muted/50 p-3 sm:grid-cols-2">
              <div><p className="text-[10px] font-semibold uppercase tracking-wide">What it does</p><p className="mt-1 text-[11px] leading-5 text-muted-foreground">{product.recommendation}</p></div>
              <div><p className="text-[10px] font-semibold uppercase tracking-wide">How to use</p><p className="mt-1 text-[11px] leading-5 text-muted-foreground">{product.use}</p></div>
            </div>
            <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-border pt-4">
              <div>
                <p className="text-lg font-semibold tabular-nums">R{product.priceZar.toFixed(2)}</p>
                <p className="mt-1 text-[10px] text-muted-foreground">{stalePrice ? 'Price may be outdated' : `Price checked ${displayDate(product.priceVerifiedAt)}`}</p>
                <p className="mt-1 text-[10px] text-muted-foreground">{product.availability}</p>
              </div>
              <a href={product.productUrl} target="_blank" rel="noopener noreferrer" className="button-primary min-h-10 px-4 text-xs">Shop at {product.retailer}<span className="sr-only"> (opens in a new tab)</span></a>
            </div>
          </div>
        </div>
      </article>
    }) : <div className="surface flex flex-col items-center px-5 py-9 text-center">
      <h3 className="text-sm font-semibold">No verified {focus} product listings yet</h3>
      <p className="mt-2 max-w-md text-xs leading-5 text-muted-foreground">We only publish products with a verified retailer page, current price, and reliable product details. No matching listing is verified for this guide yet.</p>
    </div>}

    <div className="grid gap-3 sm:grid-cols-2">{categories[focus].map((category) => <div key={category} className="surface flex items-start gap-3 p-4"><span aria-hidden="true" className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-primary">+</span><div><p className="text-xs font-semibold">{category}</p><p className="mt-1 text-[11px] leading-5 text-muted-foreground">A category to consider, not a specific product endorsement. Check ingredients and product directions for your needs.</p></div></div>)}</div>
    <p className="text-[10px] leading-4 text-muted-foreground">Stop using any product that causes irritation. Persistent, sudden or patchy hair loss should be assessed by a professional.</p>
  </>
}
