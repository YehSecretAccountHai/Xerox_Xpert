import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import jwt from 'jsonwebtoken'

/**
 * GET /api/shop/orders
 * Get all orders for a shop
 */
export async function GET(request: NextRequest) {
  try {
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

    const searchParams = request.nextUrl.searchParams
    const statusParam = searchParams.get('status')

    const whereClause: any = { shopId: shop.id }
    
    if (statusParam === 'queue') {
      // Get only active queue orders
      whereClause.status = {
        in: ['PENDING', 'WAITING', 'PRINTING'],
      }
    } else if (statusParam) {
      whereClause.status = statusParam
    }

    const orders = await prisma.printJob.findMany({
      where: whereClause,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            phone: true,
          },
        },
      },
      orderBy: {
        createdAt: 'asc', // FIFO: oldest orders first
      },
    })

    return NextResponse.json({
      success: true,
      count: orders.length,
      orders,
    })
  } catch (error) {
    console.error('Error fetching shop orders:', error)
    return NextResponse.json(
      { error: 'Failed to fetch orders' },
      { status: 500 }
    )
  }
}

/**
 * PATCH /api/shop/orders/:id/status
 * Update order status
 */
export async function PATCH(request: NextRequest) {
  try {
    const url = new URL(request.url)
    const pathParts = url.pathname.split('/')
    const jobId = pathParts[pathParts.length - 2] // Get ID before 'status'

    const body = await request.json()
    const { status, shopId } = body

    if (!jobId || !status || !shopId) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Verify job belongs to shop
    const existingJob = await prisma.printJob.findFirst({
      where: {
        id: jobId,
        shopId,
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
          shopId,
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
            shopId,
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

    // TODO: Send notification to user about status change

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
