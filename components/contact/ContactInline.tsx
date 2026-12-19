'use client'

import { useState } from 'react'
import { usePathname } from 'next/navigation'
import { InquiryForm } from '@/components/layout/InquiryDrawer'
import { track } from '@/lib/analytics'
import { useInquiryDeepLink } from './useInquiryDeepLink'
import styles from './ContactInline.module.css'

const PHONE_DISPLAY = '(213) 629-9191'
const PHONE_TEL = '+12136299191'
// WhatsApp needs the full international number, digits only.
const WHATSAPP = '12136299191'
const WA_TEXT = encodeURIComponent('Hi Bez Ambar, I have a question about ')

/**
 * Contact page body: quick-contact buttons (Text / WhatsApp / Call) above the
 * inquiry form, which is rendered inline (no drawer) so it is the first thing
 * visitors see. ?inquiry= / ?piece= deep links still open the drawer.
 */
export default function ContactInline() {
  const pathname = usePathname() ?? '/contact'
  const [formKey, setFormKey] = useState(0)
  useInquiryDeepLink()

  const tap = (channel: string) => () => track('contact_click', { channel, page_slug: 'contact' })

  return (
    <div className={styles.wrap}>
      <div className={styles.quick} role="group" aria-label="Contact us directly">
        <a href={`sms:${PHONE_TEL}`} className={styles.btn} onClick={tap('sms')}>
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
            <path d="M3 3.5h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H8l-3.5 2.5V12.5H3a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1z" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" />
          </svg>
          <span>Text Us</span>
        </a>
        <a href={`https://wa.me/${WHATSAPP}?text=${WA_TEXT}`} className={styles.btn} target="_blank" rel="noopener noreferrer" onClick={tap('whatsapp')}>
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
            <path d="M9 1.8a7.2 7.2 0 0 0-6.2 10.9L1.9 16.2l3.6-.9A7.2 7.2 0 1 0 9 1.8z" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" />
            <path d="M6.4 5.6c.2-.4.4-.4.6-.4h.4c.1 0 .3 0 .4.3l.6 1.4c0 .1 0 .3-.1.4l-.4.5c-.1.1-.1.3 0 .4.6 1 1.4 1.7 2.4 2.2.1.1.3.1.4 0l.5-.6c.1-.1.3-.2.4-.1l1.4.7c.2.1.2.2.2.3 0 .3-.1.9-.5 1.2-.4.4-1 .6-1.6.5-2.3-.6-4.2-2.4-4.9-4.7-.2-.6 0-1.3.2-1.9z" fill="currentColor" />
          </svg>
          <span>WhatsApp</span>
        </a>
        <a href={`tel:${PHONE_TEL}`} className={styles.btn} onClick={tap('call')}>
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
            <path d="M4 2.5c-.3 0-.5.1-.7.3L2.1 4c-.8.8-.8 2 0 2.9 1.3 2 3 3.7 5 5 1 .7 2.3.7 3.1-.1l1.2-1.2c.4-.4.4-1 0-1.4L9.8 7.6c-.4-.4-1-.4-1.4 0l-.5.5c-.2.2-.4.2-.6 0C6.5 7.4 5.8 6.7 5.4 6c-.2-.2-.2-.4 0-.6l.5-.5c.4-.4.4-1 0-1.4L4.7 2.8c-.2-.2-.4-.3-.7-.3z" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" />
          </svg>
          <span>Call</span>
        </a>
      </div>
      <p className={styles.quickNote}>{PHONE_DISPLAY} · Monday–Friday, 10 AM–6 PM PT</p>

      <div className={styles.divider}><span>or send us a message</span></div>

      <div className={styles.form}>
        <InquiryForm
          key={formKey}
          prefill={{ intent: 'General Inquiry' }}
          pathname={pathname}
          onClose={() => setFormKey((k) => k + 1)}
          source="contact_page"
          hideContactBlock
          doneLabel="Send Another Message"
        />
      </div>
    </div>
  )
}
