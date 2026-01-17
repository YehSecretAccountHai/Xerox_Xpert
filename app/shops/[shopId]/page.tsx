'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { MapPin, Star, Clock, Phone, Mail, Navigation, ArrowLeft, Printer } from 'lucide-react'
import Navbar from '@/components/Navbar'

interface Shop {
  id: string
  name: string
  address: string
  phone: string
  email: string
  description: string
  latitude: number
  longitude: number
  ratingAvg: number
  ratingCount: number
  pricing: Array<{
    paperSize: string
    colorType: string
    pricePerPage: number
  }>
  capabilities: {
    bindingPrice: number
    staplingPrice: number
  } | null
}

export default function ShopDetailPage() {
  const params = useParams()
  const router = useRouter()
  const [shop, setShop] = useState<Shop | null>(null)
  const [loading, setLoading] = useState(true)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    const fetchShop = async () => {
      try {
        const response = await fetch(`/api/shops/${params.shopId}`)
        if (response.ok) {
          const data = await response.json()
          setShop(data.shop)
        } else {
          console.error('Shop not found')
        }
      } catch (error) {
        console.error('Failed to load shop:', error)
      } finally {
        setLoading(false)
      }
    }
    
    if (mounted && params.shopId) {
      fetchShop()
    }
  }, [params.shopId, mounted])

  if (!mounted || loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="text-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading shop details...</p>
          </div>
        </div>
      </div>
    )
  }

  if (!shop) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="text-center py-20">
            <h1 className="text-2xl font-bold text-gray-900 mb-4">Shop Not Found</h1>
            <Link href="/shops" className="text-blue-600 hover:text-blue-700">
              Browse all shops
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Back Button */}
        <Link
          href="/shops"
          className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6 font-medium"
        >
          <ArrowLeft className="h-5 w-5" />
          Back to Shops
        </Link>

        {/* Shop Header */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 mb-6">
          <div className="flex justify-between items-start mb-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">{shop.name}</h1>
              <div className="flex items-center gap-2 text-gray-600 mb-4">
                <MapPin className="h-5 w-5" />
                <span>{shop.address}</span>
              </div>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1">
                  <Star className="h-5 w-5 text-yellow-500 fill-current" />
                  <span className="font-semibold text-gray-900">{shop.ratingAvg.toFixed(1)}</span>
                  <span className="text-gray-500">({shop.ratingCount} reviews)</span>
                </div>
              </div>
            </div>
            <button
              onClick={() => router.push(`/order/${shop.id}`)}
              className="flex items-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-blue-700 transition"
            >
              <Printer className="h-5 w-5" />
              Order Now
            </button>
          </div>

          {shop.description && (
            <p className="text-gray-600 mb-6">{shop.description}</p>
          )}

          {/* Contact Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-6 border-t border-gray-200">
            <div className="flex items-center gap-3 text-gray-700">
              <Phone className="h-5 w-5 text-gray-400" />
              <span>{shop.phone}</span>
            </div>
            <div className="flex items-center gap-3 text-gray-700">
              <Mail className="h-5 w-5 text-gray-400" />
              <span>{shop.email}</span>
            </div>
          </div>
        </div>

        {/* Pricing Section */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 mb-6">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">Pricing</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {shop.pricing.map((price, index) => (
              <div key={index} className="border border-gray-200 rounded-lg p-4">
                <div className="text-sm text-gray-500 mb-1">
                  {price.paperSize} - {price.colorType === 'BW' ? 'Black & White' : 'Color'}
                </div>
                <div className="text-2xl font-bold text-blue-600">
                  ₹{price.pricePerPage.toFixed(2)}
                  <span className="text-sm text-gray-500 font-normal">/page</span>
                </div>
              </div>
            ))}
          </div>

          {shop.capabilities && (
            <div className="mt-6 pt-6 border-t border-gray-200">
              <h3 className="font-semibold text-gray-900 mb-3">Additional Services</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {shop.capabilities.bindingPrice > 0 && (
                  <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <span className="text-gray-700">Binding</span>
                    <span className="font-semibold text-gray-900">₹{shop.capabilities.bindingPrice.toFixed(2)}</span>
                  </div>
                )}
                {shop.capabilities.staplingPrice > 0 && (
                  <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <span className="text-gray-700">Stapling</span>
                    <span className="font-semibold text-gray-900">₹{shop.capabilities.staplingPrice.toFixed(2)}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Order Button */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8">
          <button
            onClick={() => router.push(`/order/${shop.id}`)}
            className="w-full flex items-center justify-center gap-2 bg-blue-600 text-white px-6 py-4 rounded-lg font-semibold hover:bg-blue-700 transition text-lg"
          >
            <Printer className="h-6 w-6" />
            Start Your Order
          </button>
        </div>
      </div>
    </div>
  )
}
