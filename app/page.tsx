'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Printer, MapPin, Clock, Star, TrendingUp, Shield, Zap, Users } from 'lucide-react'
import Navbar from '@/components/Navbar'

export default function HomePage() {
  const [location, setLocation] = useState('')

  const handleFindShops = () => {
    if (location) {
      window.location.href = `/shops?location=${encodeURIComponent(location)}`
    } else {
      // Just navigate to shops page to use geolocation
      window.location.href = '/shops'
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white">
      <Navbar transparent />

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center">
          <h1 className="text-5xl md:text-6xl font-bold text-gray-900 mb-6">
            The <span className="text-blue-600">Swiggy</span> of Printing
          </h1>
          <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
            Find nearby print shops, compare prices instantly, and get your documents printed in minutes
          </p>

          {/* Search Box */}
          <div className="max-w-2xl mx-auto bg-white rounded-lg shadow-lg p-3">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 flex items-center border rounded-lg px-4 py-3">
                <MapPin className="h-5 w-5 text-gray-400 mr-2" />
                <input
                  type="text"
                  placeholder="Enter your location or allow GPS..."
                  className="flex-1 outline-none text-gray-700"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleFindShops()}
                />
              </div>
              <button
                onClick={handleFindShops}
                className="bg-blue-600 text-white px-8 py-3 rounded-lg font-semibold hover:bg-blue-700 transition"
              >
                Find Shops
              </button>
            </div>
          </div>

          {/* Quick Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-12 max-w-4xl mx-auto">
            <StatCard icon={<Users />} value="500+" label="Active Shops" />
            <StatCard icon={<Printer />} value="10K+" label="Prints Done" />
            <StatCard icon={<Clock />} value="< 15min" label="Avg Wait Time" />
            <StatCard icon={<Star />} value="4.8/5" label="Avg Rating" />
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="bg-white py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-4xl font-bold text-center mb-12">How It Works</h2>
          <div className="grid md:grid-cols-4 gap-8">
            <StepCard
              number="1"
              title="Find Shops"
              description="Discover nearby print shops with live pricing and queue times"
              icon={<MapPin />}
            />
            <StepCard
              number="2"
              title="Upload & Configure"
              description="Upload your document and choose print settings"
              icon={<Printer />}
            />
            <StepCard
              number="3"
              title="Pay Online"
              description="Secure payment with instant confirmation"
              icon={<Shield />}
            />
            <StepCard
              number="4"
              title="Pick Up"
              description="Show QR code and collect your prints"
              icon={<Zap />}
            />
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-4xl font-bold text-center mb-12">Why Choose Xerox Xpert?</h2>
          <div className="grid md:grid-cols-3 gap-8">
            <FeatureCard
              icon={<TrendingUp className="h-8 w-8 text-blue-600" />}
              title="Best Price Guarantee"
              description="Compare prices across shops and get the best deal automatically"
            />
            <FeatureCard
              icon={<Clock className="h-8 w-8 text-blue-600" />}
              title="Live Queue Updates"
              description="Know exactly when your prints will be ready with AI predictions"
            />
            <FeatureCard
              icon={<Star className="h-8 w-8 text-blue-600" />}
              title="Verified Shops"
              description="All shops are verified with real customer ratings and reviews"
            />
            <FeatureCard
              icon={<Zap className="h-8 w-8 text-blue-600" />}
              title="Instant Booking"
              description="Book and pay in seconds, no phone calls needed"
            />
            <FeatureCard
              icon={<Shield className="h-8 w-8 text-blue-600" />}
              title="Secure Payments"
              description="100% secure online payments with instant refunds"
            />
            <FeatureCard
              icon={<MapPin className="h-8 w-8 text-blue-600" />}
              title="Route Optimization"
              description="Find shops on your daily route - home to work"
            />
          </div>
        </div>
      </section>

      {/* For Shop Owners */}
      <section className="bg-gradient-to-r from-blue-600 to-blue-700 py-20 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-4xl font-bold mb-6">Own a Print Shop?</h2>
          <p className="text-xl mb-8 max-w-2xl mx-auto">
            Join hundreds of shops increasing their revenue by 40% with Xerox Xpert
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href="/shop/register"
              className="bg-white text-blue-600 px-8 py-4 rounded-lg font-semibold hover:bg-gray-100 transition"
            >
              Register Your Shop
            </Link>
            <Link
              href="/shop/login"
              className="border-2 border-white text-white px-8 py-4 rounded-lg font-semibold hover:bg-blue-800 transition"
            >
              Shop Login
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-gray-300 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center space-x-2 mb-4">
                <Printer className="h-6 w-6 text-blue-500" />
                <span className="text-xl font-bold text-white">Xerox Xpert</span>
              </div>
              <p className="text-sm">Making printing effortless, one shop at a time.</p>
            </div>
            <div>
              <h3 className="font-semibold text-white mb-3">For Customers</h3>
              <ul className="space-y-2 text-sm">
                <li><Link href="/shops" className="hover:text-white">Find Shops</Link></li>
                <li><Link href="/how-it-works" className="hover:text-white">How It Works</Link></li>
                <li><Link href="/pricing" className="hover:text-white">Pricing</Link></li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold text-white mb-3">For Shops</h3>
              <ul className="space-y-2 text-sm">
                <li><Link href="/shop/register" className="hover:text-white">Register</Link></li>
                <li><Link href="/shop/login" className="hover:text-white">Login</Link></li>
                <li><Link href="/shop/benefits" className="hover:text-white">Benefits</Link></li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold text-white mb-3">Company</h3>
              <ul className="space-y-2 text-sm">
                <li><Link href="/about" className="hover:text-white">About Us</Link></li>
                <li><Link href="/contact" className="hover:text-white">Contact</Link></li>
                <li><Link href="/terms" className="hover:text-white">Terms of Service</Link></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-gray-800 mt-8 pt-8 text-center text-sm">
            <p>&copy; 2026 Xerox Xpert. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  )
}

function StatCard({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <div className="bg-white rounded-lg p-6 shadow-md text-center">
      <div className="flex justify-center mb-2 text-blue-600">{icon}</div>
      <div className="text-3xl font-bold text-gray-900 mb-1">{value}</div>
      <div className="text-sm text-gray-600">{label}</div>
    </div>
  )
}

function StepCard({
  number,
  title,
  description,
  icon,
}: {
  number: string
  title: string
  description: string
  icon: React.ReactNode
}) {
  return (
    <div className="text-center">
      <div className="bg-blue-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 text-blue-600">
        {icon}
      </div>
      <div className="bg-blue-600 text-white w-8 h-8 rounded-full flex items-center justify-center mx-auto mb-3 text-lg font-bold">
        {number}
      </div>
      <h3 className="text-xl font-semibold mb-2">{title}</h3>
      <p className="text-gray-600">{description}</p>
    </div>
  )
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="bg-white p-6 rounded-lg shadow-md hover:shadow-xl transition">
      <div className="mb-4">{icon}</div>
      <h3 className="text-xl font-semibold mb-2">{title}</h3>
      <p className="text-gray-600">{description}</p>
    </div>
  )
}
