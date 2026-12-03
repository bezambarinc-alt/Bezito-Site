'use client'

import { useDrawers } from '@/components/layout/DrawerContext'
import { useInquiryDeepLink } from './useInquiryDeepLink'
import styles from '@/app/(public)/consultation/page.module.css'

/**
 * Four ways to speak with Bez. Visit + Virtual open the InquiryDrawer pre-set;
 * Chat opens Zoho SalesIQ (falls back to the drawer); Call dials the atelier.
 * URL deep links (?inquiry= / ?piece=) handled by useInquiryDeepLink.
 */
export default function ConsultationOptions() {
  const { openInquiryDrawer } = useDrawers()
  useInquiryDeepLink()

  function openChat() {
    const zsiq = (window as Window & { $zoho?: { salesiq?: { floatwindow?: { visible: (s: string) => void } } } }).$zoho?.salesiq?.floatwindow
    if (zsiq) zsiq.visible('show')
    else openInquiryDrawer({})
  }

  return (
    <div className={styles.options}>
      <button type="button" className={styles.option} onClick={() => openInquiryDrawer({ intent: 'In Person Appointment' })}>
        <span className={styles.optionTitle}>Visit the Atelier</span>
        <span className={styles.optionText}>
          Sit across the table from Bez at 611 Wilshire. See the stones in daylight, try them on your hand, and talk through what you want.
        </span>
        <span className={styles.optionCta}>Request a Visit</span>
      </button>

      <button type="button" className={styles.option} onClick={() => openInquiryDrawer({ intent: 'Virtual Appointment' })}>
        <span className={styles.optionTitle}>Meet by Video</span>
        <span className={styles.optionText}>
          Wherever you are. Stones on camera, sketches on screen, and the same conversation you would have in Los Angeles.
        </span>
        <span className={styles.optionCta}>Request a Video Call</span>
      </button>

      <a href="tel:2136299191" className={styles.option}>
        <span className={styles.optionTitle}>Call the Atelier</span>
        <span className={styles.optionText}>
          (213) 629-9191. Monday through Friday, 10 AM to 6 PM Pacific.
        </span>
        <span className={styles.optionCta}>Call Now</span>
      </a>

      <button type="button" className={styles.option} onClick={openChat}>
        <span className={styles.optionTitle}>Atelier Chat</span>
        <span className={styles.optionText}>
          A quick question about a piece, a size, or a stone. Answered by the atelier.
        </span>
        <span className={styles.optionCta}>Start a Chat</span>
      </button>
    </div>
  )
}
