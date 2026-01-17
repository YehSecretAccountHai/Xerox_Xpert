'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Printer, DollarSign, Save, ArrowLeft } from 'lucide-react'
import toast from 'react-hot-toast'

export default function ShopPricingPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [pricing, setPricing] = useState({
    a4Bw: '1.50',
    a4Color: '4.50',
    a3Bw: '3.00',
    a3Color: '9.00',
    binding: '20.00',
    stapling: '5.00',
  })

  useEffect(() => {
    // Check if user is authenticated
    const token = localStorage.getItem('token')
    if (!token) {
      router.push('/shop/login')
    }
  }, [router])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPricing({
      ...pricing,
      [e.target.name]: e.target.value,
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      // TODO: Implement API call to update pricing
      toast.success('Pricing updated successfully!')
      setLoading(false)
    } catch (error) {
      console.error('Error updating pricing:', error)
      toast.error('Failed to update pricing')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.back()}
              className="p-2 hover:bg-gray-100 rounded-lg transition"
            >
              <ArrowLeft className="h-5 w-5 text-gray-600" />
            </button>
            <div className="bg-gray-100 p-2 rounded-lg">
              <Printer className="h-7 w-7 text-gray-700" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">Shop Pricing</h1>
              <p className="text-sm text-gray-600">Manage your pricing</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-6 py-8">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8">
          <form onSubmit={handleSubmit} className="space-y-8">
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-6">Pricing Configuration</h2>
              <p className="text-gray-600 mb-6">
                Set your prices for different paper sizes and services. Platform commission is 10% per order.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* A4 B&W */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    A4 Black & White (per page)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-3 text-gray-500">₹</span>
                    <input
                      name="a4Bw"
                      type="number"
                      step="0.50"
                      required
                      value={pricing.a4Bw}
                      onChange={handleChange}
                      className="w-full pl-8 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                </div>

                {/* A4 Color */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    A4 Color (per page)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-3 text-gray-500">₹</span>
                    <input
                      name="a4Color"
                      type="number"
                      step="0.50"
                      required
                      value={pricing.a4Color}
                      onChange={handleChange}
                      className="w-full pl-8 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                </div>

                {/* A3 B&W */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    A3 Black & White (per page)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-3 text-gray-500">₹</span>
                    <input
                      name="a3Bw"
                      type="number"
                      step="0.50"
                      required
                      value={pricing.a3Bw}
                      onChange={handleChange}
                      className="w-full pl-8 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                </div>

                {/* A3 Color */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    A3 Color (per page)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-3 text-gray-500">₹</span>
                    <input
                      name="a3Color"
                      type="number"
                      step="0.50"
                      required
                      value={pricing.a3Color}
                      onChange={handleChange}
                      className="w-full pl-8 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                </div>

                {/* Binding */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Binding Charge
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-3 text-gray-500">₹</span>
                    <input
                      name="binding"
                      type="number"
                      step="5"
                      required
                      value={pricing.binding}
                      onChange={handleChange}
                      className="w-full pl-8 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                </div>

                {/* Stapling */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Stapling Charge
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-3 text-gray-500">₹</span>
                    <input
                      name="stapling"
                      type="number"
                      step="1"
                      required
                      value={pricing.stapling}
                      onChange={handleChange}
                      className="w-full pl-8 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Info Box */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <p className="text-sm text-blue-800">
                <strong>Note:</strong> Platform commission is 10% per order. You&apos;ll receive 90% of the order value
                directly to your account. Prices shown to customers will include all charges.
              </p>
            </div>

            {/* Submit Button */}
            <div className="flex gap-4">
              <button
                type="button"
                onClick={() => router.back()}
                className="px-6 py-3 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 flex items-center justify-center gap-2 py-3 px-4 bg-purple-600 text-white rounded-lg font-semibold hover:bg-purple-700 transition disabled:opacity-50"
              >
                <Save className="h-5 w-5" />
                {loading ? 'Saving...' : 'Save Pricing'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
