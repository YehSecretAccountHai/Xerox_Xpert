import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

// Request refund for a job
export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const token = authHeader.split(' ')[1];
    let decoded: any;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch (error) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const { jobId, reason } = await request.json();

    if (!jobId || !reason) {
      return NextResponse.json(
        { error: 'Job ID and reason are required' },
        { status: 400 }
      );
    }

    // Fetch the job
    const job = await prisma.printJob.findUnique({
      where: { id: jobId },
      include: { 
        shop: {
          select: {
            id: true,
            name: true,
            isActive: true,
            isOnline: true,
          } as any
        } 
      },
    }) as any;

    if (!job) {
      return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }

    // Verify ownership
    if (job.userId !== decoded.userId) {
      return NextResponse.json(
        { error: 'You can only request refunds for your own orders' },
        { status: 403 }
      );
    }

    // Check if refund is already requested
    if (job.refundRequested) {
      return NextResponse.json(
        { error: 'Refund already requested for this order' },
        { status: 400 }
      );
    }

    // Check if job is eligible for refund
    // Can request refund if:
    // 1. Job is PENDING or WAITING (not yet printing) - auto-approve
    // 2. Job is PRINTING and shop is closed - needs approval
    // Cannot refund if READY (already printed) or COMPLETED
    const isInQueue = job.status === 'PENDING' || job.status === 'WAITING';
    const isPrinting = job.status === 'PRINTING';
    const isReady = job.status === 'READY';
    const isShopClosed = !job.shop.isActive || !job.shop.isOnline;

    // Prevent refund if order is READY (already printed) or COMPLETED
    if (isReady || job.status === 'COMPLETED' || job.status === 'CANCELLED') {
      return NextResponse.json(
        {
          error:
            'Refund cannot be requested for orders that are already printed (READY) or completed. Please contact the shop directly.',
        },
        { status: 400 }
      );
    }

    // Allow refund only if in queue OR (printing AND shop closed)
    if (!isInQueue && !(isPrinting && isShopClosed)) {
      return NextResponse.json(
        {
          error:
            'Refund can only be requested for orders in queue (Pending/Waiting) or if shop closed during printing',
        },
        { status: 400 }
      );
    }

    // Auto-approve refunds for orders in queue (not yet started)
    const refundStatus = isInQueue ? 'PROCESSED' : 'REQUESTED';
    const shouldUpdatePayment = isInQueue; // Auto-refund if in queue

    // Use transaction to ensure atomicity
    const updatedJob = await prisma.$transaction(async (tx: any) => {
      // Update job with refund request
      const updated = await tx.printJob.update({
        where: { id: jobId },
        data: {
          refundRequested: true,
          refundRequestedAt: new Date(),
          refundReason: reason,
          refundStatus: refundStatus,
          refundProcessedAt: shouldUpdatePayment ? new Date() : null,
          paymentStatus: shouldUpdatePayment ? 'REFUNDED' : job.paymentStatus,
          status: shouldUpdatePayment ? 'CANCELLED' : job.status,
        } as any,
      }) as any;

      // Create refund transaction record if auto-processing
      if (shouldUpdatePayment && job.totalAmount > 0) {
        await tx.transaction.create({
          data: {
            jobId: jobId,
            shopId: job.shopId,
            type: 'REFUND',
            amount: job.totalAmount,
            status: 'REFUNDED',
            metadata: {
              reason: reason,
              autoProcessed: true,
              previousPaymentId: job.paymentId,
              timestamp: new Date().toISOString(),
            },
          },
        });
      }

      return updated;
    }) as any;

    const message = shouldUpdatePayment
      ? 'Refund processed successfully! Your payment will be refunded within 5-7 business days.'
      : 'Refund request submitted successfully! We will review it and process shortly.';

    return NextResponse.json({
      message: message,
      job: {
        id: updatedJob.id,
        refundRequested: updatedJob.refundRequested,
        refundStatus: updatedJob.refundStatus,
        refundRequestedAt: updatedJob.refundRequestedAt,
        autoProcessed: shouldUpdatePayment,
      },
    });
  } catch (error: any) {
    console.error('Refund request error:', error);
    return NextResponse.json(
      { error: 'Failed to process refund request' },
      { status: 500 }
    );
  }
}

