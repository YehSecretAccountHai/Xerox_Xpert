'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { Printer, Upload, File, Settings, CreditCard, ArrowLeft, Check } from 'lucide-react'
import { useDropzone } from 'react-dropzone'
import Navbar from '@/components/Navbar'

import { useToast, ToastContainer } from '@/components/Toast'

type PaperSize = 'A4' | 'A3' | 'A2' | 'LEGAL'
type ColorType = 'BW' | 'COLOR'
type Orientation = 'portrait' | 'landscape'

interface PrintConfig {
  paperSize: PaperSize
  colorType: ColorType
  copies: number
  doubleSided: boolean
  pageRange: string
  orientation: Orientation
  binding: boolean
  stapling: boolean
}

interface ShopPricing {
  paperSize: string
  colorType: string
  pricePerPage: number
}

// Helper component for step indicator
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
        className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg mb-2 ${
          completed
            ? 'bg-green-500 text-white'
            : active
            ? 'bg-blue-600 text-white'
            : 'bg-gray-200 text-gray-500'
        }`}
      >
        {completed ? <Check className="h-6 w-6" /> : number}
      </div>
      <span className={`text-sm font-medium ${active ? 'text-blue-600' : 'text-gray-500'}`}>{label}</span>
    </div>
  )
}

export default function OrderPage() {
  const params = useParams()
  const router = useRouter()
  const { toasts, addToast, removeToast } = useToast()
  const [step, setStep] = useState<'upload' | 'configure' | 'review'>('upload')
  const [uploadedFile, setUploadedFile] = useState<File | null>(null)
  const [pageCount, setPageCount] = useState(0)
  const [shopPricing, setShopPricing] = useState<ShopPricing[]>([])
  const [shopData, setShopData] = useState<any>(null)
  const [loadingPricing, setLoadingPricing] = useState(true)
  const [mounted, setMounted] = useState(false)

  const [config, setConfig] = useState<PrintConfig>({
    paperSize: 'A4',
    colorType: 'BW',
    copies: 1,
    doubleSided: false,
    pageRange: '',
    orientation: 'portrait',
    binding: false,
    stapling: false,
  })

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    // Fetch shop details and pricing
    const fetchShopData = async () => {
      try {
        const response = await fetch(`/api/shops/${params.shopId}`)
        if (response.ok) {
          const data = await response.json()
          setShopData(data.shop)
          setShopPricing(data.shop.pricing || [])
        }
      } catch (error) {
        console.error('Failed to load shop data:', error)
      } finally {
        setLoadingPricing(false)
      }
    }
    fetchShopData()
  }, [params.shopId])

  const onDrop = async (acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      const file = acceptedFiles[0]
      setUploadedFile(file)
      
      // Detect page count based on file type
      if (file.type.startsWith('image/')) {
        // Images are always 1 page
        setPageCount(1)
      } else if (file.type === 'application/pdf') {
        // For PDFs, try to read page count
        try {
          const arrayBuffer = await file.arrayBuffer()
          const text = new TextDecoder().decode(arrayBuffer)
          const pageMatch = text.match(/\/Type\s*\/Page[^s]/g)
          setPageCount(pageMatch ? pageMatch.length : 1)
        } catch {
          // Fallback to asking user
          const userInput = prompt('Unable to detect pages. How many pages does this PDF have?')
          setPageCount(parseInt(userInput || '1') || 1)
        }
      } else {
        // For other documents, ask user
        const userInput = prompt('How many pages does this document have?')
        setPageCount(parseInt(userInput || '1') || 1)
      }
      
      setStep('configure')
    }
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'application/msword': ['.doc'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
    },
    maxFiles: 1,
  })

  const calculatePrice = () => {
    // Find pricing for selected paper size and color type
    const pricing = shopPricing.find(
      p => p.paperSize === config.paperSize && p.colorType === config.colorType
    )
    const basePrice = pricing?.pricePerPage || 2.0
    
    let totalPages = pageCount
    if (config.pageRange) {
      // Parse page range like "1-5,8,10-12"
      const ranges = config.pageRange.split(',')
      totalPages = ranges.reduce((acc, range) => {
        if (range.includes('-')) {
          const [start, end] = range.split('-').map(n => parseInt(n.trim()))
          return acc + (end - start + 1)
        }
        return acc + 1
      }, 0)
      totalPages = Math.min(totalPages, pageCount)
    }
    
    const sheets = config.doubleSided ? Math.ceil(totalPages / 2) : totalPages
    const total = sheets * config.copies * basePrice
    
    // Get additional costs from shop capabilities
    const binding = config.binding ? (shopData?.capabilities?.bindingPrice || 20) : 0
    const stapling = config.stapling ? (shopData?.capabilities?.staplingPrice || 5) : 0
    
    return total + binding + stapling
  }

  const handleProceedToPayment = async () => {
    if (!uploadedFile) {
      addToast('Please upload a file first', 'error')
      return
    }

    try {
      // Upload file first
      const formData = new FormData()
      formData.append('file', uploadedFile)

      const uploadResponse = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      })

      if (!uploadResponse.ok) {
        throw new Error('Failed to upload file')
      }

      const uploadData = await uploadResponse.json()

      // Get user data
      const userData = localStorage.getItem('user')
      if (!userData) {
        addToast('Please login to continue', 'error')
        router.push('/login')
        return
      }

      const user = JSON.parse(userData)

      // Create print job
      const jobResponse = await fetch('/api/jobs/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: user.id,
          shopId: params.shopId,
          fileUrl: uploadData.fileUrl,
          fileName: uploadData.fileName,
          fileSize: uploadData.fileSize,
          pageCount,
          config,
        }),
      })

      if (!jobResponse.ok) {
        const errorData = await jobResponse.json()
        throw new Error(errorData.error || 'Failed to create job')
      }

      const jobData = await jobResponse.json()

      // Redirect to orders page
      addToast('Order placed successfully!', 'success')
      router.push('/orders')
    } catch (error) {
      console.error('Order error:', error)
      addToast('Failed to place order. Please try again.', 'error')
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <ToastContainer toasts={toasts} removeToast={removeToast} />

      {!mounted ? (
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          </div>
        </div>
      ) : (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Progress Steps */}
        <div className="mb-8">
          <div className="flex items-center justify-center">
            <StepIndicator number={1} label="Upload" active={step === 'upload'} completed={step !== 'upload'} />
            <div className="w-24 h-1 bg-gray-300 mx-2" />
            <StepIndicator
              number={2}
              label="Configure"
              active={step === 'configure'}
              completed={step === 'review'}
            />
            <div className="w-24 h-1 bg-gray-300 mx-2" />
            <StepIndicator number={3} label="Review & Pay" active={step === 'review'} completed={false} />
          </div>
        </div>

        {/* Step Content */}
        <div className="bg-white rounded-lg shadow-lg p-8">
          {step === 'upload' && (
            <div>
              <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
                <Upload className="h-6 w-6 text-blue-600" />
                Upload Your Document
              </h2>

              <div
                {...getRootProps()}
                className={`border-2 border-dashed rounded-lg p-12 text-center cursor-pointer transition ${
                  isDragActive ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-blue-400'
                }`}
              >
                <input {...getInputProps()} />
                <Upload className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                <p className="text-lg text-gray-700 mb-2">
                  {isDragActive ? 'Drop your file here' : 'Drag & drop your file here'}
                </p>
                <p className="text-sm text-gray-500 mb-4">or click to browse</p>
                <p className="text-xs text-gray-400">Supported: PDF, DOC, DOCX, JPG, PNG (Max 50MB)</p>
              </div>

              {uploadedFile && (
                <div className="mt-6 flex items-center gap-3 p-4 bg-green-50 rounded-lg">
                  <File className="h-8 w-8 text-green-600" />
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">{uploadedFile.name}</p>
                    <p className="text-sm text-gray-600">{(uploadedFile.size / 1024 / 1024).toFixed(2)} MB</p>
                  </div>
                  <Check className="h-6 w-6 text-green-600" />
                </div>
              )}
            </div>
          )}

          {step === 'configure' && (
            <div>
              {loadingPricing ? (
                <div className="text-center py-12">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                  <p className="text-gray-600">Loading shop pricing...</p>
                </div>
              ) : (
                <div>
                  <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
                    <Settings className="h-6 w-6 text-blue-600" />
                    Configure Print Settings
                  </h2>

                  <div className="space-y-6">
                {/* File Info */}
                <div className="bg-gray-50 p-4 rounded-lg">
                  <div className="flex items-center gap-3">
                    <File className="h-6 w-6 text-gray-600" />
                    <div>
                      <p className="font-medium text-gray-900">{uploadedFile?.name}</p>
                      <p className="text-sm text-gray-600">{pageCount} pages</p>
                    </div>
                  </div>
                </div>

                {/* Paper Size */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Paper Size</label>
                  <div className="grid grid-cols-4 gap-3">
                    {(['A4', 'A3', 'A2', 'LEGAL'] as PaperSize[]).map((size) => {
                      const pricing = shopPricing.find(p => p.paperSize === size && p.colorType === config.colorType)
                      return (
                        <button
                          key={size}
                          onClick={() => setConfig({ ...config, paperSize: size })}
                          className={`py-2 px-4 rounded-lg border-2 font-medium transition ${
                            config.paperSize === size
                              ? 'border-blue-600 bg-blue-50 text-blue-700'
                              : 'border-gray-200 hover:border-gray-300'
                          }`}
                          disabled={!pricing}
                        >
                          {size}
                          {pricing && <div className="text-xs mt-1">₹{pricing.pricePerPage}/pg</div>}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Color Type */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Print Type</label>
                  <div className="grid grid-cols-2 gap-3">
                    {(['BW', 'COLOR'] as ColorType[]).map((type) => {
                      const pricing = shopPricing.find(p => p.paperSize === config.paperSize && p.colorType === type)
                      return (
                        <button
                          key={type}
                          onClick={() => setConfig({ ...config, colorType: type })}
                          className={`py-3 px-4 rounded-lg border-2 font-medium transition ${
                            config.colorType === type
                              ? 'border-blue-600 bg-blue-50 text-blue-700'
                              : 'border-gray-200 hover:border-gray-300'
                          }`}
                          disabled={!pricing}
                        >
                          {type === 'BW' ? 'Black & White' : 'Color'}
                          {pricing && <div className="text-xs mt-1">₹{pricing.pricePerPage}/page</div>}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Copies */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Number of Copies</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={config.copies}
                    onChange={(e) => setConfig({ ...config, copies: parseInt(e.target.value) || 1 })}
                    className="w-full border-2 border-gray-200 rounded-lg px-4 py-2 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                {/* Options */}
                <div className="space-y-3">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.doubleSided}
                      onChange={(e) => setConfig({ ...config, doubleSided: e.target.checked })}
                      className="w-5 h-5 text-blue-600"
                    />
                    <span className="text-gray-700">Double-sided printing (saves paper)</span>
                  </label>
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.binding}
                      onChange={(e) => setConfig({ ...config, binding: e.target.checked })}
                      className="w-5 h-5 text-blue-600"
                    />
                    <span className="text-gray-700">Binding (+₹20)</span>
                  </label>
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.stapling}
                      onChange={(e) => setConfig({ ...config, stapling: e.target.checked })}
                      className="w-5 h-5 text-blue-600"
                    />
                    <span className="text-gray-700">Stapling (+₹5)</span>
                  </label>
                </div>

                {/* Page Range */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Page Range (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., 1-10, 15, 20-25"
                    value={config.pageRange}
                    onChange={(e) => setConfig({ ...config, pageRange: e.target.value })}
                    className="w-full border-2 border-gray-200 rounded-lg px-4 py-2 focus:border-blue-600 focus:outline-none"
                  />
                  <p className="text-xs text-gray-500 mt-1">Leave empty to print all pages</p>
                </div>

                {/* Price Preview */}
                <div className="bg-blue-50 border-2 border-blue-200 rounded-lg p-4">
                  <div className="flex justify-between items-center">
                    <span className="text-lg font-medium text-gray-900">Total Price:</span>
                    <span className="text-3xl font-bold text-blue-600">₹{calculatePrice().toFixed(2)}</span>
                  </div>
                </div>

                <button
                  onClick={() => setStep('review')}
                  className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 transition"
                >
                  Continue to Review
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {step === 'review' && (
            <div>
              <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
                <CreditCard className="h-6 w-6 text-blue-600" />
                Review & Payment
              </h2>

              <div className="space-y-6">
                {/* Order Summary */}
                <div className="border rounded-lg p-6">
                  <h3 className="font-semibold text-lg mb-4">Order Summary</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">File:</span>
                      <span className="font-medium">{uploadedFile?.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Pages:</span>
                      <span className="font-medium">{pageCount} pages</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Paper:</span>
                      <span className="font-medium">{config.paperSize}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Color:</span>
                      <span className="font-medium">{config.colorType === 'BW' ? 'Black & White' : 'Color'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Copies:</span>
                      <span className="font-medium">{config.copies}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Double-sided:</span>
                      <span className="font-medium">{config.doubleSided ? 'Yes' : 'No'}</span>
                    </div>
                  </div>
                </div>

                {/* Price Breakdown */}
                <div className="border rounded-lg p-6 bg-gray-50">
                  <h3 className="font-semibold text-lg mb-4">Price Breakdown</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between text-gray-700">
                      <span>Printing ({config.paperSize} {config.colorType}):</span>
                      <span>₹{(calculatePrice() - (config.binding ? (shopData?.capabilities?.bindingPrice || 20) : 0) - (config.stapling ? (shopData?.capabilities?.staplingPrice || 5) : 0)).toFixed(2)}</span>
                    </div>
                    {config.binding && (
                      <div className="flex justify-between text-gray-700">
                        <span>Binding:</span>
                        <span>₹{(shopData?.capabilities?.bindingPrice || 20).toFixed(2)}</span>
                      </div>
                    )}
                    {config.stapling && (
                      <div className="flex justify-between text-gray-700">
                        <span>Stapling:</span>
                        <span>₹{(shopData?.capabilities?.staplingPrice || 5).toFixed(2)}</span>
                      </div>
                    )}
                    <div className="border-t pt-2 mt-2">
                      <div className="flex justify-between text-xl font-bold">
                        <span>Total:</span>
                        <span className="text-blue-600">₹{calculatePrice().toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  onClick={handleProceedToPayment}
                  className="w-full bg-blue-600 text-white py-4 rounded-lg font-semibold hover:bg-blue-700 transition text-lg"
                >
                  Proceed to Payment
                </button>

                <button
                  onClick={() => setStep('configure')}
                  className="w-full border-2 border-gray-300 text-gray-700 py-3 rounded-lg font-medium hover:bg-gray-50 transition"
                >
                  Back to Settings
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    )
    }
    </div>
  )
}
