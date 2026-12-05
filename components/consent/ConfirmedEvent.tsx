'use client'

import { useEffect, useRef } from 'react'
import { track } from '@/lib/analytics'

/** Fires once when a newsletter double opt-in is confirmed (GA4 `sign_up_confirmed`). */
export default function ConfirmedEvent() {
  const fired = useRef(false)
  useEffect(() => {
    if (fired.current) return
    fired.current = true
    track('sign_up_confirmed', { method: 'email' }, { clarity: 'signup_confirmed' })
  }, [])
  return null
}
