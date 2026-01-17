import { PaperSize, ColorType, JobStatus, PaymentStatus } from '@prisma/client'

// Shop Types
export interface Shop {
  id: string
  name: string
  address: string
  latitude: number
  longitude: number
  distance?: number
  distanceFormatted?: string
  ratingAvg: number
  ratingCount: number
  queueSize: number
  estimatedTime: number
  pricePerPage: number
  isOpen: boolean
  images: string[]
  phone: string
  email: string
  capabilities?: ShopCapability
}

export interface ShopCapability {
  printerTypes: string[]
  paperSizes: PaperSize[]
  supportsColor: boolean
  supportsDoubleSided: boolean
  supportsBinding: boolean
  supportsStapling: boolean
  maxPageCount: number
  bindingPrice: number
  staplingPrice: number
}

export interface ShopPricing {
  paperSize: PaperSize
  colorType: ColorType
  pricePerPage: number
  bulkSlabs: BulkSlab[]
}

export interface BulkSlab {
  min: number
  max: number
  discount: number
}

// Print Job Types
export interface PrintJob {
  id: string
  userId: string
  shopId: string
  fileName: string
  fileUrl: string
  fileSize: number
  pageCount: number
  status: JobStatus
  config: PrintConfig
  pricingBreakdown: PricingBreakdown
  totalAmount: number
  commissionAmount: number
  paymentId?: string
  paymentStatus: PaymentStatus
  pickupCode: string
  pickupQr: string
  queuePosition?: number
  estimatedCompletion?: Date
  createdAt: Date
  updatedAt: Date
  shop?: {
    name: string
    address: string
    phone: string
  }
  user?: {
    name: string
    phone: string
  }
}

export interface PrintConfig {
  paperSize: PaperSize
  colorType: ColorType
  copies: number
  doubleSided: boolean
  pageRange?: string
  orientation: 'portrait' | 'landscape'
  binding: boolean
  stapling: boolean
}

export interface PricingBreakdown {
  basePrice: number
  pages: number
  bulkDiscount: number
  bulkDiscountPercent: number
  colorCharge: number
  bindingCharge: number
  staplingCharge: number
  subtotal: number
  platformFee: number
  total: number
}

// User Types
export interface User {
  id: string
  email: string
  name: string
  phone?: string
  role: 'USER' | 'SHOP_OWNER' | 'ADMIN'
  latitude?: number
  longitude?: number
  createdAt: Date
}

// Review Types
export interface Review {
  id: string
  userId: string
  shopId: string
  jobId: string
  rating: number
  comment?: string
  createdAt: Date
  user?: {
    name: string
  }
}

// Transaction Types
export interface Transaction {
  id: string
  shopId?: string
  jobId?: string
  type: 'ORDER' | 'PAYOUT' | 'REFUND' | 'COMMISSION'
  amount: number
  status: PaymentStatus
  paymentGatewayId?: string
  metadata?: any
  createdAt: Date
}

// API Response Types
export interface ApiResponse<T = any> {
  success: boolean
  data?: T
  error?: string
  message?: string
}

export interface ShopsNearbyResponse extends ApiResponse {
  count: number
  shops: Shop[]
}

export interface CreateJobResponse extends ApiResponse {
  job: PrintJob
}

export interface OrdersResponse extends ApiResponse {
  count: number
  orders: PrintJob[]
}

export interface ReviewsResponse extends ApiResponse {
  count: number
  reviews: Review[]
}

// Form Types
export interface LoginForm {
  email: string
  password: string
}

export interface RegisterForm {
  name: string
  email: string
  phone: string
  password: string
  confirmPassword: string
}

export interface ShopRegistrationForm {
  // Owner details
  ownerName: string
  ownerEmail: string
  ownerPhone: string
  password: string

  // Shop details
  shopName: string
  address: string
  latitude: number
  longitude: number
  phone: string
  email: string
  description?: string

  // Capabilities
  printerTypes: string[]
  paperSizes: PaperSize[]
  supportsColor: boolean
  supportsDoubleSided: boolean
  supportsBinding: boolean
  supportsStapling: boolean
  maxPageCount: number

  // Pricing
  a4BwPrice: number
  a4ColorPrice: number
  bindingPrice: number
  staplingPrice: number
}

export interface ReviewForm {
  rating: number
  comment?: string
}

// Dashboard Stats
export interface DashboardStats {
  todayOrders: number
  todayRevenue: number
  queueSize: number
  completedToday: number
  avgRating: number
  totalOrders: number
  totalRevenue: number
  totalPages: number
}

// Analytics Types
export interface AnalyticsData {
  period: string
  orders: number
  revenue: number
  pages: number
  avgOrderValue: number
}

export interface ChartData {
  labels: string[]
  datasets: {
    label: string
    data: number[]
    backgroundColor?: string
    borderColor?: string
  }[]
}

// Filter & Sort Types
export type SortBy = 'distance' | 'price' | 'rating' | 'queue' | 'smart'

export interface ShopFilters {
  minRating?: number
  maxDistance?: number
  maxPrice?: number
  paperSize?: PaperSize
  supportsColor?: boolean
  supportsBinding?: boolean
}

// Location Types
export interface Location {
  latitude: number
  longitude: number
  address?: string
}

export interface RoutePoints {
  origin: Location
  destination: Location
}

// Notification Types
export interface Notification {
  id: string
  userId: string
  type: 'ORDER_CREATED' | 'ORDER_READY' | 'ORDER_COMPLETED' | 'PAYMENT_SUCCESS' | 'PAYMENT_FAILED'
  title: string
  message: string
  read: boolean
  createdAt: Date
  data?: any
}

// WebSocket Events
export type SocketEvent =
  | 'order:created'
  | 'order:status_changed'
  | 'queue:updated'
  | 'payment:completed'
  | 'notification:new'

export interface SocketMessage<T = any> {
  event: SocketEvent
  data: T
  timestamp: number
}

// Error Types
export interface AppError {
  code: string
  message: string
  details?: any
  statusCode: number
}

export class ValidationError extends Error {
  constructor(message: string, public details?: any) {
    super(message)
    this.name = 'ValidationError'
  }
}

export class AuthenticationError extends Error {
  constructor(message = 'Authentication required') {
    super(message)
    this.name = 'AuthenticationError'
  }
}

export class AuthorizationError extends Error {
  constructor(message = 'Insufficient permissions') {
    super(message)
    this.name = 'AuthorizationError'
  }
}

// Utility Types
export type Nullable<T> = T | null
export type Optional<T> = T | undefined
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P]
}
