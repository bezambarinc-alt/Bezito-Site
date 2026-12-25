'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { track, trackSignup } from '@/lib/analytics'
import { getAttributionString } from '@/lib/attribution'
import { useDrawers } from '@/components/layout/DrawerContext'
import EmailHint, { useEmailField } from '@/components/consent/EmailHint'
import {
  ACTIVE_MS_KEY,
  POPUP_KEY,
  SHOW_AFTER_MS,
  markNewsletterSubscribed,
  markPopupDismissed,
  popupExcludedPath,
  popupSuppressed,
} from '@/lib/newsletter-popup'
import styles from './NewsletterPopup.module.css'

const TICK_MS = 1000

declare global { interface Window { pagesense?: unknown[] } }

/** PageSense custom events (create matching Custom Event goals in PageSense). */
function pagesenseEvent(name: string) {
  try {
    window.pagesense = window.pagesense || []
    window.pagesense.push(['trackEvent', name])
  } catch { /* tracking never blocks the popup */ }
}

/** Cookie banner still awaiting a choice (or its preferences panel is open). */
function consentPending(): boolean {
  const html = document.documentElement
  if (html.classList.contains('show--consent') || html.classList.contains('show--preferences')) return true
  return !/(?:^|;\s*)cc_cookie=/.test(document.cookie)
}

function readActiveMs(): number {
  try {
    return Number(sessionStorage.getItem(ACTIVE_MS_KEY)) || 0
  } catch {
    return 0
  }
}

/**
 * "A Word from the Atelier" sign-up card. Appears after 45s of visible time on
 * the site this session (counted across pages, paused while the cookie banner
 * is open). Closed: hidden for the rest of the session. Signed up: never again.
 * Replaces the Zoho PageSense popup; PageSense still tracks it via custom events
 * newsletter_popup_viewed / newsletter_popup_signup. Posts to the same /api/signup double opt-in
 * path as the footer newsletter, so subscribers get the same confirm email and
 * land in the same Zoho Campaigns list after confirming.
 */
export default function NewsletterPopup() {
  const pathname = usePathname() ?? '/'
  const { active: drawer } = useDrawers()
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [errorMsg, setErrorMsg] = useState('')
  const emailField = useEmailField()
  const email = emailField.value
  const dialogRef = useRef<HTMLDivElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  const shownRef = useRef(false)

  const excluded = popupExcludedPath(pathname)
  const blockedRef = useRef(false)
  useEffect(() => { blockedRef.current = excluded || drawer !== null }, [excluded, drawer])

  // Accumulate active time; open once the threshold is reached and nothing blocks.
  useEffect(() => {
    if (shownRef.current || popupSuppressed()) return
    const id = window.setInterval(() => {
      if (shownRef.current) { window.clearInterval(id); return }
      if (document.visibilityState !== 'visible') return
      if (consentPending()) return // timer pauses until the cookie banner is answered
      let ms = readActiveMs()
      if (ms < SHOW_AFTER_MS) {
        ms += TICK_MS
        try { sessionStorage.setItem(ACTIVE_MS_KEY, String(ms)) } catch { /* storage blocked */ }
      }
      if (ms < SHOW_AFTER_MS || blockedRef.current) return
      if (popupSuppressed()) { window.clearInterval(id); return }
      shownRef.current = true
      window.clearInterval(id)
      returnFocus.current = document.activeElement as HTMLElement | null
      setOpen(true)
      track('popup_shown', { popup: 'newsletter', page_slug: window.location.pathname.slice(1) || 'home' })
      pagesenseEvent('newsletter_popup_viewed')
    }, TICK_MS)
    return () => window.clearInterval(id)
  }, [])

  // Hide (without recording a dismissal) if the visitor navigates to an excluded page or opens a drawer.
  const visible = open && !excluded && drawer === null

  useEffect(() => {
    if (visible) dialogRef.current?.focus()
  }, [visible])

  const close = useCallback((reason: 'close_button' | 'escape' | 'after_success') => {
    setOpen(false)
    if (reason !== 'after_success') {
      markPopupDismissed()
      track('popup_dismiss', { popup: 'newsletter', method: reason })
    }
    const el = returnFocus.current
    if (el && typeof el.focus === 'function' && document.contains(el)) el.focus()
  }, [])

  useEffect(() => {
    if (!visible) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close(status === 'success' ? 'after_success' : 'escape')
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [visible, close, status])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email) { setStatus('error'); setErrorMsg('Please enter your email address.'); return }
    if (!emailField.check.valid) { setStatus('error'); setErrorMsg(emailField.check.error || 'Please check this email address.'); return }
    setStatus('loading')
    try {
      const res = await fetch('/api/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          emailConsent: true,
          smsConsent: false,
          // Same source as the footer form: same consent text ("Word from the
          // Atelier"), same double opt-in, same CRM/Campaigns path. The popup is
          // told apart in GA4 via form: 'popup'.
          source: 'footer_newsletter',
          pagePath: pathname,
          attribution: getAttributionString(),
        }),
      })
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string }
        throw new Error(j.error || 'Request failed')
      }
      setStatus('success')
      markNewsletterSubscribed()
      try { localStorage.setItem(POPUP_KEY, JSON.stringify({ state: 'subscribed', at: Date.now() })) } catch { /* storage blocked */ }
      trackSignup({ method: 'email', form: 'popup', page_slug: pathname.slice(1) || 'home' })
      pagesenseEvent('newsletter_popup_signup')
    } catch (err) {
      setStatus('error')
      const m = (err as Error).message
      setErrorMsg(m && m !== 'Request failed' ? m : 'Something went wrong. Please try again.')
    }
  }

  if (!visible) return null

  return (
    <div
      ref={dialogRef}
      className={styles.card}
      data-newsletter-popup="" /* hides the SalesIQ bubble under the mobile sheet (globals.css) */
      role="dialog"
      aria-modal="false"
      aria-labelledby="nl-popup-title"
      aria-describedby="nl-popup-lede"
      tabIndex={-1}
    >
      <button
        type="button"
        className={styles.close}
        onClick={() => close(status === 'success' ? 'after_success' : 'close_button')}
        aria-label="Close newsletter sign-up"
      >
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
          <path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      </button>

      <p className={styles.label}>The Newsletter</p>
      <h2 id="nl-popup-title" className={styles.title}>A Word from the Atelier</h2>

      {status === 'success' ? (
        <p id="nl-popup-lede" className={styles.success} role="status">
          Thank you. You are on the list.
        </p>
      ) : (
        <>
          <p id="nl-popup-lede" className={styles.lede}>New pieces from Bez Ambar, straight to your inbox.</p>
          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            <label className={styles.field}>
              <span className={styles.srOnly}>Email address</span>
              <input
                className={styles.input}
                type="email"
                placeholder="Your email"
                {...emailField.inputProps}
                autoComplete="email"
                required
                disabled={status === 'loading'}
              />
            </label>
            <button className={styles.btn} type="submit" disabled={status === 'loading'}>
              {status === 'loading' ? '…' : 'Join'}
            </button>
          </form>
          <EmailHint field={emailField} />
          {status === 'error' && <p className={styles.error} role="alert">{errorMsg}</p>}
          <p className={styles.fine}>
            By joining, you agree to receive emails from Bez Ambar. Unsubscribe anytime.
            See our <a href="/privacy-policy">Privacy Policy</a>.
          </p>
        </>
      )}
    </div>
  )
}
