'use client'

import { Heart } from 'lucide-react'
import Navbar from '@/components/Navbar'

export default function FavoritesPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center py-20">
          <Heart className="h-16 w-16 text-gray-300 mx-auto mb-4" />
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Favorite Shops</h1>
          <p className="text-gray-600 mb-6">
            Save your favorite print shops for quick access
          </p>
          <p className="text-gray-500">
            Start adding shops to your favorites by clicking the heart icon on any shop listing.
          </p>
        </div>
      </div>
    </div>
  )
}
