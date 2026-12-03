'use client'

import { useEffect } from 'react'
import { useDrawers } from '@/components/layout/DrawerContext'
import { INQUIRY_INTENTS } from '@/lib/data/inquiry-constants'

/**
 * Opens the InquiryDrawer from URL params so external links (email campaigns)
 * can land directly in the right form:
 *   ?inquiry=<intent>  → drawer pre-set to that intent (case-insensitive;
 *                        unknown values open a blank drawer)
 *   ?piece=<SKU>       → archive-piece inquiry with the SKU attached
 *                        (archive PDP "Inquire About This Piece")
 */
export function useInquiryDeepLink() {
  const { openInquiryDrawer } = useDrawers()

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const piece = params.get('piece')?.trim().slice(0, 60)
    if (piece) {
      openInquiryDrawer({ intent: 'A Piece from the Archive', sku: piece })
      return
    }
    const raw = params.get('inquiry')
    if (!raw) return
    const intent = INQUIRY_INTENTS.find((i) => i.toLowerCase() === raw.trim().toLowerCase())
    openInquiryDrawer(intent ? { intent } : {})
  }, [openInquiryDrawer])
}
