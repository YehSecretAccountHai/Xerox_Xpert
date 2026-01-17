import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { generateOTP } from '@/lib/utils'
import QRCode from 'qrcode'

/**
 * POST /api/jobs/create
 * Create a new print job
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      userId,
      shopId,
      fileUrl,
      fileName,
      fileSize,
      pageCount,
      config,
    } = body

    // Validate required fields
    if (!userId || !shopId || !fileUrl || !fileName || !pageCount || !config) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Fetch shop state to ensure it can accept orders
    const shop = await prisma.shop.findUnique({
      where: { id: shopId },
      select: {
        id: true,
        isActive: true,
        isClosing: true,
      },
    })

    if (!shop) {
      return NextResponse.json({ error: 'Shop not found' }, { status: 404 })
    }

    if (!shop.isActive) {
      return NextResponse.json({ error: 'Shop is currently closed and not accepting new orders.' }, { status: 400 })
    }

    if (shop.isClosing) {
      return NextResponse.json({ error: 'Shop is currently closing and not accepting new orders. Please try another shop.' }, { status: 400 })
    }

    // Fetch shop pricing
    const shopPricing = await prisma.shopPricing.findFirst({
      where: {
        shopId,
        paperSize: config.paperSize,
        colorType: config.colorType,
      },
    })

    if (!shopPricing) {
      return NextResponse.json(
        { error: 'Pricing not found for this configuration' },
        { status: 404 }
      )
    }

    // Get shop capabilities for extra charges
    const capabilities = await prisma.shopCapability.findUnique({
      where: { shopId },
    })

    // Calculate total amount based on config
    let totalPages = pageCount
    if (config.pageRange) {
      // Parse page range
      const ranges = config.pageRange.split(',')
      totalPages = ranges.reduce((acc: number, range: string) => {
        if (range.includes('-')) {
          const [start, end] = range.split('-').map((n: string) => parseInt(n.trim()))
          return acc + (end - start + 1)
        }
        return acc + 1
      }, 0)
      totalPages = Math.min(totalPages, pageCount)
    }

    const sheets = config.doubleSided ? Math.ceil(totalPages / 2) : totalPages
    const printCost = sheets * config.copies * shopPricing.pricePerPage
    const bindingCost = config.binding ? (capabilities?.bindingPrice || 20) : 0
    const staplingCost = config.stapling ? (capabilities?.staplingPrice || 5) : 0
    const totalAmount = printCost + bindingCost + staplingCost

    const pricingBreakdown = {
      printCost,
      bindingCost,
      staplingCost,
      total: totalAmount,
    }

    const commissionAmount = totalAmount * 0.1 // 10% commission

    // Generate pickup code and QR
    const pickupCode = generateOTP()
    const pickupQr = await QRCode.toDataURL(
      JSON.stringify({
        jobId: 'PENDING', // Will be updated after creation
        code: pickupCode,
        shopId,
      })
    )

    // Get current queue position
    const queuePosition = await prisma.printJob.count({
      where: {
        shopId,
        status: {
          in: ['WAITING', 'PRINTING'],
        },
      },
    })

    // Estimate completion time (5 mins per job average)
    const estimatedMinutes = (queuePosition + 1) * 5
    const estimatedCompletion = new Date(Date.now() + estimatedMinutes * 60000)

    // Create print job
    const job = await prisma.printJob.create({
      data: {
        userId,
        shopId,
        fileUrl,
        fileName,
        fileSize,
        pageCount,
        status: 'PENDING',
        config,
        pricingBreakdown,
        totalAmount,
        commissionAmount,
        pickupCode,
        pickupQr,
        queuePosition: queuePosition + 1,
        estimatedCompletion,
        paymentStatus: 'PENDING',
      },
      include: {
        shop: {
          select: {
            name: true,
            address: true,
            phone: true,
          },
        },
      },
    })

    // Update QR code with actual job ID
    const updatedQr = await QRCode.toDataURL(
      JSON.stringify({
        jobId: job.id,
        code: pickupCode,
        shopId,
      })
    )

    await prisma.printJob.update({
      where: { id: job.id },
      data: { pickupQr: updatedQr },
    })

    return NextResponse.json({
      success: true,
      job: {
        ...job,
        pickupQr: updatedQr,
      },
    })
  } catch (error) {
    console.error('Error creating print job:', error)
    return NextResponse.json(
      { error: 'Failed to create print job' },
      { status: 500 }
    )
  }
}

/**
 * GET /api/jobs/:id
 * Get job details
 */
export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url)
    const jobId = url.pathname.split('/').pop()

    if (!jobId) {
      return NextResponse.json(
        { error: 'Job ID is required' },
        { status: 400 }
      )
    }

    const job = await prisma.printJob.findUnique({
      where: { id: jobId },
      include: {
        shop: {
          select: {
            id: true,
            name: true,
            address: true,
            phone: true,
            latitude: true,
            longitude: true,
          },
        },
        user: {
          select: {
            id: true,
            name: true,
            phone: true,
          },
        },
      },
    })

    if (!job) {
      return NextResponse.json(
        { error: 'Job not found' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      job,
    })
  } catch (error) {
    console.error('Error fetching job:', error)
    return NextResponse.json(
      { error: 'Failed to fetch job' },
      { status: 500 }
    )
  }
}
