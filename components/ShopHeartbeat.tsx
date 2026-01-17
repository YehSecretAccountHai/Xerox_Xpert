'use client'

import { useEffect, useRef } from 'react'

interface ShopHeartbeatProps {
  shopId: string
}

export default function ShopHeartbeat({ shopId }: ShopHeartbeatProps) {
  const intervalRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    const updateStatus = async (isOnline: boolean) => {
      try {
        const token = localStorage.getItem('token')
        if (!token) return

        await fetch('/api/shop/status', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            shopId,
            isOnline,
          }),
        })
      } catch (error) {
        console.error('Failed to update shop status:', error)
      }
    }

    // Set online when component mounts
    updateStatus(true)

    // Send heartbeat every 2 minutes
    intervalRef.current = setInterval(() => {
      updateStatus(true)
    }, 2 * 60 * 1000)

    // Set offline when page is about to unload
    const handleBeforeUnload = () => {
      updateStatus(false)
    }

    window.addEventListener('beforeunload', handleBeforeUnload)

    // Cleanup
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
      updateStatus(false)
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  }, [shopId])

  return null // This component doesn't render anything
}
