# Xerox Xpert

## 🌟 Overview

Xerox Xpert is a **Phase-1 manual printing platform** where:
- **Users**: Find nearby shops, upload documents, configure print settings, pay online, and pick up prints using QR/OTP
- **Shop Owners**: Receive orders through a web dashboard, print manually, update status, and earn digitally

## 🚀 Key Features

### For Users
- 📍 **Smart Shop Discovery** - Find shops by distance, price, queue, or rating
- 💰 **Live Price Comparison** - See real-time pricing across shops
- 📄 **Easy Upload** - Support for PDF, DOCX, PPT, JPG, PNG
- ⚙️ **Full Print Configuration** - Paper size, color, copies, binding, etc.
- ⏰ **Queue Tracking** - Real-time status updates
- 🔐 **QR/OTP Pickup** - Secure order collection
- ⭐ **Rating System** - Review your experience

### For Shop Owners
- 📊 **Live Dashboard** - See orders in real-time
- 📥 **Order Queue** - Manage waiting, printing, and ready orders
- 💵 **Pricing Control** - Set custom pricing and bulk discounts
- 📈 **Analytics** - Track revenue, orders, and ratings
- 💰 **Digital Payments** - Automatic commission deduction

### Smart Features
- **AI Best Choice** - Recommends optimal shop based on multiple factors
- **Queue Prediction** - Estimates waiting time accurately
- **Route Optimization** - Find shops on your daily commute
- **Bulk Pricing** - Automatic discounts for large orders
- **Dynamic Pricing** - Real-time price updates based on configuration

## 🛠️ Tech Stack

- **Frontend**: Next.js 14 (App Router), React, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes
- **Database**: PostgreSQL with Prisma ORM
- **Payments**: Razorpay
- **Maps**: Google Maps API
- **Real-time**: WebSockets (Socket.io)

## 📦 Project Structure

```
xerox_xpert/
├── app/
│   ├── page.tsx                 # Landing page
│   ├── shops/page.tsx           # Shop discovery
│   ├── order/[shopId]/page.tsx  # Order creation
│   ├── shop/
│   │   └── dashboard/page.tsx   # Shop dashboard
│   └── api/
│       ├── shops/nearby/        # Find shops API
│       ├── jobs/create/         # Create order API
│       ├── shop/orders/         # Shop orders API
│       ├── shop/verify-pickup/  # Pickup verification
│       └── reviews/             # Review system
├── lib/
│   ├── prisma.ts               # Database client
│   ├── utils.ts                # Helper functions
│   └── pricing.ts              # Pricing engine
├── prisma/
│   └── schema.prisma           # Database schema
├── ARCHITECTURE.md             # System architecture
└── README.md                   # This file
```

## 🗄️ Database Schema

Key tables:
- **Users** - Customer and shop owner accounts
- **Shops** - Print shop details and location
- **ShopPricing** - Custom pricing per shop
- **ShopCapability** - Shop features (color, binding, etc.)
- **PrintJobs** - Order details and status
- **Reviews** - Customer ratings
- **Transactions** - Payment and commission tracking

## 🔌 API Endpoints

### User APIs
- `GET /api/shops/nearby` - Find nearby shops
- `POST /api/jobs/create` - Create print job
- `GET /api/jobs/:id` - Get job details
- `POST /api/reviews` - Submit review

### Shop APIs
- `GET /api/shop/orders` - Get shop orders
- `PATCH /api/shop/orders/:id/status` - Update order status
- `POST /api/shop/verify-pickup` - Verify QR/OTP

## 💡 Smart Pricing Engine

The platform uses a sophisticated pricing algorithm:

```typescript
Score = (distance × 0.3) + (price × 0.25) + (queue × 0.25) + (rating × 0.2)
```

Features:
- **Bulk Discounts** - Automatic slabs
- **Paper Size Pricing** - Different rates for A3, A2
- **Extra Services** - Binding, stapling charges

## 📊 Business Model

- **10% Commission** per transaction
- **Subscription Plans** for premium shops
- **Priority Listing** ads (future)
- **Corporate Contracts** (Phase 2)
  
## 🔐 Security Features

- JWT authentication
- File type validation
- Rate limiting
- SQL injection prevention (Prisma)
- CSRF protection
- Secure QR/OTP generation


## 🗺️ Roadmap

### Phase 1 (Current) - Manual Printing
- ✅ Shop discovery
- ✅ Order creation
- ✅ Manual printing workflow
- ✅ QR/OTP pickup
- ⏳ Payment integration
- ✅ Authentication system
- ✅ Real-time printer status

### Phase 2 - Printer Automation
- Printer API integration + Software for non-api printers
- Auto-print capability
- Zero-touch shops

### Phase 3 - Scale
- Corporate contracts
- Campus partnerships
- Bulk ordering
- Subscription plans

## 📄 License

Proprietary - All rights reserved

## 💬 Support

- Email: kartikshriwas@hotmail.com
- Discord: astraop
- Telegram - KartikShriwas

---

**Built with ❤️ by Kartik Shriwas & with lots of Hate 😈 by Astra**
