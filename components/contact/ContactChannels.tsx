'use client'

import { useState } from 'react'
import { useDrawers } from '@/components/layout/DrawerContext'
import { type InquiryIntent } from '@/lib/data/inquiry-constants'
import { useInquiryDeepLink } from './useInquiryDeepLink'
import styles from '@/components/layout/ConciergeDrawer.module.css'

/**
 * Contact channel list — same rows/accordion as the Concierge drawer.
 * Every channel routes into the existing drawers (the inquiry form lives in
 * InquiryDrawer only). URL deep links (?inquiry= / ?piece=) via useInquiryDeepLink.
 */
export default function ContactChannels() {
  const { openInquiryDrawer } = useDrawers()
  const [apptOpen, setApptOpen] = useState(false)
  useInquiryDeepLink()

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
    <ul className={styles.list} role="list">

      <li>
        <button type="button" className={styles.row} onClick={openChat}>
          <span className={styles.rowIcon} aria-hidden>
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <path d="M15 2H3a1 1 0 00-1 1v9a1 1 0 001 1h3.5l2.5 2.5 2.5-2.5H15a1 1 0 001-1V3a1 1 0 00-1-1z" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" />
            </svg>
          </span>
          <span className={styles.rowLabel}>Atelier Chat</span>
          <span className={styles.rowChevron} aria-hidden>›</span>
        </button>
      </li>

      <li>
        <a href="tel:2136299191" className={styles.row}>
          <span className={styles.rowIcon} aria-hidden>
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <path d="M4 2.5c-.3 0-.5.1-.7.3L2.1 4c-.8.8-.8 2 0 2.9 1.3 2 3 3.7 5 5 1 .7 2.3.7 3.1-.1l1.2-1.2c.4-.4.4-1 0-1.4L9.8 7.6c-.4-.4-1-.4-1.4 0l-.5.5c-.2.2-.4.2-.6 0C6.5 7.4 5.8 6.7 5.4 6c-.2-.2-.2-.4 0-.6l.5-.5c.4-.4.4-1 0-1.4L4.7 2.8c-.2-.2-.4-.3-.7-.3z" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" />
            </svg>
          </span>
          <span className={styles.rowLabel}>Call Us (213) 629-9191</span>
          <span className={styles.rowChevron} aria-hidden>›</span>
        </a>
      </li>

      <li className={`${styles.expandWrap} ${apptOpen ? styles.expandOpen : ''}`}>
        <button type="button" className={styles.row} onClick={() => setApptOpen((v) => !v)} aria-expanded={apptOpen}>
          <span className={styles.rowIcon} aria-hidden>
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <rect x="2" y="4" width="14" height="12" rx="1.2" stroke="currentColor" strokeWidth="1.1" />
              <path d="M2 8h14" stroke="currentColor" strokeWidth="1.1" />
              <path d="M6 2v3M12 2v3" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
              <circle cx="6.5" cy="12" r=".9" fill="currentColor" />
              <circle cx="9" cy="12" r=".9" fill="currentColor" />
              <circle cx="11.5" cy="12" r=".9" fill="currentColor" />
            </svg>
          </span>
          <span className={styles.rowLabel}>Book an Appointment</span>
          <span className={`${styles.rowChevron} ${apptOpen ? styles.chevronOpen : ''}`} aria-hidden>›</span>
        </button>
        <ul className={styles.subList} role="list">
          <li>
            <button type="button" className={`${styles.row} ${styles.rowSub}`} onClick={() => inquiry('In Person Appointment')}>
              <span className={styles.rowLabel}>Visit the Atelier</span>
              <span className={styles.rowChevron} aria-hidden>›</span>
            </button>
          </li>
          <li>
            <button type="button" className={`${styles.row} ${styles.rowSub}`} onClick={() => inquiry('Virtual Appointment')}>
              <span className={styles.rowLabel}>Virtual Appointment</span>
              <span className={styles.rowChevron} aria-hidden>›</span>
            </button>
          </li>
        </ul>
      </li>

      <li>
        <button type="button" className={styles.row} onClick={() => inquiry('Commission a Piece')}>
          <span className={styles.rowIcon} aria-hidden>
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <path d="M4.5 2.5h9l3 3.5L9 16 1.5 6z" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" />
              <path d="M1.5 6h15M6.5 6L9 16l2.5-10M6.5 6L9 2.5 11.5 6" stroke="currentColor" strokeWidth="0.8" strokeLinejoin="round" />
            </svg>
          </span>
          <span className={styles.rowLabel}>Commission a Piece</span>
          <span className={styles.rowChevron} aria-hidden>›</span>
        </button>
      </li>

      <li>
        <button type="button" className={styles.row} onClick={() => inquiry()}>
          <span className={styles.rowIcon} aria-hidden>
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <rect x="2" y="3.5" width="14" height="11" rx="1" stroke="currentColor" strokeWidth="1.1" />
              <path d="M2.5 4.5L9 9.5l6.5-5" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" />
            </svg>
          </span>
          <span className={styles.rowLabel}>Email Us</span>
          <span className={styles.rowChevron} aria-hidden>›</span>
        </button>
      </li>

    </ul>
  )
}
