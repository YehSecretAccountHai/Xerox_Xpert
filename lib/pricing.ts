import { PaperSize, ColorType } from '@prisma/client'

export interface PrintConfig {
  paperSize: PaperSize
  colorType: ColorType
  copies: number
  doubleSided: boolean
  pageRange?: string // e.g., "1-10,15,20-25"
  orientation: 'portrait' | 'landscape'
  binding: boolean
  stapling: boolean
}

export interface BulkSlab {
  min: number
  max: number
  discount: number // percentage discount
}

export interface ShopPricingData {
  pricePerPage: number
  bulkSlabs: BulkSlab[]
  bindingPrice: number
  staplingPrice: number
}

export interface PricingBreakdown {
  basePrice: number
  pages: number
  bulkDiscount: number
  bulkDiscountPercent: number
  colorCharge: number
  bindingCharge: number
  staplingCharge: number
  subtotal: number
  platformFee: number
  total: number
}

/**
 * Calculate total pages from page range
 * Examples: "1-10" = 10 pages, "1-5,8,10-12" = 8 pages
 */
export function calculateTotalPages(totalPages: number, pageRange?: string): number {
  if (!pageRange || pageRange.trim() === '') {
    return totalPages
  }

  const ranges = pageRange.split(',')
  let count = 0

  for (const range of ranges) {
    if (range.includes('-')) {
      const [start, end] = range.split('-').map(n => parseInt(n.trim()))
      if (start && end && start <= end && start >= 1 && end <= totalPages) {
        count += end - start + 1
      }
    } else {
      const page = parseInt(range.trim())
      if (page >= 1 && page <= totalPages) {
        count += 1
      }
    }
  }

  return count
}

/**
 * Smart Pricing Engine
 * Calculates the optimal price for a print job
 */
export function calculatePrice(
  config: PrintConfig,
  shopPricing: ShopPricingData,
  documentPages: number
): PricingBreakdown {
  // Calculate actual pages to print
  const pagesToPrint = calculateTotalPages(documentPages, config.pageRange)
  const totalSheets = config.copies * (config.doubleSided ? Math.ceil(pagesToPrint / 2) : pagesToPrint)

  // Base price per page
  let pricePerPage = shopPricing.pricePerPage

  // Apply bulk discount
  let bulkDiscountPercent = 0
  for (const slab of shopPricing.bulkSlabs) {
    if (totalSheets >= slab.min && totalSheets <= slab.max) {
      bulkDiscountPercent = slab.discount
      break
    }
  }

  const basePrice = totalSheets * pricePerPage
  const bulkDiscount = basePrice * (bulkDiscountPercent / 100)
  const priceAfterDiscount = basePrice - bulkDiscount

  // Color printing charge (usually 3-5x more expensive)
  const colorMultiplier = config.colorType === 'COLOR' ? 3 : 1
  const colorCharge = config.colorType === 'COLOR' ? priceAfterDiscount * (colorMultiplier - 1) : 0

  // Extra services
  const bindingCharge = config.binding ? shopPricing.bindingPrice : 0
  const staplingCharge = config.stapling ? shopPricing.staplingPrice : 0

  // Calculate subtotal
  const subtotal = priceAfterDiscount + colorCharge + bindingCharge + staplingCharge

  // Platform fee (can be 0 for now, or small convenience fee)
  const platformFee = 0

  const total = subtotal + platformFee

  return {
    basePrice,
    pages: totalSheets,
    bulkDiscount,
    bulkDiscountPercent,
    colorCharge,
    bindingCharge,
    staplingCharge,
    subtotal,
    platformFee,
    total,
  }
}

/**
 * Calculate commission (platform fee from shop)
 */
export function calculateCommission(totalAmount: number, commissionPercent: number = 10): number {
  return totalAmount * (commissionPercent / 100)
}

/**
 * Shop Discovery Scoring Algorithm
 * Returns a normalized score (0-100) where lower is better
 */
export interface ShopScore {
  shopId: string
  distance: number // km
  price: number
  queueTime: number // minutes
  rating: number // 1-5
  totalScore: number
}

export function calculateShopScore(
  distance: number,
  price: number,
  queueTime: number,
  rating: number,
  weights = {
    distance: 0.3,
    price: 0.25,
    queueTime: 0.25,
    rating: 0.2,
  }
): number {
  // Normalize values (0-1 scale)
  const maxDistance = 10 // km
  const maxPrice = 500 // INR
  const maxQueueTime = 120 // minutes

  const distanceNorm = Math.min(distance / maxDistance, 1)
  const priceNorm = Math.min(price / maxPrice, 1)
  const queueNorm = Math.min(queueTime / maxQueueTime, 1)
  const ratingNorm = 1 - (rating / 5) // Invert: 5 stars = 0, 1 star = 1

  // Calculate weighted score (0-1)
  const score =
    weights.distance * distanceNorm +
    weights.price * priceNorm +
    weights.queueTime * queueNorm +
    weights.rating * ratingNorm

  return score * 100 // Convert to 0-100
}

/**
 * Predict queue waiting time based on historical data
 */
export function predictQueueTime(
  queuePosition: number,
  avgJobTime: number = 5, // minutes per job (default)
  currentJobRemainingTime: number = 0
): number {
  return currentJobRemainingTime + (queuePosition - 1) * avgJobTime
}

/**
 * Estimate completion time
 */
export function estimateCompletionTime(queueTimeMinutes: number): Date {
  const now = new Date()
  return new Date(now.getTime() + queueTimeMinutes * 60000)
}
