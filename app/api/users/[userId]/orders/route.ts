import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const { userId } = await params

    const orders = await prisma.printJob.findMany({
      where: {
        userId,
      },
      include: {
        shop: {
          select: {
            id: true,
            name: true,
            address: true,
            latitude: true,
            longitude: true,
            isActive: true,
            isOnline: true,
            isClosing: true,
          } as any,
        },
        review: {
          select: {
            rating: true,
            comment: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    }) as any[]

    // Calculate queue positions for active orders
    const shopIds = [...new Set(orders.map(o => o.shopId))]
    const queuePositions = new Map<string, number>()
    
    for (const shopId of shopIds) {
      const queueOrders = await prisma.printJob.findMany({
        where: {
          shopId,
          status: { in: ['PENDING', 'WAITING', 'PRINTING'] },
        },
        orderBy: { createdAt: 'asc' }, // FIFO - oldest first
      })
      
      queueOrders.forEach((order, index) => {
        queuePositions.set(order.id, index + 1)
      })
    }

    // Helper function to calculate actual page count from page range
    const calculatePageCount = (pageCount: number, pageRange: string | undefined): number => {
      if (!pageRange || pageRange === 'all' || pageRange === '') {
        return pageCount
      }
      
      // Parse page range like "1-5" or "1,3,5-10"
      let totalPages = 0
      const ranges = pageRange.split(',')
      
      for (const range of ranges) {
        if (range.includes('-')) {
          const [start, end] = range.split('-').map(n => parseInt(n.trim()))
          if (!isNaN(start) && !isNaN(end)) {
            // Cap end at actual page count
            const cappedEnd = Math.min(end, pageCount)
            const cappedStart = Math.min(start, pageCount)
            if (cappedStart <= pageCount) {
              totalPages += Math.max(0, cappedEnd - cappedStart + 1)
            }
          }
        } else {
          const page = parseInt(range.trim())
          if (!isNaN(page) && page <= pageCount) {
            totalPages += 1
          }
        }
      }
      
      // Always cap at actual page count
      return Math.min(totalPages || pageCount, pageCount)
    }

    // Transform the data to match the frontend interface
    const transformedOrders = orders.map(order => {
      const config = order.config as any
      const queuePosition = queuePositions.get(order.id)
      const actualPageCount = calculatePageCount(order.pageCount, config?.pageRange)
      const avgPrintTimePerPage = 0.5 // 30 seconds per page
      const estimatedMinutes = queuePosition 
        ? Math.ceil(queuePosition * actualPageCount * (config?.copies || 1) * avgPrintTimePerPage)
        : null
      
      // Check if page range is invalid (exceeds actual pages)
      const isInvalidRange = config?.pageRange && config.pageRange !== 'all' && config.pageRange !== '' && (() => {
        const ranges = config.pageRange.split(',')
        for (const range of ranges) {
          if (range.includes('-')) {
            const [start, end] = range.split('-').map((n: string) => parseInt(n.trim()))
            if (end > order.pageCount) return true
          } else {
            const page = parseInt(range.trim())
            if (page > order.pageCount) return true
          }
        }
        return false
      })()
      
      return {
        id: order.id,
        orderId: `#ORD${order.id.substring(0, 8)}`,
        fileName: order.fileName,
        shopId: order.shop.id,
        shopName: order.shop.name,
        address: order.shop.address,
        shopLatitude: order.shop.latitude,
        shopLongitude: order.shop.longitude,
        pages: actualPageCount,
        actualPdfPages: order.pageCount,
        copies: config?.copies || 1,
        paperSize: config?.paperSize || 'A4',
        colorType: config?.colorType === 'BW' ? 'Black & White' : 'Color',
        printType: config?.colorType || 'BW',
        sides: config?.doubleSided ? 'Double-sided' : 'Single-sided',
        orientation: config?.orientation || 'portrait',
        binding: config?.binding ? 'Yes' : 'No',
        stapling: config?.stapling ? 'Yes' : 'No',
        pageRange: config?.pageRange || 'All',
        isInvalidRange,
        status: order.status,
        totalAmount: order.totalAmount,
        paymentStatus: order.paymentStatus,
        otp: order.pickupCode,
        reference: order.id.substring(0, 15),
        queuePosition,
        estimatedMinutes,
        createdAt: order.createdAt,
        startedAt: order.startedAt,
        completedAt: order.completedAt,
        pickedUpAt: order.pickedUpAt,
        hasReview: !!order.review,
        reviewRating: order.review?.rating,
        reviewComment: order.review?.comment,
        refundRequested: order.refundRequested,
        refundStatus: order.refundStatus,
        refundRequestedAt: order.refundRequestedAt,
        refundReason: order.refundReason,
        // Closing mode should not trigger closed warnings for existing orders
        isShopClosed: (!order.shop.isActive || !order.shop.isOnline) && !order.shop.isClosing,
      }
    })

    return NextResponse.json({
      success: true,
      orders: transformedOrders,
    })
  } catch (error) {
    console.error('Error fetching user orders:', error)
    return NextResponse.json(
      { error: 'Failed to fetch orders' },
      { status: 500 }
    )
  }
}
