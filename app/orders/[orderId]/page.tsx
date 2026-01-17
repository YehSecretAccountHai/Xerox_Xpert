'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import Navbar from '@/components/Navbar'
import { useToast, ToastContainer } from '@/components/Toast'

interface Order {
  id: string
  orderId: string
  fileName: string
  fileUrl: string
  pages: number
  copies: number
  paperSize: string
  colorType: string
  sides: string
  orientation: string
  binding: string
  stapling: string
  pageRange: string
  totalAmount: number
  status: string
  paymentStatus: string
  otp: string
  reference: string
  shopId: string
  shopName: string
  address: string
  shopPhone: string
  queuePosition?: number
  estimatedMinutes?: number
  actualPdfPages?: number
  isInvalidRange?: boolean
  createdAt: string
  startedAt?: string
  completedAt?: string
  pickedUpAt?: string
  hasReview?: boolean
  reviewRating?: number
  reviewComment?: string
}

export default function OrderDetailPage() {
  const router = useRouter()
  const params = useParams()
  const orderId = params.orderId as string
  
  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showRatingModal, setShowRatingModal] = useState(false)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [submittingReview, setSubmittingReview] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const { toasts, addToast, removeToast } = useToast()

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (mounted) {
      fetchOrderDetails()
      // Auto-refresh every 15 seconds for live updates, but only updates if data changes
      const interval = setInterval(() => {
        fetchOrderDetails()
      }, 15000)
      return () => clearInterval(interval)
    }
  }, [orderId, mounted])

  const fetchOrderDetails = async () => {
    try {
      if (typeof window === 'undefined') return
      
      const userStr = localStorage.getItem('user')
      if (!userStr) {
        setError('Please log in to view order details')
        setLoading(false)
        return
      }
      
      const user = JSON.parse(userStr)
      const userId = user.id

      const response = await fetch(`/api/users/${userId}/orders`)
      const data = await response.json()

      if (data.success) {
        const foundOrder = data.orders.find((o: Order) => o.id === orderId)
        if (foundOrder) {
          // Only update if order data actually changed (compare key fields)
          setOrder(prevOrder => {
            if (!prevOrder) return foundOrder
            
            // If status/queue/time hasn't changed, keep old reference to prevent unnecessary re-renders
            if (prevOrder.status === foundOrder.status &&
                prevOrder.queuePosition === foundOrder.queuePosition &&
                prevOrder.estimatedMinutes === foundOrder.estimatedMinutes &&
                prevOrder.paymentStatus === foundOrder.paymentStatus) {
              return prevOrder // Don't re-render if nothing important changed
            }
            
            // Return new order only if something important changed
            return foundOrder
          })
        } else {
          setError('Order not found')
        }
      } else {
        if (response.status === 401 || response.status === 403) {
          setError('Session expired. Please log in again')
          setTimeout(() => router.push('/login'), 2000)
        } else {
          setError(data.error || 'Failed to fetch order')
        }
      }
    } catch (err) {
      console.error('Error fetching order:', err)
      setError('Failed to load order details')
    } finally {
      setLoading(false)
      setIsRefreshing(false)
    }
  }

  const handleManualRefresh = async () => {
    setIsRefreshing(true)
    await fetchOrderDetails()
  }

  const submitReview = async () => {
    if (!order || rating === 0) return

    setSubmittingReview(true)
    try {
      if (typeof window === 'undefined') return
      
      const userStr = localStorage.getItem('user')
      if (!userStr) return
      
      const user = JSON.parse(userStr)
      const userId = user.id
      
      // Extract shopId from the order - it should be available in the order object
      // We need to fetch the shopId from the order data
      const response = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          shopId: order.shopId,
          jobId: order.id,
          rating,
          comment: comment.trim() || undefined,
        }),
      })

      const data = await response.json()

      if (data.success) {
        addToast('Review submitted successfully!', 'success')
        setShowRatingModal(false)
        fetchOrderDetails() // Refresh to show review
      } else {
        addToast(data.error || 'Failed to submit review', 'error')
      }
    } catch (err) {
      console.error('Error submitting review:', err)
      addToast('Failed to submit review', 'error')
    } finally {
      setSubmittingReview(false)
    }
  }

  if (loading) {
    return (
      <>
        <Navbar />
        <ToastContainer toasts={toasts} removeToast={removeToast} />
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading order details...</p>
          </div>
        </div>
      </>
    )
  }

  if (error || !order) {
    return (
      <>
        <Navbar />
        <ToastContainer toasts={toasts} removeToast={removeToast} />
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <div className="text-center">
            <p className="text-red-600 mb-4">{error || 'Order not found'}</p>
            <Link href="/orders" className="text-blue-600 hover:underline">
              ← Back to Orders
            </Link>
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      <Navbar />      <ToastContainer toasts={toasts} removeToast={removeToast} />      <div className="min-h-screen bg-gray-50 py-8">
        <div className="max-w-4xl mx-auto px-4">
        {/* Back Button */}
        <Link
          href="/orders"
          className="inline-flex items-center text-blue-600 hover:text-blue-700 mb-6"
        >
          <svg className="w-5 h-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back to Orders
        </Link>

        {/* Refresh Button */}
        <div className="mb-6 flex justify-end">
          <button
            onClick={handleManualRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition disabled:opacity-50 disabled:cursor-not-allowed font-medium"
          >
            <svg className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            {isRefreshing ? 'Refreshing...' : 'Refresh Status'}
          </button>
        </div>

        {/* Order Header */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 mb-2">{order.fileName}</h1>
              <p className="text-gray-600">Order #{order.orderId}</p>
            </div>
            <div className="text-right">
              <span
                className={`inline-block px-4 py-2 rounded-full text-sm font-semibold ${
                  order.status === 'READY'
                    ? 'bg-purple-100 text-purple-700'
                    : order.status === 'PRINTING'
                    ? 'bg-blue-100 text-blue-700'
                    : order.status === 'PENDING' || order.status === 'WAITING'
                    ? 'bg-yellow-100 text-yellow-700'
                    : 'bg-green-100 text-green-700'
                }`}
              >
                {order.status}
              </span>
              <p className="text-2xl font-bold text-gray-900 mt-2">₹{order.totalAmount.toFixed(2)}</p>
              <p className="text-sm text-gray-600 mt-1">{order.paymentStatus}</p>
            </div>
          </div>
        </div>

        {/* Queue Status */}
        {(order.status === 'PENDING' || order.status === 'WAITING' || order.status === 'PRINTING') && order.queuePosition && (
          <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-2xl p-6 border border-blue-200 mb-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-3xl">🔢</span>
                <div>
                  <p className="text-sm font-medium text-gray-700">Queue Position</p>
                  <p className="text-3xl font-bold text-blue-600">#{order.queuePosition}</p>
                </div>
              </div>
              {order.estimatedMinutes && (
                <div className="text-right">
                  <p className="text-sm font-medium text-gray-700">Estimated Time</p>
                  <p className="text-2xl font-bold text-purple-600">
                    {order.estimatedMinutes < 60
                      ? `${order.estimatedMinutes} min`
                      : `${Math.floor(order.estimatedMinutes / 60)}h ${order.estimatedMinutes % 60}m`}
                  </p>
                </div>
              )}
            </div>
            <p className="text-sm text-gray-600 mt-3 flex items-center gap-1">
              <span>⏱️</span>
              {order.status === 'PRINTING'
                ? 'Your order is being printed now!'
                : order.status === 'PENDING'
                ? `${order.queuePosition - 1} orders ahead of you`
                : 'In queue'}
            </p>
          </div>
        )}

        {/* OTP Section */}
        {order.status === 'READY' && order.otp && (
          <div className="bg-gradient-to-r from-purple-50 to-blue-50 rounded-2xl p-8 border border-purple-200 mb-6">
            <div className="flex items-start gap-2 mb-6">
              <div className="bg-purple-500 rounded-full p-2">
                <svg className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-purple-900">✅ Ready for Pickup!</h2>
            </div>

            <p className="text-sm text-purple-800 mb-6 font-medium">Show this OTP to the shop owner:</p>

            {/* OTP Digits */}
            <div className="flex justify-center gap-3 mb-6">
              {order.otp.split('').map((digit, index) => (
                <div
                  key={index}
                  className="bg-gradient-to-br from-blue-600 to-purple-600 text-white text-4xl font-bold w-16 h-20 flex items-center justify-center rounded-xl shadow-lg"
                >
                  {digit}
                </div>
              ))}
            </div>

            {/* Order Reference */}
            <div className="text-center bg-white/50 rounded-lg p-4">
              <p className="text-xs text-gray-600 mb-1">Order Reference:</p>
              <p className="text-lg font-mono font-semibold text-gray-800">{order.reference}</p>
            </div>

            {/* Tip */}
            <div className="mt-6 flex items-start gap-2 text-sm text-purple-700 bg-purple-100/50 rounded-lg p-4">
              <span className="text-yellow-600 text-xl">💡</span>
              <p>
                <strong>Tip:</strong> The shop owner will verify this OTP before releasing your prints. Make sure to
                collect your order soon!
              </p>
            </div>
          </div>
        )}

        {/* Shop Details */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 mb-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">📍 Shop Details</h3>
          <div className="space-y-3">
            <div>
              <p className="text-sm text-gray-500">Shop Name</p>
              <p className="text-base font-medium text-gray-900">{order.shopName}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Address</p>
              <p className="text-base text-gray-900">{order.address}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Phone</p>
              <p className="text-base text-gray-900">{order.shopPhone}</p>
            </div>
          </div>
        </div>

        {/* Print Specifications */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 mb-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">📄 Print Specifications</h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-gray-50 p-4 rounded-lg">
              <p className="text-sm text-gray-500 mb-1">Pages</p>
              <p className="text-lg font-semibold text-gray-900">{order.pages}</p>
              {order.isInvalidRange && (
                <p className="text-xs text-orange-600 mt-1">(PDF has only {order.actualPdfPages} pages)</p>
              )}
            </div>
            <div className="bg-gray-50 p-4 rounded-lg">
              <p className="text-sm text-gray-500 mb-1">Copies</p>
              <p className="text-lg font-semibold text-gray-900">{order.copies}</p>
            </div>
            <div className="bg-gray-50 p-4 rounded-lg">
              <p className="text-sm text-gray-500 mb-1">Paper Size</p>
              <p className="text-lg font-semibold text-gray-900">{order.paperSize}</p>
            </div>
            <div className="bg-gray-50 p-4 rounded-lg">
              <p className="text-sm text-gray-500 mb-1">Print Type</p>
              <p className="text-lg font-semibold text-gray-900">{order.colorType}</p>
            </div>
            <div className="bg-gray-50 p-4 rounded-lg">
              <p className="text-sm text-gray-500 mb-1">Sides</p>
              <p className="text-lg font-semibold text-gray-900">{order.sides}</p>
            </div>
            <div className="bg-gray-50 p-4 rounded-lg">
              <p className="text-sm text-gray-500 mb-1">Orientation</p>
              <p className="text-lg font-semibold text-gray-900 capitalize">{order.orientation}</p>
            </div>
            {order.binding === 'Yes' && (
              <div className="bg-green-50 p-4 rounded-lg">
                <p className="text-sm text-gray-500 mb-1">Binding</p>
                <p className="text-lg font-semibold text-green-600">✓ Yes</p>
              </div>
            )}
            {order.stapling === 'Yes' && (
              <div className="bg-green-50 p-4 rounded-lg">
                <p className="text-sm text-gray-500 mb-1">Stapling</p>
                <p className="text-lg font-semibold text-green-600">✓ Yes</p>
              </div>
            )}
            {order.pageRange !== 'All' && (
              <div className="bg-gray-50 p-4 rounded-lg col-span-2">
                <p className="text-sm text-gray-500 mb-1">Page Range</p>
                <p className="text-lg font-semibold text-gray-900">{order.pageRange}</p>
              </div>
            )}
          </div>

          {/* Invalid Range Warning */}
          {order.isInvalidRange && (
            <div className="mt-4 bg-orange-50 border-l-4 border-orange-400 p-4 rounded">
              <div className="flex items-start gap-2">
                <span className="text-orange-500 text-xl">⚠️</span>
                <div>
                  <p className="text-sm font-medium text-orange-800">Page Range Adjusted</p>
                  <p className="text-xs text-orange-700 mt-1">
                    You requested pages {order.pageRange}, but the PDF only contains {order.actualPdfPages} pages.
                    We'll print only the available pages ({order.pages} pages total).
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Order Timeline */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 mb-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">📍 Order Timeline</h3>
          <div className="relative">
            <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-gray-300"></div>

            {/* Placed */}
            <div className="relative flex items-start gap-4 pb-6">
              <div className="bg-green-500 rounded-full p-2 z-10">
                <svg className="h-5 w-5 text-white" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <div>
                <p className="font-semibold text-gray-900">Order Placed</p>
                <p className="text-sm text-gray-500">{new Date(order.createdAt).toLocaleString()}</p>
              </div>
            </div>

            {/* Printing */}
            <div className="relative flex items-start gap-4 pb-6">
              <div
                className={`rounded-full p-2 z-10 ${
                  order.status === 'PRINTING' || order.status === 'READY' || order.status === 'COMPLETED'
                    ? 'bg-blue-500'
                    : 'bg-gray-300'
                }`}
              >
                {order.status === 'PRINTING' || order.status === 'READY' || order.status === 'COMPLETED' ? (
                  <svg className="h-5 w-5 text-white" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                ) : (
                  <div className="h-5 w-5"></div>
                )}
              </div>
              <div>
                <p
                  className={`font-semibold ${
                    order.status === 'PRINTING' ? 'text-blue-600' : 'text-gray-900'
                  }`}
                >
                  {order.status === 'PRINTING' ? '🖨️ Printing Now...' : 'Printing'}
                </p>
                {order.startedAt && (
                  <p className="text-sm text-gray-500">{new Date(order.startedAt).toLocaleString()}</p>
                )}
              </div>
            </div>

            {/* Ready */}
            <div className="relative flex items-start gap-4 pb-6">
              <div
                className={`rounded-full p-2 z-10 ${
                  order.status === 'READY' || order.status === 'COMPLETED' ? 'bg-purple-500' : 'bg-gray-300'
                }`}
              >
                {order.status === 'READY' || order.status === 'COMPLETED' ? (
                  <svg className="h-5 w-5 text-white" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                ) : (
                  <div className="h-5 w-5"></div>
                )}
              </div>
              <div>
                <p
                  className={`font-semibold ${
                    order.status === 'READY' ? 'text-purple-600' : 'text-gray-900'
                  }`}
                >
                  Ready for Pickup
                </p>
                {order.completedAt && (
                  <p className="text-sm text-gray-500">{new Date(order.completedAt).toLocaleString()}</p>
                )}
              </div>
            </div>

            {/* Completed */}
            {order.status === 'COMPLETED' && (
              <div className="relative flex items-start gap-4">
                <div className="bg-green-500 rounded-full p-2 z-10">
                  <svg className="h-5 w-5 text-white" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
                <div>
                  <p className="font-semibold text-green-600">✅ Completed & Picked Up</p>
                  {order.pickedUpAt && (
                    <p className="text-sm text-gray-500">{new Date(order.pickedUpAt).toLocaleString()}</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Rating Section */}
        {order.status === 'COMPLETED' && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">⭐ Rate Your Experience</h3>
            {order.hasReview ? (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-lg font-semibold text-gray-900">Your Rating:</span>
                  <div className="flex">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <svg
                        key={star}
                        className={`w-6 h-6 ${
                          star <= (order.reviewRating || 0) ? 'text-yellow-400' : 'text-gray-300'
                        }`}
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                      </svg>
                    ))}
                  </div>
                </div>
                {order.reviewComment && (
                  <p className="text-sm text-gray-700 mt-2">"{order.reviewComment}"</p>
                )}
                <p className="text-xs text-gray-500 mt-2">Thank you for your feedback!</p>
              </div>
            ) : (
              <div>
                <p className="text-sm text-gray-600 mb-4">
                  How was your experience with {order.shopName}? Your feedback helps others!
                </p>
                <button
                  onClick={() => setShowRatingModal(true)}
                  className="bg-gradient-to-r from-blue-600 to-purple-600 text-white px-6 py-3 rounded-lg font-semibold hover:from-blue-700 hover:to-purple-700 transition-colors"
                >
                  Write a Review
                </button>
              </div>
            )}
          </div>
        )}
        </div>
      </div>

      {/* Rating Modal */}
      {showRatingModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6">
            <h3 className="text-xl font-bold text-gray-900 mb-4">Rate Your Experience</h3>

            {/* Star Rating */}
            <div className="mb-4">
              <p className="text-sm text-gray-600 mb-2">Select your rating:</p>
              <div className="flex gap-2 justify-center">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    onClick={() => setRating(star)}
                    className="focus:outline-none transition-transform hover:scale-110"
                  >
                    <svg
                      className={`w-10 h-10 ${star <= rating ? 'text-yellow-400' : 'text-gray-300'}`}
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                  </button>
                ))}
              </div>
            </div>

            {/* Comment */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Comment (optional)
              </label>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share your experience..."
                rows={4}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Buttons */}
            <div className="flex gap-3">
              <button
                onClick={() => setShowRatingModal(false)}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={submitReview}
                disabled={rating === 0 || submittingReview}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                {submittingReview ? 'Submitting...' : 'Submit Review'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
