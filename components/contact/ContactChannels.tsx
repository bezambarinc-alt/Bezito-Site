'use client'

import { useEffect } from 'react'
import { useDrawers } from '@/components/layout/DrawerContext'
import { INQUIRY_INTENTS, type InquiryIntent } from '@/lib/data/inquiry-constants'
import styles from '@/app/(public)/contact/page.module.css'

/**
 * Contact channel row (Tiffany-style icon row). Every channel routes into the
 * existing drawers — the inquiry form lives in InquiryDrawer only.
 *
 * Deep link: /contact?inquiry=<intent> opens the InquiryDrawer pre-set to that
 * intent (used by email campaigns). Unknown values open a blank drawer.
 * /contact?piece=<SKU> (archive PDP CTA) opens it as an archive-piece inquiry.
 */
export default function ContactChannels() {
  const { openInquiryDrawer } = useDrawers()

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    // Archive PDP "Inquire About This Piece" links here as /contact?piece=<SKU>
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

  function inquiry(intent?: InquiryIntent) {
    openInquiryDrawer(intent ? { intent } : {})
  }

  // Open Zoho SalesIQ chat if loaded; otherwise fall back to the inquiry drawer
  function openChat() {
    const zsiq = (window as Window & { $zoho?: { salesiq?: { floatwindow?: { visible: (s: string) => void } } } }).$zoho?.salesiq?.floatwindow
    if (zsiq) zsiq.visible('show')
    else inquiry()
  }

  return (
    <ul className={styles.channels} role="list">
      <li>
        <button type="button" className={styles.channel} onClick={openChat}>
          <span className={styles.channelIcon} aria-hidden>
            <svg width="28" height="28" viewBox="0 0 18 18" fill="none">
              <path d="M15 2H3a1 1 0 00-1 1v9a1 1 0 001 1h3.5l2.5 2.5 2.5-2.5H15a1 1 0 001-1V3a1 1 0 00-1-1z" stroke="currentColor" strokeWidth="0.9" strokeLinejoin="round" />
            </svg>
          </span>
          <span className={styles.channelLabel}>Atelier Chat</span>
        </button>
      </li>
      <li>
        <a href="tel:2136299191" className={styles.channel}>
          <span className={styles.channelIcon} aria-hidden>
            <svg width="28" height="28" viewBox="0 0 18 18" fill="none">
              <path d="M4 2.5c-.3 0-.5.1-.7.3L2.1 4c-.8.8-.8 2 0 2.9 1.3 2 3 3.7 5 5 1 .7 2.3.7 3.1-.1l1.2-1.2c.4-.4.4-1 0-1.4L9.8 7.6c-.4-.4-1-.4-1.4 0l-.5.5c-.2.2-.4.2-.6 0C6.5 7.4 5.8 6.7 5.4 6c-.2-.2-.2-.4 0-.6l.5-.5c.4-.4.4-1 0-1.4L4.7 2.8c-.2-.2-.4-.3-.7-.3z" stroke="currentColor" strokeWidth="0.9" strokeLinejoin="round" />
            </svg>
          </span>
          <span className={styles.channelLabel}>Call Us</span>
        </a>
      </li>
      <li>
        <button type="button" className={styles.channel} onClick={() => inquiry()}>
          <span className={styles.channelIcon} aria-hidden>
            <svg width="28" height="28" viewBox="0 0 18 18" fill="none">
              <rect x="2" y="3.5" width="14" height="11" rx="1" stroke="currentColor" strokeWidth="0.9" />
              <path d="M2.5 4.5L9 9.5l6.5-5" stroke="currentColor" strokeWidth="0.9" strokeLinejoin="round" />
            </svg>
          </span>
          <span className={styles.channelLabel}>Email Us</span>
        </button>
      </li>
      <li>
        <button type="button" className={styles.channel} onClick={() => inquiry('In Person Appointment')}>
          <span className={styles.channelIcon} aria-hidden>
            <svg width="28" height="28" viewBox="0 0 18 18" fill="none">
              <rect x="2" y="4" width="14" height="12" rx="1.2" stroke="currentColor" strokeWidth="0.9" />
              <path d="M2 8h14" stroke="currentColor" strokeWidth="0.9" />
              <path d="M6 2v3M12 2v3" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" />
            </svg>
          </span>
          <span className={styles.channelLabel}>Book an Appointment</span>
        </button>
      </li>
      <li>
        <button type="button" className={styles.channel} onClick={() => inquiry('Commission a Piece')}>
          <span className={styles.channelIcon} aria-hidden>
            <svg width="28" height="28" viewBox="0 0 18 18" fill="none">
              <path d="M4.5 2.5h9l3 3.5L9 16 1.5 6z" stroke="currentColor" strokeWidth="0.9" strokeLinejoin="round" />
              <path d="M1.5 6h15M6.5 6L9 16l2.5-10M6.5 6L9 2.5 11.5 6" stroke="currentColor" strokeWidth="0.6" strokeLinejoin="round" />
            </svg>
          </span>
          <span className={styles.channelLabel}>Commission a Piece</span>
        </button>
      </li>
    </ul>
  )
}
