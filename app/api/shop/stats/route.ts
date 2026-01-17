import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import jwt from 'jsonwebtoken'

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

    // Get shop with stats
    const shop = await prisma.shop.findFirst({
      where: {
        ownerId: decoded.userId,
      },
      include: {
        _count: {
          select: {
            jobs: true,
          },
        },
        jobs: {
          where: {
            createdAt: {
              gte: new Date(new Date().setHours(0, 0, 0, 0)),
            },
          },
          select: {
            status: true,
            totalAmount: true,
          },
        },
      },
    })

    if (!shop) {
      return NextResponse.json(
        { error: 'Shop not found' },
        { status: 404 }
      )
    }

    // Calculate stats
    const todayOrders = shop.jobs.length
    const inQueue = shop.jobs.filter(j => j.status === 'WAITING' || j.status === 'PRINTING').length
    const todayEarnings = shop.jobs
      .filter(j => j.status === 'COMPLETED')
      .reduce((sum, j) => sum + j.totalAmount, 0)

    // Get this week's earnings
    const weekStart = new Date()
    weekStart.setDate(weekStart.getDate() - weekStart.getDay())
    weekStart.setHours(0, 0, 0, 0)

    const weekJobs = await prisma.printJob.aggregate({
      where: {
        shopId: shop.id,
        status: 'COMPLETED',
        createdAt: {
          gte: weekStart,
        },
      },
      _sum: {
        totalAmount: true,
      },
    })

    // Get this month's earnings
    const monthStart = new Date()
    monthStart.setDate(1)
    monthStart.setHours(0, 0, 0, 0)

    const monthJobs = await prisma.printJob.aggregate({
      where: {
        shopId: shop.id,
        status: 'COMPLETED',
        createdAt: {
          gte: monthStart,
        },
      },
      _sum: {
        totalAmount: true,
      },
    })

    // Get pending payout (completed but not paid out)
    const pendingJobs = await prisma.printJob.aggregate({
      where: {
        shopId: shop.id,
        status: 'COMPLETED',
        paymentStatus: 'PAID',
        // You can add additional conditions for payout status
      },
      _sum: {
        totalAmount: true,
      },
    })

    const platformCommission = 0.1 // 10%
    const pendingPayout = (pendingJobs._sum.totalAmount || 0) * (1 - platformCommission)

    return NextResponse.json({
      success: true,
      shop: {
        id: shop.id,
        name: shop.name,
        isActive: shop.isActive,
        isClosing: shop.isClosing,
      },
      stats: {
        todayOrders,
        inQueue,
        todayEarnings: Math.round(todayEarnings * (1 - platformCommission)),
        thisWeek: Math.round((weekJobs._sum.totalAmount || 0) * (1 - platformCommission)),
        thisMonth: Math.round((monthJobs._sum.totalAmount || 0) * (1 - platformCommission)),
        pendingPayout: Math.round(pendingPayout),
      },
    })
  } catch (error) {
    console.error('Dashboard stats error:', error)
    return NextResponse.json(
      { error: 'An error occurred while fetching dashboard stats' },
      { status: 500 }
    )
  }
}
