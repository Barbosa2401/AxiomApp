'use client'

import { useEffect } from 'react'

export default function PwaRegister() {
  useEffect(() => {
    // Only on the real site: avoids interfering with the dev server's hot reload.
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    }
  }, [])
  return null
}
