import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

/**
 * POST /api/shop/verify-pickup
 * Verify pickup using QR code or OTP
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { shopId, pickupCode, qrData } = body

    if (!shopId || (!pickupCode && !qrData)) {
      return NextResponse.json(
        { error: 'Shop ID and pickup code or QR data required' },
        { status: 400 }
      )
    }

    let job

    // Verify using QR code
    if (qrData) {
      try {
        const parsed = JSON.parse(qrData)
        if (parsed.shopId !== shopId) {
          return NextResponse.json(
            { error: 'Invalid QR code for this shop' },
            { status: 400 }
          )
        }

        job = await prisma.printJob.findFirst({
          where: {
            id: parsed.jobId,
            shopId,
            pickupCode: parsed.code,
            status: 'READY',
          },
          include: {
            user: {
              select: {
                name: true,
                phone: true,
              },
            },
          },
        })
      } catch (error) {
        return NextResponse.json(
          { error: 'Invalid QR code format' },
          { status: 400 }
        )
      }
    }
    // Verify using OTP
    else if (pickupCode) {
      job = await prisma.printJob.findFirst({
        where: {
          shopId,
          pickupCode,
          status: 'READY',
        },
        include: {
          user: {
            select: {
              name: true,
              phone: true,
            },
          },
        },
      })
    }

    if (!job) {
      return NextResponse.json(
        { error: 'Invalid pickup code or order not ready' },
        { status: 404 }
      )
    }

    // Mark as completed
    const updatedJob = await prisma.printJob.update({
      where: { id: job.id },
      data: {
        status: 'COMPLETED',
        pickedUpAt: new Date(),
      },
    })

    // Create earnings transaction
    await prisma.transaction.create({
      data: {
        shopId,
        jobId: job.id,
        type: 'ORDER',
        amount: job.totalAmount - job.commissionAmount,
        status: 'PAID',
        metadata: {
          totalAmount: job.totalAmount,
          commission: job.commissionAmount,
        },
      },
    })

    // Create commission transaction
    await prisma.transaction.create({
      data: {
        jobId: job.id,
        type: 'COMMISSION',
        amount: job.commissionAmount,
        status: 'PAID',
      },
    })

    return NextResponse.json({
      success: true,
      message: 'Order verified and completed',
      job: updatedJob,
    })
  } catch (error) {
    console.error('Error verifying pickup:', error)
    return NextResponse.json(
      { error: 'Failed to verify pickup' },
      { status: 500 }
    )
  }
}
