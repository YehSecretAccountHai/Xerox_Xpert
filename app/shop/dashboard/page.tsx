'use client'

import { useState, useEffect } from 'react'
import { Printer, Package, Clock, DollarSign, TrendingUp, Calendar, CreditCard, Settings as SettingsIcon } from 'lucide-react'
import ShopHeartbeat from '@/components/ShopHeartbeat'
import { useToast, ToastContainer } from '@/components/Toast'

interface Order {
  id: string
  customerName: string
  fileName: string
  pageCount: number
  copies: number
  paperSize: string
  colorType: string
  totalAmount: number
  status: 'WAITING' | 'PRINTING' | 'READY' | 'COMPLETED'
  queuePosition: number
  createdAt: string
}

export default function ShopDashboard() {
  const [activeTab, setActiveTab] = useState<'queue' | 'earnings' | 'completed' | 'settings'>('earnings')
  const [shopStatus, setShopStatus] = useState<'open' | 'closing' | 'closed'>('open')
  const [shopName, setShopName] = useState('Loading...')
  const [shopId, setShopId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [queueOrders, setQueueOrders] = useState<any[]>([])
  const [completedOrders, setCompletedOrders] = useState<any[]>([])
  const [queueInitialized, setQueueInitialized] = useState(false)
  const [completedInitialized, setCompletedInitialized] = useState(false)
  const [loadingQueue, setLoadingQueue] = useState(false)
  const [liveUpdates, setLiveUpdates] = useState(false)
  const [verifyingOTP, setVerifyingOTP] = useState<string | null>(null)
  const [otpInput, setOtpInput] = useState('')
  const { toasts, addToast, removeToast } = useToast()
  const [stats, setStats] = useState({
    todayOrders: 0,
    inQueue: 0,
    todayEarnings: 0,
    thisWeek: 0,
    thisMonth: 0,
    pendingPayout: 0,
  })

  useEffect(() => {
    fetchDashboardData()
    // Soft auto-refresh every 20s to keep stats current without user action
    const interval = setInterval(() => {
      fetchDashboardData()
    }, 20000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    if (activeTab === 'queue') {
      fetchQueueOrders(true)
      if (liveUpdates) {
        const interval = setInterval(() => {
          fetchQueueOrders()
        }, 8000)
        return () => clearInterval(interval)
      }
    } else if (activeTab === 'completed') {
      fetchCompletedOrders(true)
      if (liveUpdates) {
        const interval = setInterval(() => {
          fetchCompletedOrders()
        }, 12000)
        return () => clearInterval(interval)
      }
    }
  }, [activeTab, liveUpdates])

  // Merge helper to avoid rerenders when nothing changed
  const mergeOrders = (prev: any[], next: any[]) => {
    if (prev.length === 0) return next

    const prevIds = new Set(prev.map(o => o.id))
    const nextIds = new Set(next.map(o => o.id))

    // If additions/removals, return next outright
    if (prev.length !== next.length || prev.some(o => !nextIds.has(o.id)) || next.some(o => !prevIds.has(o.id))) {
      return next
    }

    const prevMap = prev.reduce((acc: Record<string, any>, o: any) => {
      acc[o.id] = o
      return acc
    }, {})

    let changed = false
    const merged = next.map((o: any) => {
      const old = prevMap[o.id]
      if (!old) {
        changed = true
        return o
      }
      if (
        old.status === o.status &&
        old.queuePosition === o.queuePosition &&
        old.estimatedMinutes === o.estimatedMinutes
      ) {
        return old
      }
      changed = true
      return o
    })

    return changed ? merged : prev
  }

  const fetchDashboardData = async () => {
    try {
      const token = localStorage.getItem('token')
      if (!token) {
        window.location.href = '/shop/login'
        return
      }

      const response = await fetch('/api/shop/stats', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      })

      if (!response.ok) {
        throw new Error('Failed to fetch dashboard data')
      }

      const data = await response.json()
      
      if (data.shop) {
        setShopName(data.shop.name)
        setShopId(data.shop.id)
        // Determine status from isActive and isClosing flags
        if (data.shop.isClosing) {
          setShopStatus('closing')
        } else if (!data.shop.isActive) {
          setShopStatus('closed')
        } else {
          setShopStatus('open')
        }
      }
      
      if (data.stats) {
        setStats(data.stats)
        // If in closing mode and queue is empty, show notification that shop can now close
        if (data.shop?.isClosing && data.stats.inQueue === 0) {
          setTimeout(() => {
            addToast('✓ All orders completed! Your shop can now be fully closed.', 'success')
          }, 500)
        }
      }
      
      setLoading(false)
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error)
      setLoading(false)
    }
  }

  const fetchQueueOrders = async (showSpinner = false) => {
    try {
      if (showSpinner || !queueInitialized) setLoadingQueue(true)
      const token = localStorage.getItem('token')
      if (!token) return

      const response = await fetch('/api/shop/orders?status=queue', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      })

      if (response.ok) {
        const data = await response.json()
        const nextOrders = data.orders || []
        setQueueOrders(prev => mergeOrders(prev, nextOrders))
        setQueueInitialized(true)
      }
    } catch (error) {
      console.error('Failed to fetch queue:', error)
    } finally {
      setLoadingQueue(false)
    }
  }

  const fetchCompletedOrders = async (showSpinner = false) => {
    try {
      if (showSpinner || !completedInitialized) setLoadingQueue(true)
      const token = localStorage.getItem('token')
      if (!token) return

      const response = await fetch('/api/shop/orders?status=READY', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      })

      if (response.ok) {
        const data = await response.json()
        const nextOrders = data.orders || []
        setCompletedOrders(prev => mergeOrders(prev, nextOrders))
        setCompletedInitialized(true)
      }
    } catch (error) {
      console.error('Failed to fetch completed orders:', error)
    } finally {
      setLoadingQueue(false)
    }
  }

  const updateOrderStatus = async (orderId: string, newStatus: string, order?: any) => {
    try {
      // If starting to print, open the document first
      if (newStatus === 'PRINTING' && order?.fileUrl) {
        const printWindow = window.open(order.fileUrl, '_blank')
        if (printWindow) {
          printWindow.onload = () => {
            printWindow.print()
          }
        }
      }

      const token = localStorage.getItem('token')
      if (!token) return

      const response = await fetch(`/api/shop/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: newStatus }),
      })

      if (response.ok) {
        // Refresh both lists
        await fetchQueueOrders()
        await fetchCompletedOrders()
        await fetchDashboardData()
      } else {
        console.error('Failed to update order status')
      }
    } catch (error) {
      console.error('Failed to update order status:', error)
    }
  }

  const verifyPickupOTP = async (orderId: string, pickupCode: string) => {
    try {
      const token = localStorage.getItem('token')
      if (!token) return

      // Find the order to get shopId
      const order = completedOrders.find(o => o.id === orderId)
      if (!order) return

      const response = await fetch('/api/shop/verify-pickup', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          shopId: order.shopId,
          pickupCode 
        }),
      })

      if (response.ok) {
        addToast('Order pickup verified successfully!', 'success')
        setVerifyingOTP(null)
        setOtpInput('')
        await fetchCompletedOrders()
        await fetchDashboardData()
      } else {
        const data = await response.json()
        addToast(data.error || 'Invalid OTP', 'error')
      }
    } catch (error) {
      console.error('Failed to verify OTP:', error)
      addToast('Failed to verify OTP', 'error')
    }
  }

  const toggleShopStatus = async () => {
    try {
      const token = localStorage.getItem('token')
      if (!token || !shopId) return
      
      const newStatus = shopStatus === 'open' || shopStatus === 'closing' ? 'closed' : 'open'
      
      const response = await fetch('/api/shop/status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          shopId: shopId,
          isActive: newStatus === 'open',
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        // Show error message to user
        addToast(data.error || 'Failed to update shop status', 'error')
        return
      }

      // Update status based on server-evaluated flags
      if (data.shop.isClosing) {
        setShopStatus('closing')
        addToast('Shop set to closing mode. No new orders will be accepted. Finish current orders and toggle again to fully close.', 'info')
      } else if (!data.shop.isActive) {
        setShopStatus('closed')
        addToast('Shop is now closed.', 'info')
      } else {
        setShopStatus('open')
        addToast('Shop is now open.', 'success')
      }
    } catch (error) {
      console.error('Error updating shop status:', error)
      addToast('Failed to update shop status', 'error')
    }
  }

  return (
    <>
      {shopId && <ShopHeartbeat shopId={shopId} />}
      <ToastContainer toasts={toasts} removeToast={removeToast} />
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className="bg-gray-100 p-2 rounded-lg">
                <Printer className="h-7 w-7 text-gray-700" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">{loading ? 'Loading...' : shopName}</h1>
                <button
                  onClick={toggleShopStatus}
                  className={`text-sm font-medium ${
                    shopStatus === 'open'
                      ? 'text-green-600'
                      : shopStatus === 'closing'
                      ? 'text-amber-600'
                      : 'text-red-600'
                  }`}
                >
                  {shopStatus === 'open' ? 'Open' : shopStatus === 'closing' ? 'Closing' : 'Closed'}
                </button>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <button className="p-2 hover:bg-gray-100 rounded-lg transition">
                <SettingsIcon className="h-5 w-5 text-gray-600" />
              </button>
              <button 
                onClick={() => {
                  localStorage.removeItem('token')
                  localStorage.removeItem('user')
                  window.location.href = '/shop/login'
                }}
                className="p-2 hover:bg-gray-100 rounded-lg transition"
                title="Logout"
              >
                <svg className="h-5 w-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Closing Mode Banner */}
        {shopStatus === 'closing' && (
          <div className="mb-6 bg-amber-50 border-2 border-amber-300 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <div className="text-2xl">⏳</div>
              <div className="flex-1">
                <h3 className="font-semibold text-amber-900 mb-1">Shop in Closing Mode</h3>
                <p className="text-sm text-amber-800 mb-2">
                  Your shop is finishing current orders. No new orders will be accepted.
                </p>
                <p className="text-sm text-amber-700">
                  <strong>Queue: {stats.inQueue} orders</strong>
                  {stats.inQueue === 0 ? (
                    <span className="ml-2 text-green-700">✓ All orders complete! You can now fully close the shop.</span>
                  ) : (
                    <span className="ml-2">| Finish all orders to fully close</span>
                  )}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Top Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
            <div className="flex justify-between items-start mb-2">
              <div>
                <p className="text-sm text-gray-600 mb-1">Today's Orders</p>
                <p className="text-4xl font-bold text-gray-900">{stats.todayOrders}</p>
              </div>
              <div className="bg-blue-50 p-3 rounded-xl">
                <Package className="h-6 w-6 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
            <div className="flex justify-between items-start mb-2">
              <div>
                <p className="text-sm text-gray-600 mb-1">In Queue</p>
                <p className="text-4xl font-bold text-gray-900">{stats.inQueue}</p>
              </div>
              <div className="bg-orange-50 p-3 rounded-xl">
                <Clock className="h-6 w-6 text-orange-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
            <div className="flex justify-between items-start mb-2">
              <div>
                <p className="text-sm text-gray-600 mb-1">Today's Earnings</p>
                <p className="text-4xl font-bold text-gray-900">₹{stats.todayEarnings}</p>
              </div>
              <div className="bg-green-50 p-3 rounded-xl">
                <DollarSign className="h-6 w-6 text-green-600" />
              </div>
            </div>
          </div>
        </div>

        {/* Tabs & Controls */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-8">
          <div className="flex gap-4">
          <button
            onClick={() => setActiveTab('queue')}
            className={`flex items-center gap-2 px-6 py-3 rounded-xl font-medium transition ${
              activeTab === 'queue'
                ? 'bg-gray-900 text-white shadow-lg'
                : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200'
            }`}
          >
            <Clock className="h-5 w-5" />
            Order Queue
          </button>
          <button
            onClick={() => setActiveTab('completed')}
            className={`flex items-center gap-2 px-6 py-3 rounded-xl font-medium transition ${
              activeTab === 'completed'
                ? 'bg-gray-900 text-white shadow-lg'
                : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200'
            }`}
          >
            <Package className="h-5 w-5" />
            Completed
          </button>
          <button
            onClick={() => setActiveTab('earnings')}
            className={`flex items-center gap-2 px-6 py-3 rounded-xl font-medium transition ${
              activeTab === 'earnings'
                ? 'bg-gray-900 text-white shadow-lg'
                : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200'
            }`}
          >
            <TrendingUp className="h-5 w-5" />
            Earnings
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`flex items-center gap-2 px-6 py-3 rounded-xl font-medium transition ${
              activeTab === 'settings'
                ? 'bg-gray-900 text-white shadow-lg'
                : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200'
            }`}
          >
            <SettingsIcon className="h-5 w-5" />
            Settings
          </button>
          </div>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-gray-700 select-none">
              <input
                type="checkbox"
                checked={liveUpdates}
                onChange={(e) => setLiveUpdates(e.target.checked)}
                className="w-4 h-4 text-blue-600"
              />
              Live updates
            </label>
            <button
              onClick={() => {
                if (activeTab === 'queue') {
                  fetchQueueOrders(true)
                } else if (activeTab === 'completed') {
                  fetchCompletedOrders(true)
                } else {
                  fetchDashboardData()
                }
              }}
              className="flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Refresh
            </button>
          </div>
        </div>

        {/* Earnings Overview */}
        {activeTab === 'earnings' && (
          <div>
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Earnings Overview</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* Today's Earnings */}
              <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
                <div className="flex justify-between items-start mb-4">
                  <p className="text-sm font-medium text-gray-600">Today's Earnings</p>
                  <div className="bg-green-50 p-2 rounded-lg">
                    <DollarSign className="h-5 w-5 text-green-600" />
                  </div>
                </div>
                <p className="text-3xl font-bold text-gray-900">₹{stats.todayEarnings.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
              </div>

              {/* This Week */}
              <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
                <div className="flex justify-between items-start mb-4">
                  <p className="text-sm font-medium text-gray-600">This Week</p>
                  <div className="bg-blue-50 p-2 rounded-lg">
                    <Calendar className="h-5 w-5 text-blue-600" />
                  </div>
                </div>
                <p className="text-3xl font-bold text-gray-900">₹{stats.thisWeek.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
              </div>

              {/* This Month */}
              <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
                <div className="flex justify-between items-start mb-4">
                  <p className="text-sm font-medium text-gray-600">This Month</p>
                  <div className="bg-purple-50 p-2 rounded-lg">
                    <Calendar className="h-5 w-5 text-purple-600" />
                  </div>
                </div>
                <p className="text-3xl font-bold text-gray-900">₹{stats.thisMonth.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
              </div>

              {/* Pending Payout */}
              <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
                <div className="flex justify-between items-start mb-4">
                  <p className="text-sm font-medium text-gray-600">Pending Payout</p>
                  <div className="bg-red-50 p-2 rounded-lg">
                    <CreditCard className="h-5 w-5 text-red-600" />
                  </div>
                </div>
                <p className="text-3xl font-bold text-gray-900">₹{stats.pendingPayout.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
              </div>
            </div>
          </div>
        )}

        {/* Order Queue */}
        {activeTab === 'queue' && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8">
            {loadingQueue ? (
              <div className="text-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                <p className="text-gray-600">Loading queue...</p>
              </div>
            ) : queueOrders.length === 0 ? (
              <div className="text-center py-12">
                <Package className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-gray-900 mb-2">No orders in queue</h3>
                <p className="text-gray-600">New orders will appear here</p>
              </div>
            ) : (
              <div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">Active Orders</h3>
                <p className="text-sm text-gray-600 mb-6">Orders are processed in First-In-First-Out order</p>
                <div className="space-y-4">
                  {queueOrders.map((order, index) => {
                    // Find first PENDING or PRINTING order
                    const firstPendingIndex = queueOrders.findIndex(o => o.status === 'PENDING')
                    const firstPrintingIndex = queueOrders.findIndex(o => o.status === 'PRINTING')
                    const canProcess = (order.status === 'PENDING' && index === firstPendingIndex) ||
                                      (order.status === 'PRINTING' && index === firstPrintingIndex)
                    
                    return (
                    <div key={order.id} className={`border rounded-lg p-6 ${
                      canProcess ? 'border-blue-300 bg-blue-50/50' : 'border-gray-200 bg-white'
                    }`}>
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-sm font-medium text-gray-500">#{index + 1}</span>
                            <h4 className="font-semibold text-gray-900">{order.user?.name || 'Customer'}</h4>
                          </div>
                          <p className="text-sm text-gray-600 mb-1">{order.fileName}</p>
                          <p className="text-xs text-gray-500">Order: <span className="font-mono font-semibold">#ORD{order.id.slice(0, 8)}</span></p>
                          <p className="text-xs text-gray-500">Customer: {order.user?.phone || 'N/A'}</p>
                          <p className="text-xs text-gray-500">Order Time: {new Date(order.createdAt).toLocaleTimeString()}</p>
                        </div>
                        <span className={`px-3 py-1 rounded-full text-sm font-semibold ${
                          order.status === 'PENDING' ? 'bg-yellow-100 text-yellow-700' :
                          order.status === 'WAITING' ? 'bg-blue-100 text-blue-700' :
                          'bg-purple-100 text-purple-700'
                        }`}>
                          {order.status}
                        </span>
                      </div>
                      
                      {/* Complete Print Specifications */}
                      <div className="bg-gray-50 rounded-lg p-4 mb-4">
                        <h5 className="text-sm font-semibold text-gray-700 mb-3">📋 Print Specifications</h5>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                          <div>
                            <p className="text-gray-500 text-xs">Pages</p>
                            <p className="font-medium text-gray-900">
                              {(() => {
                                const pageRange = order.config.pageRange
                                if (!pageRange || pageRange === 'all' || pageRange === '') {
                                  return `${order.pageCount} pages`
                                }
                                // Calculate from page range
                                let totalPages = 0
                                const ranges = pageRange.split(',')
                                for (const range of ranges) {
                                  if (range.includes('-')) {
                                    const [start, end] = range.split('-').map((n: string) => parseInt(n.trim()))
                                    if (!isNaN(start) && !isNaN(end)) {
                                      totalPages += (end - start + 1)
                                    }
                                  } else {
                                    const page = parseInt(range.trim())
                                    if (!isNaN(page)) {
                                      totalPages += 1
                                    }
                                  }
                                }
                                return `${totalPages || order.pageCount} pages`
                              })()}
                            </p>
                          </div>
                          <div>
                            <p className="text-gray-500 text-xs">Copies</p>
                            <p className="font-medium text-gray-900">{order.config.copies || 1} copies</p>
                          </div>
                          <div>
                            <p className="text-gray-500 text-xs">Paper Size</p>
                            <p className="font-medium text-gray-900">{order.config.paperSize || 'A4'}</p>
                          </div>
                          <div>
                            <p className="text-gray-500 text-xs">Print Type</p>
                            <p className="font-medium text-gray-900">
                              {order.config.colorType === 'BW' ? '⚫ Black & White' : '🎨 Color'}
                            </p>
                          </div>
                          <div>
                            <p className="text-gray-500 text-xs">Sides</p>
                            <p className="font-medium text-gray-900">
                              {order.config.doubleSided ? '📄 Double-sided' : '📄 Single-sided'}
                            </p>
                          </div>
                          <div>
                            <p className="text-gray-500 text-xs">Orientation</p>
                            <p className="font-medium text-gray-900 capitalize">
                              {order.config.orientation || 'Portrait'}
                            </p>
                          </div>
                          {order.config.binding && (
                            <div>
                              <p className="text-gray-500 text-xs">Binding</p>
                              <p className="font-medium text-green-600">✓ Yes (+₹20)</p>
                            </div>
                          )}
                          {order.config.stapling && (
                            <div>
                              <p className="text-gray-500 text-xs">Stapling</p>
                              <p className="font-medium text-green-600">✓ Yes (+₹5)</p>
                            </div>
                          )}
                          {order.config.pageRange && order.config.pageRange !== 'all' && (
                            <div className="col-span-2">
                              <p className="text-gray-500 text-xs">Page Range</p>
                              <p className="font-medium text-gray-900">{order.config.pageRange}</p>
                              {(() => {
                                // Check if range exceeds actual pages
                                const ranges = order.config.pageRange.split(',')
                                let exceedsPages = false
                                for (const range of ranges) {
                                  if (range.includes('-')) {
                                    const [start, end] = range.split('-').map((n: string) => parseInt(n.trim()))
                                    if (end > order.pageCount) exceedsPages = true
                                  } else {
                                    const page = parseInt(range.trim())
                                    if (page > order.pageCount) exceedsPages = true
                                  }
                                }
                                if (exceedsPages) {
                                  return (
                                    <p className="text-xs text-orange-600 mt-1">
                                      ⚠️ PDF only has {order.pageCount} pages
                                    </p>
                                  )
                                }
                              })()}
                            </div>
                          )}
                        </div>
                        
                        {/* Total Pages Calculation */}
                        <div className="mt-3 pt-3 border-t border-gray-200 flex justify-between items-center">
                          <span className="text-sm text-gray-600">Total Pages to Print:</span>
                          <span className="text-lg font-bold text-blue-600">
                            {(() => {
                              const pageRange = order.config.pageRange
                              let pages = order.pageCount
                              if (pageRange && pageRange !== 'all' && pageRange !== '') {
                                let totalPages = 0
                                const ranges = pageRange.split(',')
                                for (const range of ranges) {
                                  if (range.includes('-')) {
                                    const [start, end] = range.split('-').map((n: string) => parseInt(n.trim()))
                                    if (!isNaN(start) && !isNaN(end)) {
                                      // Cap at actual PDF page count
                                      const cappedEnd = Math.min(end, order.pageCount)
                                      const cappedStart = Math.min(start, order.pageCount)
                                      if (cappedStart <= order.pageCount) {
                                        totalPages += Math.max(0, cappedEnd - cappedStart + 1)
                                      }
                                    }
                                  } else {
                                    const page = parseInt(range.trim())
                                    if (!isNaN(page) && page <= order.pageCount) {
                                      totalPages += 1
                                    }
                                  }
                                }
                                pages = Math.min(totalPages || order.pageCount, order.pageCount)
                              }
                              return pages * (order.config.copies || 1)
                            })()} pages
                          </span>
                        </div>
                      </div>
                      
                      {/* Amount */}
                      <div className="bg-gradient-to-r from-green-50 to-blue-50 rounded-lg p-3 mb-4">
                        <div className="flex justify-between items-center">
                          <span className="text-sm font-medium text-gray-700">Total Amount</span>
                          <span className="text-2xl font-bold text-green-600">₹{order.totalAmount.toFixed(2)}</span>
                        </div>
                      </div>
                      <div className="flex gap-2 pt-4 border-t border-gray-200">
                        {order.status === 'PENDING' && (
                          <button
                            onClick={() => updateOrderStatus(order.id, 'PRINTING', order)}
                            disabled={!canProcess}
                            className={`flex-1 px-4 py-2 rounded-lg transition font-medium ${
                              canProcess
                                ? 'bg-blue-600 text-white hover:bg-blue-700'
                                : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                            }`}
                            title={!canProcess ? 'Complete previous orders first' : 'Opens document in print dialog'}
                          >
                            {canProcess ? '🖨️ Start Printing' : '⏳ Waiting in Queue'}
                          </button>
                        )}
                        {order.status === 'PRINTING' && (
                          <button
                            onClick={() => updateOrderStatus(order.id, 'READY')}
                            disabled={!canProcess}
                            className={`flex-1 px-4 py-2 rounded-lg transition font-medium ${
                              canProcess
                                ? 'bg-green-600 text-white hover:bg-green-700'
                                : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                            }`}
                          >
                            ✓ Mark as Ready
                          </button>
                        )}
                      </div>
                      {!canProcess && (order.status === 'PENDING' || order.status === 'PRINTING') && (
                        <p className="text-xs text-gray-500 mt-2 text-center">⏳ This order will be available after completing previous orders</p>
                      )}
                    </div>
                  )})}  
                </div>
              </div>
            )}
          </div>
        )}

        {/* Completed Orders - Ready for Pickup */}
        {activeTab === 'completed' && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8">
            {loadingQueue ? (
              <div className="text-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                <p className="text-gray-600">Loading completed orders...</p>
              </div>
            ) : completedOrders.length === 0 ? (
              <div className="text-center py-12">
                <Package className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-gray-900 mb-2">No orders ready for pickup</h3>
                <p className="text-gray-600">Completed orders will appear here</p>
              </div>
            ) : (
              <div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">Ready for Pickup</h3>
                <p className="text-sm text-gray-600 mb-6">Verify customer OTP to complete pickup</p>
                <div className="space-y-4">
                  {completedOrders.map((order) => (
                    <div key={order.id} className="border border-green-200 bg-green-50/30 rounded-lg p-6">
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <h4 className="font-semibold text-gray-900 mb-1">{order.user?.name || 'Customer'}</h4>
                          <p className="text-sm text-gray-600 mb-1">{order.fileName}</p>
                          <p className="text-xs text-gray-500">Order: <span className="font-mono font-semibold">#ORD{order.id.slice(0, 8)}</span></p>
                          <p className="text-xs text-gray-500">Customer: {order.user?.phone || 'N/A'}</p>
                          <p className="text-xs text-gray-500 mt-1">Ready at: {new Date(order.completedAt || order.updatedAt).toLocaleString()}</p>
                        </div>
                        <span className="px-3 py-1 rounded-full text-sm font-semibold bg-green-100 text-green-700">
                          READY FOR PICKUP
                        </span>
                      </div>
                      
                      {/* Complete Print Specifications */}
                      <div className="bg-white rounded-lg p-4 mb-4 border border-gray-200">
                        <h5 className="text-sm font-semibold text-gray-700 mb-3">📋 Print Specifications</h5>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                          <div>
                            <p className="text-gray-500 text-xs">Pages</p>
                            <p className="font-medium text-gray-900">
                              {(() => {
                                const pageRange = order.config.pageRange
                                if (!pageRange || pageRange === 'all' || pageRange === '') {
                                  return `${order.pageCount} pages`
                                }
                                let totalPages = 0
                                const ranges = pageRange.split(',')
                                for (const range of ranges) {
                                  if (range.includes('-')) {
                                    const [start, end] = range.split('-').map((n: string) => parseInt(n.trim()))
                                    if (!isNaN(start) && !isNaN(end)) {
                                      totalPages += (end - start + 1)
                                    }
                                  } else {
                                    const page = parseInt(range.trim())
                                    if (!isNaN(page)) {
                                      totalPages += 1
                                    }
                                  }
                                }
                                return `${totalPages || order.pageCount} pages`
                              })()}
                            </p>
                          </div>
                          <div>
                            <p className="text-gray-500 text-xs">Copies</p>
                            <p className="font-medium text-gray-900">{order.config.copies || 1} copies</p>
                          </div>
                          <div>
                            <p className="text-gray-500 text-xs">Paper Size</p>
                            <p className="font-medium text-gray-900">{order.config.paperSize || 'A4'}</p>
                          </div>
                          <div>
                            <p className="text-gray-500 text-xs">Print Type</p>
                            <p className="font-medium text-gray-900">
                              {order.config.colorType === 'BW' ? '⚫ Black & White' : '🎨 Color'}
                            </p>
                          </div>
                          <div>
                            <p className="text-gray-500 text-xs">Sides</p>
                            <p className="font-medium text-gray-900">
                              {order.config.doubleSided ? '📄 Double-sided' : '📄 Single-sided'}
                            </p>
                          </div>
                          <div>
                            <p className="text-gray-500 text-xs">Orientation</p>
                            <p className="font-medium text-gray-900 capitalize">
                              {order.config.orientation || 'Portrait'}
                            </p>
                          </div>
                          {order.config.binding && (
                            <div>
                              <p className="text-gray-500 text-xs">Binding</p>
                              <p className="font-medium text-green-600">✓ Yes</p>
                            </div>
                          )}
                          {order.config.stapling && (
                            <div>
                              <p className="text-gray-500 text-xs">Stapling</p>
                              <p className="font-medium text-green-600">✓ Yes</p>
                            </div>
                          )}
                        </div>
                        
                        <div className="mt-3 pt-3 border-t border-gray-200 flex justify-between items-center">
                          <span className="text-sm font-medium text-gray-700">Total Amount</span>
                          <span className="text-xl font-bold text-green-600">₹{order.totalAmount.toFixed(2)}</span>
                        </div>
                      </div>
                      
                      {verifyingOTP === order.id ? (
                        <div className="pt-4 border-t border-gray-200">
                          <div className="bg-white rounded-lg p-4 border-2 border-blue-300">
                            <p className="text-sm font-medium text-gray-900 mb-3">Enter Customer's OTP to verify pickup:</p>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={otpInput}
                                onChange={(e) => setOtpInput(e.target.value.toUpperCase())}
                                placeholder="Enter 6-digit OTP"
                                maxLength={6}
                                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 uppercase"
                                autoFocus
                              />
                              <button
                                onClick={() => verifyPickupOTP(order.id, otpInput)}
                                disabled={otpInput.length !== 6}
                                className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition font-medium disabled:bg-gray-300 disabled:cursor-not-allowed"
                              >
                                Verify
                              </button>
                              <button
                                onClick={() => {
                                  setVerifyingOTP(null)
                                  setOtpInput('')
                                }}
                                className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition font-medium"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="pt-4 border-t border-gray-200">
                          <button
                            onClick={() => setVerifyingOTP(order.id)}
                            className="w-full px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-medium"
                          >
                            🔐 Verify Pickup OTP
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Settings */}
        {activeTab === 'settings' && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8">
            <div className="text-center py-12">
              <SettingsIcon className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-900 mb-2">Settings</h3>
              <p className="text-gray-600">Shop settings will appear here</p>
            </div>
          </div>
        )}
      </div>
    </div>
    </>
  )
}
