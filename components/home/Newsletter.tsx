'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { track } from '@/lib/analytics'
import { getAttributionString } from '@/lib/attribution'
import styles from './Newsletter.module.css'

/**
 * Footer newsletter ("Word from the Atelier"). Email-only, double opt-in:
 * /api/signup records the request and emails a confirm link; the subscriber is
 * added to Zoho Campaigns "Consumers - All" only after confirming.
 */
export default function Newsletter({ slim = false }: { slim?: boolean }) {
  const pathname = usePathname() ?? '/'
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [errorMsg, setErrorMsg] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email) return
    setStatus('loading')
    try {
      const res = await fetch('/api/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          emailConsent: true,
          smsConsent: false,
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
      track('sign_up', { method: 'newsletter', page_slug: pathname.slice(1) || 'home' },
        { fb: ['CompleteRegistration'], clarity: 'newsletter_signup' })
    } catch (err) {
      setStatus('error')
      setErrorMsg((err as Error).message && (err as Error).message !== 'Request failed'
        ? (err as Error).message
        : 'Something went wrong. Try again or email us directly.')
    }
  }

  return (
    <section className={`${styles.section}${slim ? ` ${styles.sectionSlim}` : ''}`}>
      <div className={styles.inner}>
        <h2 className={styles.title}>Word from the Atelier.</h2>
        <p className={styles.lede}>
          Now and then I send word from the bench — a new cut, a stone that stopped me, a piece just finished.
          If that speaks to you, come along.
        </p>

        {status === 'success' ? (
          <p className={styles.successMsg}>Almost there — please check your inbox to confirm your subscription.</p>
        ) : (
          <>
          <form className={styles.form} onSubmit={handleSubmit}>
            <input
              className={styles.input}
              type="email"
              placeholder="Your email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              disabled={status === 'loading'}
              aria-label="Your email"
            />
            <button className={styles.btn} type="submit" disabled={status === 'loading'}>
              {status === 'loading' ? '…' : 'Join'}
            </button>
            {status === 'error' && <p className={styles.errorMsg}>{errorMsg}</p>}
          </form>
          <p className={styles.disclosure}>
            By joining, you agree to receive marketing emails from Bez Ambar. Unsubscribe anytime.
            See our <a href="/privacy-policy">Privacy Policy</a>. Prefer texts? <Link href="/l/texts">Sign up for texts</Link>.
          </p>
          </>
        )}
      </div>
    </section>
  )
}
