'use client'

import { useState, useEffect } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  MapPin,
  Clock,
  Star,
  Filter,
  Navigation,
  DollarSign,
  Zap,
  Printer,
  ChevronDown,
} from 'lucide-react'
import Navbar from '@/components/Navbar'

interface Shop {
  id: string
  name: string
  address: string
  distance: number
  ratingAvg: number
  ratingCount: number
  queueSize: number
  estimatedTime: number
  pricePerPage: number
  isOpen: boolean
  isActive: boolean
  isClosing: boolean
}

export default function ShopsPage() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const [shops, setShops] = useState<Shop[]>([])
  const [loading, setLoading] = useState(true)
  const [sortBy, setSortBy] = useState<'distance' | 'price' | 'rating' | 'queue'>('distance')
  const [filterOpen, setFilterOpen] = useState(false)
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null)
  const [locationError, setLocationError] = useState<string | null>(null)

  useEffect(() => {
    // Request location access
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const location = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          }
          setUserLocation(location)
          fetchNearbyShops(location)
        },
        (error) => {
          console.error('Location error:', error)
          setLocationError('Please enable location access to find nearby shops')
          // Fetch shops without location (will show all shops)
          fetchNearbyShops(null)
        }
      )
    } else {
      setLocationError('Geolocation is not supported by your browser')
      fetchNearbyShops(null)
    }
  }, [])

  const fetchNearbyShops = async (location: { lat: number; lng: number } | null) => {
    try {
      const params = new URLSearchParams()
      if (location) {
        params.append('lat', location.lat.toString())
        params.append('lng', location.lng.toString())
      }

      const response = await fetch(`/api/shops/nearby?${params}`)
      
      if (!response.ok) {
        throw new Error('Failed to fetch shops')
      }

      const data = await response.json()
      setShops(data.shops || [])
      setLoading(false)
    } catch (error) {
      console.error('Failed to fetch shops:', error)
      setShops([])
      setLoading(false)
    }
  }

  const sortedShops = [...shops].sort((a, b) => {
    // First priority: open shops before closed shops
    if (a.isOpen !== b.isOpen) {
      return a.isOpen ? -1 : 1
    }
    
    // Second priority: apply selected sort within each group
    switch (sortBy) {
      case 'distance':
        return a.distance - b.distance
      case 'price':
        return a.pricePerPage - b.pricePerPage
      case 'rating':
        return b.ratingAvg - a.ratingAvg
      case 'queue':
        return a.estimatedTime - b.estimatedTime
      default:
        return 0
    }
  })

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Search & Sort Controls */}
        <div className="mb-6">
          <div className="flex flex-col sm:flex-row gap-4 mb-4">
            <div className="flex-1">
              <div className="flex items-center bg-white border rounded-lg px-4 py-3">
                <MapPin className="h-5 w-5 text-gray-400 mr-2" />
                <input
                  type="text"
                  placeholder="Search location..."
                  className="flex-1 outline-none text-gray-700"
                  defaultValue={searchParams.get('location') || ''}
                />
              </div>
            </div>
            <button
              onClick={() => setFilterOpen(!filterOpen)}
              className="flex items-center gap-2 bg-white border rounded-lg px-6 py-3 hover:bg-gray-50"
            >
              <Filter className="h-5 w-5" />
              Filters
            </button>
          </div>

          {/* Sort Options */}
          <div className="flex flex-wrap gap-2">
            <SortButton
              icon={<Navigation className="h-4 w-4" />}
              label="Nearest"
              active={sortBy === 'distance'}
              onClick={() => setSortBy('distance')}
            />
            <SortButton
              icon={<DollarSign className="h-4 w-4" />}
              label="Cheapest"
              active={sortBy === 'price'}
              onClick={() => setSortBy('price')}
            />
            <SortButton
              icon={<Star className="h-4 w-4" />}
              label="Top Rated"
              active={sortBy === 'rating'}
              onClick={() => setSortBy('rating')}
            />
            <SortButton
              icon={<Zap className="h-4 w-4" />}
              label="Fastest"
              active={sortBy === 'queue'}
              onClick={() => setSortBy('queue')}
            />
          </div>
        </div>

        {/* Results Count */}
        <div className="mb-4 text-gray-600">
          Found <span className="font-semibold text-gray-900">{shops.length}</span> shops near you
        </div>

        {/* Shop Cards */}
        <div className="space-y-4">
          {locationError && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4">
              <p className="text-yellow-800">{locationError}</p>
            </div>
          )}
          {loading ? (
            <div className="text-center py-20">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
              <p className="mt-4 text-gray-600">Finding nearby shops...</p>
            </div>
          ) : sortedShops.length === 0 ? (
            <div className="text-center py-20">
              <MapPin className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-900 mb-2">No shops found</h3>
              <p className="text-gray-600">Try searching in a different area or register your shop!</p>
            </div>
          ) : (
            sortedShops.map((shop, index) => (
              <ShopCard key={shop.id} shop={shop} isBestChoice={index === 0 && sortBy === 'distance'} />
            ))
          )}
        </div>
      </div>
    </div>
  )
}

