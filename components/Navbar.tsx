'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Printer, User, ShoppingBag, Heart, LogOut, Store, Menu, X } from 'lucide-react'

interface NavbarProps {
  transparent?: boolean
}

export default function Navbar({ transparent = false }: NavbarProps) {
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    // Check if user is logged in
    const userData = localStorage.getItem('user')
    if (userData) {
      setUser(JSON.parse(userData))
    }
  }, [])

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setUser(null)
    router.push('/')
  }

  return (
    <nav className={`${transparent ? 'bg-transparent' : 'bg-white shadow-sm'} border-b border-gray-200`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center space-x-2">
            <Printer className="h-8 w-8 text-blue-600" />
            <span className="text-2xl font-bold text-gray-900">Xerox Xpert</span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-6">
            <Link href="/shops" className="text-gray-700 hover:text-gray-900 font-medium">
              Find Shops
            </Link>

            {user ? (
              <>
                <Link href="/orders" className="flex items-center gap-2 text-gray-700 hover:text-gray-900 font-medium">
                  <ShoppingBag className="h-5 w-5" />
                  My Orders
                </Link>
                
                <Link href="/favorites" className="flex items-center gap-2 text-gray-700 hover:text-gray-900 font-medium">
                  <Heart className="h-5 w-5" />
                  Favorites
                </Link>

                {/* User Dropdown */}
                <div className="relative group">
                  <button className="flex items-center gap-2 text-gray-700 hover:text-gray-900 font-medium">
                    <User className="h-5 w-5" />
                    {user.name}
                  </button>
                  
                  {/* Dropdown Menu */}
                  <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg py-2 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50">
                    <Link href="/profile" className="block px-4 py-2 text-gray-700 hover:bg-gray-50">
                      Profile
                    </Link>
                    {user.role !== 'SHOP_OWNER' && (
                      <Link href="/shop/register" className="block px-4 py-2 text-gray-700 hover:bg-gray-50">
                        <div className="flex items-center gap-2">
                          <Store className="h-4 w-4" />
                          Register as Shop
                        </div>
                      </Link>
                    )}
                    <button
                      onClick={handleLogout}
                      className="w-full text-left px-4 py-2 text-red-600 hover:bg-red-50 flex items-center gap-2"
                    >
                      <LogOut className="h-4 w-4" />
                      Logout
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <Link href="/login" className="text-gray-700 hover:text-gray-900 font-medium">
                  Login
                </Link>
                <Link 
                  href="/shop/register" 
                  className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition font-medium"
                >
                  <Store className="h-4 w-4" />
                  Register Your Shop
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 rounded-lg hover:bg-gray-100"
          >
            {mobileMenuOpen ? (
              <X className="h-6 w-6 text-gray-700" />
            ) : (
              <Menu className="h-6 w-6 text-gray-700" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-t border-gray-200">
          <div className="px-4 py-3 space-y-3">
            <Link href="/shops" className="block text-gray-700 hover:text-gray-900 font-medium py-2">
              Find Shops
            </Link>

            {user ? (
              <>
                <Link href="/orders" className="flex items-center gap-2 text-gray-700 hover:text-gray-900 font-medium py-2">
                  <ShoppingBag className="h-5 w-5" />
                  My Orders
                </Link>
                
                <Link href="/favorites" className="flex items-center gap-2 text-gray-700 hover:text-gray-900 font-medium py-2">
                  <Heart className="h-5 w-5" />
                  Favorites
                </Link>

                <Link href="/profile" className="block text-gray-700 hover:text-gray-900 font-medium py-2">
                  Profile
                </Link>

                {user.role !== 'SHOP_OWNER' && (
                  <Link href="/shop/register" className="flex items-center gap-2 text-gray-700 hover:text-gray-900 font-medium py-2">
                    <Store className="h-4 w-4" />
                    Register as Shop
                  </Link>
                )}

                <button
                  onClick={handleLogout}
                  className="flex items-center gap-2 text-red-600 font-medium py-2"
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="block text-gray-700 hover:text-gray-900 font-medium py-2">
                  Login
                </Link>
                <Link href="/shop/register" className="flex items-center gap-2 text-gray-700 hover:text-gray-900 font-medium py-2">
                  <Store className="h-4 w-4" />
                  Register Your Shop
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </nav>
  )
}
