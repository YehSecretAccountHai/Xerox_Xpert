import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'

export async function POST(request: NextRequest) {
  try {
    const {
      ownerName,
      ownerEmail,
      ownerPhone,
      password,
      shopName,
      shopAddress,
      shopPhone,
      shopEmail,
      shopDescription,
      latitude,
      longitude,
      pricing,
    } = await request.json()

    // Validate input
    if (!ownerName || !ownerEmail || !password || !shopName || !shopAddress) {
      return NextResponse.json(
        { error: 'All required fields must be provided' },
        { status: 400 }
      )
    }

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: ownerEmail },
    })

    if (existingUser) {
      return NextResponse.json(
        { error: 'User with this email already exists' },
        { status: 400 }
      )
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10)

    // Create user and shop in a transaction
    const result = await prisma.$transaction(async (tx) => {
      // Create user
      const user = await tx.user.create({
        data: {
          name: ownerName,
          email: ownerEmail,
          password: hashedPassword,
          phone: ownerPhone || null,
          role: 'SHOP_OWNER',
        },
      })

      // Create shop
      const shop = await tx.shop.create({
        data: {
          name: shopName,
          address: shopAddress,
          phone: shopPhone || ownerPhone,
          email: shopEmail || ownerEmail,
          description: shopDescription || null,
          latitude: latitude || 0,
          longitude: longitude || 0,
          ownerId: user.id,
          operatingHours: {},
          isActive: true,
          verificationStatus: 'VERIFIED', // Auto-verify for testing
        },
      })

      // Create default pricing if provided
      if (pricing && Array.isArray(pricing)) {
        await tx.shopPricing.createMany({
          data: pricing.map((p: any) => ({
            shopId: shop.id,
            paperSize: p.paperSize,
            colorType: p.colorType,
            pricePerPage: p.pricePerPage,
            bulkSlabs: [],
          })),
        })
      } else {
        // Create default pricing
        await tx.shopPricing.createMany({
          data: [
            { shopId: shop.id, paperSize: 'A4', colorType: 'BW', pricePerPage: 1.5, bulkSlabs: [] },
            { shopId: shop.id, paperSize: 'A4', colorType: 'COLOR', pricePerPage: 4.5, bulkSlabs: [] },
            { shopId: shop.id, paperSize: 'A3', colorType: 'BW', pricePerPage: 3.0, bulkSlabs: [] },
            { shopId: shop.id, paperSize: 'A3', colorType: 'COLOR', pricePerPage: 9.0, bulkSlabs: [] },
          ],
        })
      }

      return { user, shop }
    })

    // Generate JWT token
    const token = jwt.sign(
      {
        userId: result.user.id,
        email: result.user.email,
        role: result.user.role,
        shopId: result.shop.id,
      },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '7d' }
    )

    // Return user data and token
    return NextResponse.json({
      success: true,
      token,
      user: {
        id: result.user.id,
        email: result.user.email,
        name: result.user.name,
        role: result.user.role,
      },
      shop: {
        id: result.shop.id,
        name: result.shop.name,
        address: result.shop.address,
      },
    })
  } catch (error) {
    console.error('Shop registration error:', error)
    return NextResponse.json(
      { error: 'An error occurred during shop registration' },
      { status: 500 }
    )
  }
}