function SortButton({
  icon,
  label,
  active,
  onClick,
}: {
  icon: React.ReactNode
  label: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition ${
        active
          ? 'bg-blue-600 text-white'
          : 'bg-white text-gray-700 hover:bg-gray-100 border'
      }`}
    >
      {icon}
      {label}
    </button>
  )
}

function ShopCard({ shop, isBestChoice }: { shop: Shop; isBestChoice: boolean }) {
  return (
    <div className={`bg-white rounded-lg shadow-md hover:shadow-lg transition p-6 relative ${
      !shop.isOpen ? 'opacity-60' : ''
    }`}>
      {/* Status Badge */}
      <div className={`absolute top-4 right-4 px-3 py-1 rounded-full text-xs font-semibold ${
        shop.isOpen
          ? 'bg-green-100 text-green-700'
          : 'bg-gray-100 text-gray-700'
      }`}>
        {shop.isOpen ? '✓ OPEN' : '✕ CLOSED'}
      </div>
      
      {isBestChoice && shop.isOpen && (
        <div className="absolute top-0 left-0 bg-gradient-to-r from-yellow-400 to-orange-500 text-white px-4 py-1 rounded-br-lg rounded-tl-lg font-semibold text-sm">
          🏆 Best Choice
        </div>
      )}

      <div className="flex flex-col md:flex-row gap-6">
        {/* Shop Info */}
        <div className="flex-1">
          <h3 className="text-2xl font-bold text-gray-900 mb-2">{shop.name}</h3>
          <div className="flex items-center text-gray-600 mb-3">
            <MapPin className="h-4 w-4 mr-1" />
            <span className="text-sm">{shop.address}</span>
          </div>

          <div className="flex flex-wrap gap-4 mb-4">
            <InfoBadge
              icon={<Navigation className="h-4 w-4" />}
              label={`${shop.distance.toFixed(1)} km`}
              color="blue"
            />
            <InfoBadge
              icon={<Clock className="h-4 w-4" />}
              label={`~${shop.estimatedTime} mins`}
              color="green"
            />
            <InfoBadge
              icon={<Star className="h-4 w-4 fill-current" />}
              label={`${shop.ratingAvg} (${shop.ratingCount})`}
              color="yellow"
            />
            <InfoBadge icon={<DollarSign className="h-4 w-4" />} label={`₹${shop.pricePerPage}/page`} color="purple" />
          </div>

          <div className="flex items-center gap-2 text-sm">
            <span className="text-gray-600">Queue:</span>
            <span className="font-semibold text-gray-900">{shop.queueSize} orders ahead</span>
            {shop.queueSize < 3 && (
              <span className="bg-green-100 text-green-700 px-2 py-1 rounded text-xs font-medium">Low Queue</span>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col justify-center gap-3 md:w-48">
          <Link
            href={`/order/${shop.id}`}
            className="bg-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-blue-700 transition text-center"
          >
            Order Now
          </Link>
          <Link
            href={`/shops/${shop.id}`}
            className="border border-gray-300 text-gray-700 px-6 py-3 rounded-lg font-medium hover:bg-gray-50 transition text-center"
          >
            View Details
          </Link>
        </div>
      </div>
    </div>
  )
}

function InfoBadge({ icon, label, color }: { icon: React.ReactNode; label: string; color: string }) {
  const colorClasses = {
    blue: 'bg-blue-50 text-blue-700',
    green: 'bg-green-50 text-green-700',
    yellow: 'bg-yellow-50 text-yellow-700',
    purple: 'bg-purple-50 text-purple-700',
  }

  return (
    <div className={`flex items-center gap-1 px-3 py-1 rounded-full ${colorClasses[color as keyof typeof colorClasses]}`}>
      {icon}
      <span className="text-sm font-medium">{label}</span>
    </div>
  )
}