// Get refund requests (for shop owners/admins)
export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const token = authHeader.split(' ')[1];
    let decoded: any;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch (error) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const shopId = searchParams.get('shopId');

    // Build query based on role
    let whereClause: any = {
      refundRequested: true,
    };

    if (decoded.role === 'SHOP_OWNER') {
      // Shop owners can only see their shop's refunds
      const shop = await prisma.shop.findFirst({
        where: { ownerId: decoded.userId },
      });

      if (!shop) {
        return NextResponse.json({ error: 'Shop not found' }, { status: 404 });
      }

      whereClause.shopId = shop.id;
    } else if (shopId) {
      whereClause.shopId = shopId;
    }

    const refundRequests = await prisma.printJob.findMany({
      where: whereClause,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        shop: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    }) as any;

    return NextResponse.json({ refundRequests });
  } catch (error: any) {
    console.error('Fetch refund requests error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch refund requests' },
      { status: 500 }
    );
  }
}

// Approve or reject refund (for shop owners/admins)
export async function PATCH(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const token = authHeader.split(' ')[1];
    let decoded: any;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch (error) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const { jobId, action, rejectionReason } = await request.json();

    if (!jobId || !['APPROVE', 'REJECT'].includes(action)) {
      return NextResponse.json(
        { error: 'Job ID and valid action (APPROVE/REJECT) are required' },
        { status: 400 }
      );
    }

    // Fetch the job
    const job = await prisma.printJob.findUnique({
      where: { id: jobId },
      include: {
        shop: {
          select: {
            id: true,
            ownerId: true,
            name: true,
          },
        },
      },
    }) as any;

    if (!job) {
      return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }

    // Verify authorization - only shop owner or admin can approve/reject
    if (decoded.role === 'SHOP_OWNER' && job.shop.ownerId !== decoded.userId) {
      return NextResponse.json(
        { error: 'You can only manage refunds for your own shop' },
        { status: 403 }
      );
    }

    // Check if refund is in REQUESTED status
    if (job.refundStatus !== 'REQUESTED') {
      return NextResponse.json(
        { error: 'Refund must be in REQUESTED status to be approved or rejected' },
        { status: 400 }
      );
    }

    if (action === 'APPROVE') {
      // Approve refund - process payment
      const updatedJob = await prisma.$transaction(async (tx: any) => {
        const updated = await tx.printJob.update({
          where: { id: jobId },
          data: {
            refundStatus: 'PROCESSED',
            refundProcessedAt: new Date(),
            paymentStatus: 'REFUNDED',
            status: 'CANCELLED',
          },
        });

        // Create refund transaction record
        if (job.totalAmount > 0) {
          await tx.transaction.create({
            data: {
              jobId: jobId,
              shopId: job.shopId,
              type: 'REFUND',
              amount: job.totalAmount,
              status: 'REFUNDED',
              metadata: {
                reason: job.refundReason,
                approvedBy: decoded.userId,
                approvalTimestamp: new Date().toISOString(),
                approvalNote: rejectionReason || null,
              },
            },
          });
        }

        return updated;
      });

      return NextResponse.json({
        message: 'Refund approved and processed successfully!',
        job: {
          id: updatedJob.id,
          refundStatus: updatedJob.refundStatus,
          paymentStatus: updatedJob.paymentStatus,
          status: updatedJob.status,
        },
      });
    } else {
      // Reject refund
      const updatedJob = await prisma.printJob.update({
        where: { id: jobId },
        data: {
          refundStatus: 'REJECTED',
          refundProcessedAt: new Date(),
          refundReason: `${job.refundReason} [REJECTED: ${rejectionReason || 'No reason provided'}]`,
        } as any,
      }) as any;

      return NextResponse.json({
        message: 'Refund rejected successfully.',
        job: {
          id: updatedJob.id,
          refundStatus: updatedJob.refundStatus,
          refundReason: updatedJob.refundReason,
        },
      });
    }
  } catch (error: any) {
    console.error('Refund approval error:', error);
    return NextResponse.json(
      { error: 'Failed to process refund approval' },
      { status: 500 }
    );
  }
}
