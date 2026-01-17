import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import jwt from 'jsonwebtoken'

/**
 * PATCH /api/shop/orders/[id]/status
 * Update order status
 */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const params = await context.params
    const jobId = params.id
    
    // Get token from header
    const token = request.headers.get('authorization')?.replace('Bearer ', '')

    if (!token) {
      return NextResponse.json(
        { error: 'No token provided' },
        { status: 401 }
      )
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key') as any

    // Get shop for this owner
    const shop = await prisma.shop.findFirst({
      where: {
        ownerId: decoded.userId,
      },
    })

    if (!shop) {
      return NextResponse.json(
        { error: 'Shop not found' },
        { status: 404 }
      )
    }

    const body = await request.json()
    const { status } = body

    if (!status) {
      return NextResponse.json(
        { error: 'Status is required' },
        { status: 400 }
      )
    }

    // Verify job belongs to shop
    const existingJob = await prisma.printJob.findFirst({
      where: {
        id: jobId,
        shopId: shop.id,
      },
    })

    if (!existingJob) {
      return NextResponse.json(
        { error: 'Job not found or unauthorized' },
        { status: 404 }
      )
    }

    // Update timestamps based on status
    const updateData: any = { status }

    if (status === 'PRINTING' && !existingJob.startedAt) {
      updateData.startedAt = new Date()
    }

    if (status === 'READY' && !existingJob.completedAt) {
      updateData.completedAt = new Date()
    }

    if (status === 'COMPLETED' && !existingJob.pickedUpAt) {
      updateData.pickedUpAt = new Date()
      
      // Create transaction for shop earnings
      await prisma.transaction.create({
        data: {
          shopId: shop.id,
          jobId,
          type: 'ORDER',
          amount: existingJob.totalAmount - existingJob.commissionAmount,
          status: 'PAID',
          metadata: {
            totalAmount: existingJob.totalAmount,
            commission: existingJob.commissionAmount,
          },
        },
      })

      // Create commission transaction
      await prisma.transaction.create({
        data: {
          jobId,
          type: 'COMMISSION',
          amount: existingJob.commissionAmount,
          status: 'PAID',
          metadata: {
            jobId,
            shopId: shop.id,
          },
        },
      })
    }

    const updatedJob = await prisma.printJob.update({
      where: { id: jobId },
      data: updateData,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            phone: true,
          },
        },
      },
    })

    return NextResponse.json({
      success: true,
      job: updatedJob,
    })
  } catch (error) {
    console.error('Error updating job status:', error)
    return NextResponse.json(
      { error: 'Failed to update job status' },
      { status: 500 }
    )
  }
}
