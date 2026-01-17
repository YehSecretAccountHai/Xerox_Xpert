import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import jwt from 'jsonwebtoken'

/**
 * POST /api/shop/status
 * Update shop online status (heartbeat)
 */
export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.substring(7)
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || 'your-secret-key'
    ) as { userId: string; role: string }

    if (decoded.role !== 'SHOP_OWNER') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await request.json()
    const { shopId, isOnline, isActive } = body

    // Verify shop ownership
    const shop = await prisma.shop.findFirst({
      where: {
        id: shopId,
        ownerId: decoded.userId,
      },
    })

    if (!shop) {
      return NextResponse.json({ error: 'Shop not found' }, { status: 404 })
    }

    // Build update data - only update fields that are provided
    const updateData: any = {
      lastSeen: new Date(),
    }
    
    if (typeof isOnline !== 'undefined') {
      updateData.isOnline = isOnline
    }

    let closingMode = false
    if (typeof isActive !== 'undefined') {
      if (isActive === false) {
        // Attempting full close: only allow if no active/queued jobs; otherwise switch to closing mode
        const printingOrders = await prisma.printJob.findFirst({
          where: {
            shopId: shopId,
            status: 'PRINTING',
          },
        })

        const queueOrders = await prisma.printJob.findFirst({
          where: {
            shopId: shopId,
            status: { in: ['PENDING', 'WAITING'] },
          },
        })

        if (printingOrders || queueOrders) {
          // Enter closing mode: block new orders but keep shop active for existing ones
          updateData.isActive = true
          updateData.isClosing = true
          closingMode = true
        } else {
          // Safe to fully close
          updateData.isActive = false
          updateData.isClosing = false
        }
      } else {
        // Reopening: clear closing flag
        updateData.isActive = true
        updateData.isClosing = false
      }
    }

    // Update shop status
    const updatedShop = await prisma.shop.update({
      where: { id: shopId },
      data: updateData,
    }) as any

    return NextResponse.json({
      success: true,
      shop: {
        id: updatedShop.id,
        isOnline: updatedShop.isOnline,
        isActive: updatedShop.isActive,
        isClosing: updatedShop.isClosing,
        lastSeen: updatedShop.lastSeen,
      },
      mode: closingMode ? 'closing' : updatedShop.isActive ? 'open' : 'closed',
      message: closingMode
        ? 'Shop set to closing mode. Finish current orders to fully close.'
        : 'Status updated successfully.',
    })
  } catch (error) {
    console.error('Error updating shop status:', error)
    return NextResponse.json(
      { error: 'Failed to update status' },
      { status: 500 }
    )
  }
}

/**
 * GET /api/shop/status?shopId=xxx
 * Get shop online status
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

    const shop = await prisma.shop.findUnique({
      where: { id: shopId },
      select: {
        id: true,
        isOnline: true,
        isActive: true,
        lastSeen: true,
      } as any,
    }) as any

    if (!shop) {
      return NextResponse.json({ error: 'Shop not found' }, { status: 404 })
    }

    // Consider offline if last seen more than 5 minutes ago
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000)
    const isActuallyOnline =
      shop.isOnline &&
      shop.isActive &&
      shop.lastSeen &&
      shop.lastSeen > fiveMinutesAgo

    return NextResponse.json({
      success: true,
      shop: {
        id: shop.id,
        isOnline: isActuallyOnline,
        isActive: shop.isActive,
        lastSeen: shop.lastSeen,
      },
    })
  } catch (error) {
    console.error('Error fetching shop status:', error)
    return NextResponse.json(
      { error: 'Failed to fetch status' },
      { status: 500 }
    )
  }
}
