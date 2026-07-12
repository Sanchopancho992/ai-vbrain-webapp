import { useEffect, useRef } from 'react'

export const useTokenRefresh = () => {
  const intervalRef = useRef<NodeJS.Timeout | null>(null)

  const refreshToken = async () => {
    try {
      await fetch((process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/') + 'api/refresh-token', {
        method: 'POST',
        credentials: 'include'
      })
    } catch (error) {
      console.error('Token refresh failed:', error)
    }
  }

  const startRefresh = () => {
    if (!intervalRef.current) {
      intervalRef.current = setInterval(refreshToken, 15 * 60 * 1000)
    }
  }

  const stopRefresh = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
  }

  useEffect(() => {
    startRefresh()

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopRefresh()
      } else {
        refreshToken() // Refresh immediately when returning
        startRefresh()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      stopRefresh()
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])
}