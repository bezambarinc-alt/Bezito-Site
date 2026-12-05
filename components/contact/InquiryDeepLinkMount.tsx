'use client'

import { useInquiryDeepLink } from './useInquiryDeepLink'

/** Drop into any server page so ?inquiry= / ?piece= links open the InquiryDrawer. */
export default function InquiryDeepLinkMount() {
  useInquiryDeepLink()
  return null
}
