'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Printer, ArrowLeft } from 'lucide-react'
import Navbar from '@/components/Navbar'
import { useToast, ToastContainer } from '@/components/Toast'

interface Order {
  id: string
  orderId: string
  fileName: string
  shopId: string
  shopName: string
  address: string
  shopLatitude: number
  shopLongitude: number
  pages: number
  actualPdfPages: number
  copies: number
  paperSize: string
  colorType: string
  printType: string
  sides: string
  orientation: string
  binding: string
  stapling: string
  pageRange: string
  isInvalidRange?: boolean
  status: 'WAITING' | 'PENDING' | 'PRINTING' | 'READY' | 'COMPLETED'
  totalAmount: number
  paymentStatus: 'PAID' | 'PENDING'
  otp?: string
  reference?: string
  queuePosition?: number
  estimatedMinutes?: number
  createdAt: string
  startedAt?: string
  completedAt?: string
  hasReview?: boolean
  reviewRating?: number
  reviewComment?: string
  refundRequested?: boolean
  refundStatus?: string
  refundRequestedAt?: string
  refundReason?: string
  isShopClosed?: boolean
}

export default function MyOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [mounted, setMounted] = useState(false)
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null)
  const [showRatingModal, setShowRatingModal] = useState(false)
  const [showRefundModal, setShowRefundModal] = useState(false)
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [refundReason, setRefundReason] = useState('')
  const [submittingReview, setSubmittingReview] = useState(false)
  const [submittingRefund, setSubmittingRefund] = useState(false)
  const { toasts, addToast, removeToast } = useToast()

  useEffect(() => {
    setMounted(true)
  }, [])

  const fetchOrders = async () => {
    try {
      const userData = localStorage.getItem('user')
      if (!userData) {
        setLoading(false)
        return
      }

      const user = JSON.parse(userData)
      const response = await fetch(`/api/users/${user.id}/orders`)
      
      if (response.ok) {
        const data = await response.json()
        // Only update specific orders that changed, don't replace entire array
        setOrders(prevOrders => {
          const newOrders = data.orders || []
          if (prevOrders.length === 0) {
            return newOrders
          }
          
          // Update only changed orders, keep references to unchanged ones
          return prevOrders.map(prev => {
            const updated = newOrders.find(n => n.id === prev.id)
            if (!updated) return prev
            
            // Only update if key fields changed
            if (prev.status === updated.status && 
                prev.queuePosition === updated.queuePosition &&
                prev.estimatedMinutes === updated.estimatedMinutes) {
              return prev // Keep old reference if nothing important changed
            }
            return updated // Only return new object if something changed
          })
        })
      }
    } catch (error) {
      console.error('Failed to fetch orders:', error)
    } finally {
      setLoading(false)
    }
  }

  const submitReview = async () => {
    if (!selectedOrder || rating === 0) return

    setSubmittingReview(true)
    try {
      if (typeof window === 'undefined') return
      
      const userStr = localStorage.getItem('user')
      if (!userStr) return
      
      const user = JSON.parse(userStr)
      const userId = user.id
      
      const response = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          shopId: selectedOrder.shopId,
          jobId: selectedOrder.id,
          rating,
          comment: comment.trim() || undefined,
        }),
      })

      const data = await response.json()

      if (data.success) {
        addToast('Review submitted successfully!', 'success')
        setShowRatingModal(false)
        setRating(0)
        setComment('')
        setSelectedOrder(null)
        fetchOrders() // Refresh to show review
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

  const submitRefund = async () => {
    if (!selectedOrder || !refundReason.trim()) {
      addToast('Please provide a reason for refund', 'error')
      return
    }

    setSubmittingRefund(true)
    try {
      const userStr = localStorage.getItem('user')
      if (!userStr) return
      
      const user = JSON.parse(userStr)
      const token = localStorage.getItem('token')
      
      const response = await fetch('/api/jobs/refund', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          jobId: selectedOrder.id,
          reason: refundReason.trim(),
        }),
      })

      const data = await response.json()

      if (data.message) {
        addToast(data.message, 'success') // Show the actual message from API (auto-processed or pending)
        setShowRefundModal(false)
        setRefundReason('')
        setSelectedOrder(null)
        fetchOrders() // Refresh to show refund status
      } else {
        addToast(data.error || 'Failed to submit refund request', 'error')
      }
    } catch (err) {
      console.error('Error submitting refund:', err)
      addToast('Failed to submit refund request', 'error')
    } finally {
      setSubmittingRefund(false)
    }
  }

  const canRequestRefund = (order: Order) => {
    // Cannot request refund if:
    // 1. Already requested refund
    // 2. Order is READY (already printed) or COMPLETED
    if (order.refundRequested || order.status === 'READY' || order.status === 'COMPLETED') {
      return false
    }
    
    // Can request refund if:
    // 1. In queue (PENDING/WAITING) - will be auto-processed
    // 2. PRINTING and shop is closed - needs approval
    const isInQueue = order.status === 'PENDING' || order.status === 'WAITING'
    const isPrintingWithClosedShop = order.status === 'PRINTING' && order.isShopClosed
    
    return isInQueue || isPrintingWithClosedShop
  }

  useEffect(() => {
    if (mounted) {
      fetchOrders()
      // Auto-refresh orders every 20 seconds for live status updates (only if data changes)
      const interval = setInterval(() => {
        fetchOrders()
      }, 20000)
      return () => clearInterval(interval)
    }
  }, [mounted])

  // Check for shop closures and notify users
  useEffect(() => {
    if (orders.length > 0) {
      const activeOrdersWithClosedShops = orders.filter(
        order => 
          order.isShopClosed && 
          order.status !== 'COMPLETED' && 
          order.status !== 'READY' && // Don't notify for READY orders
          !order.refundRequested
      )

      if (activeOrdersWithClosedShops.length > 0) {
        const inQueueOrders = activeOrdersWithClosedShops.filter(o => o.status === 'PENDING' || o.status === 'WAITING')
        const shopNames = activeOrdersWithClosedShops.map(o => o.shopName).join(', ')
        
        const message = activeOrdersWithClosedShops.length === 1
          ? `⚠️ The shop "${shopNames}" for your order is currently closed. ${inQueueOrders.length > 0 ? 'Orders in queue will be automatically refunded.' : 'You can request a refund if needed.'}`
          : `⚠️ ${activeOrdersWithClosedShops.length} shops with your active orders are currently closed. ${inQueueOrders.length > 0 ? 'Orders in queue will be automatically refunded.' : 'You can request refunds if needed.'}`
        
        // Show notification after a small delay so user can see the page first
        setTimeout(() => {
          if (window.confirm(message)) {
            // Scroll to first affected order
            const firstOrderElement = document.getElementById(`order-${activeOrdersWithClosedShops[0].id}`)
            if (firstOrderElement) {
              firstOrderElement.scrollIntoView({ behavior: 'smooth', block: 'center' })
            }
          }
        }, 1000)
      }
    }
  }, [orders])

  useEffect(() => {
    const _fetchOrders = async () => {
      try {
        const userData = localStorage.getItem('user')
        if (!userData) {
          setLoading(false)
          return
        }

        const user = JSON.parse(userData)
        const response = await fetch(`/api/users/${user.id}/orders`)
        
        if (response.ok) {
          const data = await response.json()
          setOrders(data.orders || [])
        }
      } catch (error) {
        console.error('Failed to fetch orders:', error)
      } finally {
        setLoading(false)
      }
    }

    if (mounted) {
      fetchOrders()
    }
  }, [mounted])

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <ToastContainer toasts={toasts} removeToast={removeToast} />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Back Button */}
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6 font-medium"
        >
          <ArrowLeft className="h-5 w-5" />
          Back to Home
        </Link>

        {/* Page Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">My Orders</h1>
          <p className="text-gray-600">Track and manage your print orders</p>
        </div>

        {/* Orders List */}
        {loading ? (
          <div className="text-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading your orders...</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-lg">
            <Printer className="h-16 w-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-900 mb-2">No Orders Yet</h3>
            <p className="text-gray-600 mb-6">Start by placing your first print order</p>
            <Link href="/shops" className="inline-block bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition">
              Find Shops
            </Link>
          </div>
        ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            // Calculate progress percentage based on status
            const getProgressPercentage = () => {
              switch (order.status) {
                case 'PENDING':
                case 'WAITING':
                  return 25
                case 'PRINTING':
                  return 60
                case 'READY':
                  return 90
                case 'COMPLETED':
                  return 100
                default:
                  return 0
              }
            }

            const progressPercentage = getProgressPercentage()
            const progressColor =
              order.status === 'COMPLETED'
                ? 'bg-green-500'
                : order.status === 'READY'
                ? 'bg-purple-500'
                : order.status === 'PRINTING'
                ? 'bg-blue-500'
                : 'bg-yellow-500'

            return (
              <div
                key={order.id}
                id={`order-${order.id}`}
                className="bg-white rounded-xl shadow-sm border border-gray-200 p-5"
              >
                {/* Order Header */}
                <div className="flex justify-between items-start mb-3">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-gray-900 mb-1">{order.fileName}</h3>
                    <p className="text-sm text-gray-600">Order {order.orderId}</p>
                  </div>

                  <div className="text-right ml-4">
                    <p className="text-xl font-bold text-gray-900">₹{order.totalAmount.toFixed(2)}</p>
                  </div>
                </div>

                {/* Quick Info */}
                <div className="flex items-center gap-4 text-sm text-gray-600 mb-3">
                  <span>
                    {order.pages} pages × {order.copies} copies
                  </span>
                  <span>•</span>
                  <span>{order.paperSize}</span>
                  <span>•</span>
                  <span>{order.colorType}</span>
                  {(order.status === 'PENDING' || order.status === 'WAITING' || order.status === 'PRINTING') &&
                    order.queuePosition && (
                      <>
                        <span>•</span>
                        <span className="text-blue-600 font-medium">Queue #{order.queuePosition}</span>
                      </>
                    )}
                </div>

                {/* Status Timeline Nodes */}
                <div className="mb-3">
                  <div className="flex items-center justify-between relative">
                    {/* Connecting Line */}
                    <div className="absolute top-3 left-0 right-0 h-0.5 bg-gray-200 z-0"></div>
                    
                    {/* Pending/Waiting Node */}
                    <div className="flex flex-col items-center z-10 flex-1">
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
                        order.status === 'PENDING' || order.status === 'WAITING' || order.status === 'PRINTING' || order.status === 'READY' || order.status === 'COMPLETED'
                          ? 'bg-yellow-500 ring-4 ring-yellow-100'
                          : 'bg-gray-300'
                      }`}>
                        {(order.status === 'PENDING' || order.status === 'WAITING' || order.status === 'PRINTING' || order.status === 'READY' || order.status === 'COMPLETED') && (
                          <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                        )}
                      </div>
                      <span className="text-xs mt-1 text-gray-600">Placed</span>
                    </div>
                    
                    {/* Printing Node */}
                    <div className="flex flex-col items-center z-10 flex-1">
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
                        order.status === 'PRINTING' || order.status === 'READY' || order.status === 'COMPLETED'
                          ? 'bg-blue-500 ring-4 ring-blue-100'
                          : 'bg-gray-300'
                      }`}>
                        {(order.status === 'PRINTING' || order.status === 'READY' || order.status === 'COMPLETED') && (
                          <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                        )}
                      </div>
                      <span className="text-xs mt-1 text-gray-600">Printing</span>
                    </div>
                    
                    {/* Ready Node */}
                    <div className="flex flex-col items-center z-10 flex-1">
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
                        order.status === 'READY' || order.status === 'COMPLETED'
                          ? 'bg-purple-500 ring-4 ring-purple-100'
                          : 'bg-gray-300'
                      }`}>
                        {(order.status === 'READY' || order.status === 'COMPLETED') && (
                          <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                        )}
                      </div>
                      <span className="text-xs mt-1 text-gray-600">Ready</span>
                    </div>
                    
                    {/* Completed Node */}
                    <div className="flex flex-col items-center z-10 flex-1">
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
                        order.status === 'COMPLETED'
                          ? 'bg-green-500 ring-4 ring-green-100'
                          : 'bg-gray-300'
                      }`}>
                        {order.status === 'COMPLETED' && (
                          <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                        )}
                      </div>
                      <span className="text-xs mt-1 text-gray-600">Completed</span>
                    </div>
                  </div>
                </div>

                {/* Shop Name */}
                <p className="text-sm text-gray-600 mb-2">
                  <span className="font-medium">Shop:</span> {order.shopName}
                </p>

                {/* Quick Status Info */}
                {order.status === 'READY' && order.otp && (
                  <div className="bg-gradient-to-r from-purple-50 to-purple-100 border-2 border-purple-300 rounded-xl p-4 mt-3">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm font-bold text-purple-900">🎉 Ready for Pickup!</p>
                      {order.isShopClosed && (
                        <span className="text-xs bg-red-500 text-white px-2 py-1 rounded-full">Shop Closed</span>
                      )}
                    </div>
                    <p className="text-xs text-purple-700 mb-3">Show this OTP at the shop:</p>
                    <div className="flex justify-center gap-2 mb-2">
                      {order.otp.split('').map((digit, idx) => (
                        <div
                          key={idx}
                          className="w-12 h-14 bg-white border-2 border-purple-400 rounded-lg flex items-center justify-center shadow-sm"
                        >
                          <span className="text-2xl font-bold text-purple-900">{digit}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {order.isShopClosed && order.status !== 'COMPLETED' && order.status !== 'READY' && order.status !== 'PRINTING' && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-3 mt-3">
                    <p className="text-sm font-semibold text-red-900 mb-1">⚠️ Shop Closed</p>
                    <p className="text-xs text-red-700">The shop is currently closed. You can request a refund.</p>
                  </div>
                )}

                {order.refundRequested && order.status !== 'READY' && order.status !== 'COMPLETED' && (
                  <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 mt-3">
                    <p className="text-sm font-semibold text-orange-900 mb-1">🔄 Refund Requested</p>
                    <p className="text-xs text-orange-700">Status: {order.refundStatus}</p>
                  </div>
                )}

                {(order.status === 'PENDING' || order.status === 'WAITING' || order.status === 'PRINTING') &&
                  order.estimatedMinutes && !order.isShopClosed && (
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mt-3">
                      <p className="text-xs text-blue-700">
                        ⏱️ Est. time:{' '}
                        <span className="font-semibold">
                          {order.estimatedMinutes < 60
                            ? `${order.estimatedMinutes} min`
                            : `${Math.floor(order.estimatedMinutes / 60)}h ${order.estimatedMinutes % 60}m`}
                        </span>
                      </p>
                    </div>
                  )}

                {/* Action Buttons */}
                <div className="flex gap-2 mt-4">
                  {/* Primary Action Button - Changes based on status */}
                  {order.status === 'READY' && !order.isShopClosed ? (
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${order.shopLatitude},${order.shopLongitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 text-center bg-purple-600 text-white px-4 py-2.5 rounded-lg hover:bg-purple-700 transition text-sm font-semibold shadow-sm"
                    >
                      📍 Get Directions
                    </a>
                  ) : order.status === 'COMPLETED' && !order.hasReview ? (
                    <button
                      onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        setSelectedOrder(order)
                        setShowRatingModal(true)
                      }}
                      className="flex-1 bg-yellow-500 text-white px-4 py-2.5 rounded-lg hover:bg-yellow-600 transition text-sm font-semibold shadow-sm"
                    >
                      ⭐ Rate Order
                    </button>
                  ) : canRequestRefund(order) ? (
                    <button
                      onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        setSelectedOrder(order)
                        setShowRefundModal(true)
                      }}
                      className="flex-1 bg-red-500 text-white px-4 py-2.5 rounded-lg hover:bg-red-600 transition text-sm font-semibold shadow-sm"
                    >
                      💰 Request Refund
                    </button>
                  ) : (
                    <Link
                      href={`/orders/${order.id}`}
                      className="flex-1 text-center bg-blue-600 text-white px-4 py-2.5 rounded-lg hover:bg-blue-700 transition text-sm font-semibold shadow-sm"
                    >
                      View Details
                    </Link>
                  )}
                  
                  {/* Secondary Actions */}
                  {order.status === 'COMPLETED' && order.hasReview && (
                    <div className="flex-1 bg-green-50 border-2 border-green-200 px-4 py-2.5 rounded-lg text-sm font-semibold text-green-700 flex items-center justify-center gap-1">
                      <span>✓ Reviewed</span>
                      <span className="text-yellow-500">{order.reviewRating}⭐</span>
                    </div>
                  )}
                  
                  {/* Show Details button only for READY orders */}
                  {order.status === 'READY' && !order.isShopClosed && (
                    <Link
                      href={`/orders/${order.id}`}
                      className="px-4 py-2.5 border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition text-sm font-medium"
                    >
                      Details
                    </Link>
                  )}
                </div>
              </div>
            )
          })}
        </div>
        )}
{/* 
        {orders.length === 0 && !loading && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-12 text-center">
            <div className="bg-gray-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4">
              <Printer className="h-10 w-10 text-gray-400" />
            </div>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">No orders yet</h3>
            <p className="text-gray-600 mb-6">Start by finding a print shop near you</p>
            <Link
              href="/shops"
              className="inline-block px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition"
            >
              Find Shops
            </Link>
          </div>
        )} */}
      </div>

      {/* Rating Modal */}
      {showRatingModal && selectedOrder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6">
            <h3 className="text-xl font-bold text-gray-900 mb-2">Rate Your Experience</h3>
            <p className="text-sm text-gray-600 mb-4">Order: {selectedOrder.fileName}</p>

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
                onClick={() => {
                  setShowRatingModal(false)
                  setRating(0)
                  setComment('')
                  setSelectedOrder(null)
                }}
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

      {/* Refund Modal */}
      {showRefundModal && selectedOrder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6">
            <h3 className="text-xl font-bold text-gray-900 mb-2">Request Refund</h3>
            <p className="text-sm text-gray-600 mb-4">Order: {selectedOrder.fileName}</p>

            {selectedOrder.isShopClosed && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4">
                <p className="text-sm text-red-700">⚠️ Shop is currently closed</p>
              </div>
            )}

            {/* Refund Reason */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Reason for refund <span className="text-red-500">*</span>
              </label>
              <textarea
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="Please explain why you want a refund..."
                rows={4}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent"
              />
            </div>

            {/* Buttons */}
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowRefundModal(false)
                  setRefundReason('')
                  setSelectedOrder(null)
                }}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={submitRefund}
                disabled={!refundReason.trim() || submittingRefund}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                {submittingRefund ? 'Submitting...' : 'Submit Request'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
