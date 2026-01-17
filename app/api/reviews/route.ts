import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

/**
 * POST /api/reviews
 * Submit a review for a completed order
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { userId, shopId, jobId, rating, comment } = body

    if (!userId || !shopId || !jobId || !rating) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    if (rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: 'Rating must be between 1 and 5' },
        { status: 400 }
      )
    }

    // Verify job is completed and belongs to user
    const job = await prisma.printJob.findFirst({
      where: {
        id: jobId,
        userId,
        shopId,
        status: 'COMPLETED',
      },
    })

    if (!job) {
      return NextResponse.json(
        { error: 'Job not found or not completed' },
        { status: 404 }
      )
    }

    // Check if review already exists
    const existingReview = await prisma.review.findUnique({
      where: { jobId },
    })

    if (existingReview) {
      return NextResponse.json(
        { error: 'Review already submitted for this order' },
        { status: 400 }
      )
    }

    // Create review
    const review = await prisma.review.create({
      data: {
        userId,
        shopId,
        jobId,
        rating,
        comment,
      },
    })

    // Update shop rating
    const reviews = await prisma.review.findMany({
      where: { shopId },
      select: { rating: true },
    })

    const totalRating = reviews.reduce((sum, r) => sum + r.rating, 0)
    const avgRating = totalRating / reviews.length

    await prisma.shop.update({
      where: { id: shopId },
      data: {
        ratingAvg: avgRating,
        ratingCount: reviews.length,
      },
    })

    return NextResponse.json({
      success: true,
      review,
      shopRating: {
        avg: avgRating,
        count: reviews.length,
      },
    })
  } catch (error) {
    console.error('Error creating review:', error)
    return NextResponse.json(
      { error: 'Failed to create review' },
      { status: 500 }
    )
  }
}

/**
 * GET /api/reviews?shopId=xxx
 * Get reviews for a shop
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const shopId = searchParams.get('shopId')

    if (!shopId) {
      return NextResponse.json(
        { error: 'Shop ID is required' },
        { status: 400 }
      )
    }

    const reviews = await prisma.review.findMany({
      where: { shopId },
      include: {
        user: {
          select: {
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 50,
    })

    return NextResponse.json({
      success: true,
      count: reviews.length,
      reviews,
    })
  } catch (error) {
    console.error('Error fetching reviews:', error)
    return NextResponse.json(
      { error: 'Failed to fetch reviews' },
      { status: 500 }
    )
  }
}
