import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { calculateDistance, formatDistance } from '@/lib/utils'
import { calculateShopScore, predictQueueTime } from '@/lib/pricing'

/**
 * GET /api/shops/nearby
 * Find nearby print shops based on user location
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const lat = parseFloat(searchParams.get('lat') || '0')
    const lng = parseFloat(searchParams.get('lng') || '0')
    const radius = parseFloat(searchParams.get('radius') || '5') // km
    const sortBy = searchParams.get('sortBy') || 'distance'

    // Helper function to check if shop is truly online
    const isShopOnline = (shop: any) => {
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000)
      return (
        shop.isActive &&
        !shop.isClosing &&
        shop.isOnline &&
        shop.lastSeen &&
        new Date(shop.lastSeen) > fiveMinutesAgo
      )
    }

    // Fetch all active and verified shops
    const shops = await prisma.shop.findMany({
      where: {
        verificationStatus: 'VERIFIED',
      },
      include: {
        pricing: true,
        capabilities: true,
        jobs: {
          where: {
            status: {
              in: ['WAITING', 'PRINTING'],
            },
          },
          select: {
            id: true,
            status: true,
            createdAt: true,
          },
        },
      },
    })

    // If no location provided, return all shops without distance filtering
    if (!lat || !lng) {
      const shopsWithoutDistance = shops.map((shop) => {
        const queueSize = shop.jobs.length
        const avgJobTime = 5
        const queueTime = predictQueueTime(queueSize + 1, avgJobTime)

        const basePrice = shop.pricing.find(
          (p) => p.paperSize === 'A4' && p.colorType === 'BW'
        )?.pricePerPage || 2.0

        const isOpen = isShopOnline(shop)

          return {
            id: shop.id,
            name: shop.name,
            address: shop.address,
            latitude: shop.latitude,
            longitude: shop.longitude,
            distance: 0,
            distanceFormatted: 'N/A',
            ratingAvg: shop.ratingAvg,
            ratingCount: shop.ratingCount,
            queueSize,
            estimatedTime: Math.round(queueTime),
            pricePerPage: basePrice,
            isOpen,
            isActive: shop.isActive,
            isClosing: shop.isClosing,
            capabilities: shop.capabilities[0] || null,
            score: 0,
          }
      })

      // Sort: open shops first, then closed shops
      shopsWithoutDistance.sort((a, b) => {
        if (a.isOpen === b.isOpen) return 0
        return a.isOpen ? -1 : 1
      })

      return NextResponse.json({
        success: true,
        count: shopsWithoutDistance.length,
        shops: shopsWithoutDistance,
      })
    }

    // Calculate distance and filter by radius
    const shopsWithDistance = shops
      .map((shop) => {
        const distance = calculateDistance(lat, lng, shop.latitude, shop.longitude)
        
        // Calculate queue metrics
        const queueSize = shop.jobs.length
        const avgJobTime = 5 // minutes - should be calculated from historical data
        const queueTime = predictQueueTime(queueSize + 1, avgJobTime)

        // Get base price (A4, B&W)
        const basePrice = shop.pricing.find(
          (p) => p.paperSize === 'A4' && p.colorType === 'BW'
        )?.pricePerPage || 2.0

        // Calculate shop score for ranking
        const score = calculateShopScore(distance, basePrice, queueTime, shop.ratingAvg)

        const isOpen = isShopOnline(shop)

        return {
          id: shop.id,
          name: shop.name,
          address: shop.address,
          latitude: shop.latitude,
          longitude: shop.longitude,
          distance,
          distanceFormatted: formatDistance(distance),
          ratingAvg: shop.ratingAvg,
          ratingCount: shop.ratingCount,
          queueSize,
          estimatedTime: Math.round(queueTime),
          pricePerPage: basePrice,
          isOpen,
          isActive: shop.isActive,
          isClosing: shop.isClosing,
          capabilities: shop.capabilities[0] || null,
          score,
        }
      })
      .filter((shop) => shop.distance <= radius)

    // Sort shops - open shops always on top
    let sortedShops = [...shopsWithDistance]
    
    // First, separate open and closed shops
    const openShops = sortedShops.filter(shop => shop.isOpen)
    const closedShops = sortedShops.filter(shop => !shop.isOpen)
    
    // Sort each group based on sortBy parameter
    const sortFunction = (a: any, b: any) => {
      switch (sortBy) {
        case 'distance':
          return a.distance - b.distance
        case 'price':
          return a.pricePerPage - b.pricePerPage
        case 'rating':
          return b.ratingAvg - a.ratingAvg
        case 'queue':
          return a.estimatedTime - b.estimatedTime
        case 'smart':
          return a.score - b.score
        default:
          return a.distance - b.distance
      }
    }
    
    openShops.sort(sortFunction)
    closedShops.sort(sortFunction)
    
    // Combine: open shops first, then closed shops
    sortedShops = [...openShops, ...closedShops]

    return NextResponse.json({
      success: true,
      count: sortedShops.length,
      shops: sortedShops,
    })
  } catch (error) {
    console.error('Error fetching nearby shops:', error)
    return NextResponse.json(
      { error: 'Failed to fetch shops' },
      { status: 500 }
    )
  }
}
