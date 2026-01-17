'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Printer,
  Store,
  User,
  Mail,
  Lock,
  Phone,
  MapPin,
  Eye,
  EyeOff,
  CheckCircle,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react'
import toast from 'react-hot-toast'

type Step = 'owner' | 'shop' | 'pricing'

export default function ShopRegisterPage() {
  const router = useRouter()
  const [currentStep, setCurrentStep] = useState<Step>('owner')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)

  const [ownerData, setOwnerData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  })

  const [shopData, setShopData] = useState({
    shopName: '',
    address: '',
    phone: '',
    email: '',
    description: '',
    latitude: 0,
    longitude: 0,
  })

  const [locationLoading, setLocationLoading] = useState(false)
  const [locationError, setLocationError] = useState('')

  const [pricingData, setPricingData] = useState({
    a4BwPrice: '1.5',
    a4ColorPrice: '4.5',
    bindingPrice: '20',
    staplingPrice: '5',
  })

  const handleOwnerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setOwnerData({ ...ownerData, [e.target.name]: e.target.value })
  }

  const handleShopChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setShopData({ ...shopData, [e.target.name]: e.target.value })
  }

  const handlePricingChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPricingData({ ...pricingData, [e.target.name]: e.target.value })
  }

  const getCurrentLocation = () => {
    setLocationLoading(true)
    setLocationError('')
    
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by your browser')
      setLocationLoading(false)
      return
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setShopData({
          ...shopData,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        })
        setLocationLoading(false)
        toast.success('Location captured successfully!')
      },
      (error) => {
        setLocationError('Please enable location access to continue')
        setLocationLoading(false)
        toast.error('Failed to get location')
      }
    )
  }

  const handleSubmit = async () => {
    // Validate location is captured
    if (shopData.latitude === 0 || shopData.longitude === 0) {
      toast.error('Please capture your shop location before submitting')
      setCurrentStep('shop')
      return
    }

    setLoading(true)

    try {
      const response = await fetch('/api/auth/shop-register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ownerName: ownerData.name,
          ownerEmail: ownerData.email,
          ownerPhone: ownerData.phone,
          password: ownerData.password,
          shopName: shopData.shopName,
          shopAddress: shopData.address,
          shopPhone: shopData.phone,
          shopEmail: shopData.email,
          shopDescription: shopData.description,
          latitude: shopData.latitude,
          longitude: shopData.longitude,
          pricing: [
            { paperSize: 'A4', colorType: 'BW', pricePerPage: parseFloat(pricingData.a4BwPrice) },
            { paperSize: 'A4', colorType: 'COLOR', pricePerPage: parseFloat(pricingData.a4ColorPrice) },
          ],
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || 'Registration failed')
        setLoading(false)
        return
      }

      // Store token
      localStorage.setItem('token', data.token)
      localStorage.setItem('user', JSON.stringify(data.user))

      toast.success('Shop registered successfully! Redirecting to dashboard...')
      setTimeout(() => {
        router.push('/shop/dashboard')
      }, 1500)
    } catch (error) {
      console.error('Registration error:', error)
      toast.error('An error occurred during registration')
      setLoading(false)
    }
  }

  const nextStep = () => {
    if (currentStep === 'owner') {
      if (!ownerData.name || !ownerData.email || !ownerData.phone || !ownerData.password) {
        toast.error('Please fill all required fields')
        return
      }
      if (ownerData.password !== ownerData.confirmPassword) {
        toast.error('Passwords do not match')
        return
      }
      setCurrentStep('shop')
    } else if (currentStep === 'shop') {
      if (!shopData.shopName || !shopData.address || !shopData.phone) {
        toast.error('Please fill all required fields')
        return
      }
      setCurrentStep('pricing')
    }
  }

  const prevStep = () => {
    if (currentStep === 'shop') setCurrentStep('owner')
    if (currentStep === 'pricing') setCurrentStep('shop')
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-blue-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2 mb-6">
            <Printer className="h-10 w-10 text-blue-600" />
            <span className="text-3xl font-bold text-gray-900">Xerox Xpert</span>
          </Link>
          <div className="inline-flex items-center gap-2 bg-purple-100 text-purple-700 px-4 py-2 rounded-full mb-4">
            <Store className="h-5 w-5" />
            <span className="font-semibold">Shop Registration</span>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Join Our Network</h2>
          <p className="text-gray-600">Register your print shop and start receiving orders</p>
        </div>

        {/* Progress Steps */}
        <div className="mb-8">
          <div className="flex items-center justify-center">
            <StepIndicator
              number={1}
              label="Owner Details"
              active={currentStep === 'owner'}
              completed={currentStep !== 'owner'}
            />
            <div className="w-20 h-1 bg-gray-300 mx-2" />
            <StepIndicator
              number={2}
              label="Shop Info"
              active={currentStep === 'shop'}
              completed={currentStep === 'pricing'}
            />
            <div className="w-20 h-1 bg-gray-300 mx-2" />
            <StepIndicator number={3} label="Pricing" active={currentStep === 'pricing'} completed={false} />
          </div>
        </div>

        {/* Form Card */}
        <div className="bg-white rounded-2xl shadow-xl p-8">
          {/* Step 1: Owner Details */}
          {currentStep === 'owner' && (
            <div className="space-y-6">
              <h3 className="text-xl font-bold text-gray-900 mb-4">Owner Information</h3>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Full Name *</label>
                <div className="relative">
                  <User className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                  <input
                    name="name"
                    type="text"
                    required
                    value={ownerData.name}
                    onChange={handleOwnerChange}
                    className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    placeholder="John Doe"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Email *</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                    <input
                      name="email"
                      type="email"
                      required
                      value={ownerData.email}
                      onChange={handleOwnerChange}
                      className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      placeholder="john@example.com"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Phone *</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                    <input
                      name="phone"
                      type="tel"
                      required
                      value={ownerData.phone}
                      onChange={handleOwnerChange}
                      className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      placeholder="+91 98765 43210"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Password *</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                    <input
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={ownerData.password}
                      onChange={handleOwnerChange}
                      className="w-full pl-10 pr-10 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      placeholder="Min. 8 characters"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-3"
                    >
                      {showPassword ? (
                        <EyeOff className="h-5 w-5 text-gray-400" />
                      ) : (
                        <Eye className="h-5 w-5 text-gray-400" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Confirm Password *</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                    <input
                      name="confirmPassword"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={ownerData.confirmPassword}
                      onChange={handleOwnerChange}
                      className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      placeholder="Re-enter password"
                    />
                  </div>
                </div>
              </div>

              <button
                onClick={nextStep}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-purple-600 text-white rounded-lg font-semibold hover:bg-purple-700 transition"
              >
                Continue
                <ArrowRight className="h-5 w-5" />
              </button>
            </div>
          )}

          {/* Step 2: Shop Details */}
          {currentStep === 'shop' && (
            <div className="space-y-6">
              <h3 className="text-xl font-bold text-gray-900 mb-4">Shop Information</h3>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Shop Name *</label>
                <div className="relative">
                  <Store className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                  <input
                    name="shopName"
                    type="text"
                    required
                    value={shopData.shopName}
                    onChange={handleShopChange}
                    className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    placeholder="QuickPrint Corner"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Complete Address *</label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                  <input
                    name="address"
                    type="text"
                    required
                    value={shopData.address}
                    onChange={handleShopChange}
                    className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    placeholder="123 MG Road, Bangalore - 560001"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Shop Location *</label>
                <button
                  type="button"
                  onClick={getCurrentLocation}
                  disabled={locationLoading}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 border-2 border-dashed border-purple-300 rounded-lg hover:border-purple-500 hover:bg-purple-50 transition disabled:opacity-50"
                >
                  <MapPin className="h-5 w-5 text-purple-600" />
                  {locationLoading ? 'Getting location...' : shopData.latitude !== 0 ? `✓ Location captured (${shopData.latitude.toFixed(4)}, ${shopData.longitude.toFixed(4)})` : 'Capture Current Location'}
                </button>
                {locationError && <p className="text-sm text-red-600 mt-2">{locationError}</p>}
                {shopData.latitude === 0 && <p className="text-xs text-gray-500 mt-2">Click to capture your shop's GPS coordinates</p>}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Shop Phone *</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                    <input
                      name="phone"
                      type="tel"
                      required
                      value={shopData.phone}
                      onChange={handleShopChange}
                      className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      placeholder="+91 80 1234 5678"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Shop Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                    <input
                      name="email"
                      type="email"
                      value={shopData.email}
                      onChange={handleShopChange}
                      className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      placeholder="shop@example.com"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Description (Optional)</label>
                <textarea
                  name="description"
                  rows={3}
                  value={shopData.description}
                  onChange={handleShopChange}
                  className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  placeholder="Tell customers about your shop..."
                />
              </div>

              <div className="flex gap-3">
                <button
                  onClick={prevStep}
                  className="flex items-center gap-2 py-3 px-6 border border-gray-300 rounded-lg font-medium hover:bg-gray-50 transition"
                >
                  <ArrowLeft className="h-5 w-5" />
                  Back
                </button>
                <button
                  onClick={nextStep}
                  className="flex-1 flex items-center justify-center gap-2 py-3 px-4 bg-purple-600 text-white rounded-lg font-semibold hover:bg-purple-700 transition"
                >
                  Continue
                  <ArrowRight className="h-5 w-5" />
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Pricing */}
          {currentStep === 'pricing' && (
            <div className="space-y-6">
              <h3 className="text-xl font-bold text-gray-900 mb-4">Pricing Configuration</h3>
              <p className="text-sm text-gray-600 mb-4">Set your base prices (you can change these later)</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">A4 B&W (per page) *</label>
                  <div className="relative">
                    <span className="absolute left-3 top-3 text-gray-500">₹</span>
                    <input
                      name="a4BwPrice"
                      type="number"
                      step="0.5"
                      required
                      value={pricingData.a4BwPrice}
                      onChange={handlePricingChange}
                      className="w-full pl-8 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">A4 Color (per page) *</label>
                  <div className="relative">
                    <span className="absolute left-3 top-3 text-gray-500">₹</span>
                    <input
                      name="a4ColorPrice"
                      type="number"
                      step="0.5"
                      required
                      value={pricingData.a4ColorPrice}
                      onChange={handlePricingChange}
                      className="w-full pl-8 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Binding Charge *</label>
                  <div className="relative">
                    <span className="absolute left-3 top-3 text-gray-500">₹</span>
                    <input
                      name="bindingPrice"
                      type="number"
                      step="5"
                      required
                      value={pricingData.bindingPrice}
                      onChange={handlePricingChange}
                      className="w-full pl-8 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Stapling Charge *</label>
                  <div className="relative">
                    <span className="absolute left-3 top-3 text-gray-500">₹</span>
                    <input
                      name="staplingPrice"
                      type="number"
                      step="1"
                      required
                      value={pricingData.staplingPrice}
                      onChange={handlePricingChange}
                      className="w-full pl-8 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                </div>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="text-sm text-blue-800">
                  <strong>Note:</strong> Platform commission is 10% per order. You'll receive 90% of the order value
                  directly to your account.
                </p>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={prevStep}
                  className="flex items-center gap-2 py-3 px-6 border border-gray-300 rounded-lg font-medium hover:bg-gray-50 transition"
                >
                  <ArrowLeft className="h-5 w-5" />
                  Back
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={loading}
                  className="flex-1 flex items-center justify-center gap-2 py-3 px-4 bg-purple-600 text-white rounded-lg font-semibold hover:bg-purple-700 transition disabled:opacity-50"
                >
                  {loading ? 'Registering...' : 'Complete Registration'}
                  <CheckCircle className="h-5 w-5" />
                </button>
              </div>
            </div>
          )}

          {/* Login Link */}
          <div className="mt-6 text-center">
            <p className="text-sm text-gray-600">
              Already have an account?{' '}
              <Link href="/shop/login" className="font-medium text-purple-600 hover:text-purple-500">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

function StepIndicator({
  number,
  label,
  active,
  completed,
}: {
  number: number
  label: string
  active: boolean
  completed: boolean
}) {
  return (
    <div className="flex flex-col items-center">
      <div
        className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm mb-2 ${
          completed
            ? 'bg-green-500 text-white'
            : active
            ? 'bg-purple-600 text-white'
            : 'bg-gray-200 text-gray-500'
        }`}
      >
        {completed ? <CheckCircle className="h-6 w-6" /> : number}
      </div>
      <span className={`text-xs font-medium ${active ? 'text-purple-600' : 'text-gray-500'}`}>{label}</span>
    </div>
  )
}
