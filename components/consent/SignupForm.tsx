'use client'

import { useEffect, useState } from 'react'
import { trackSignup } from '@/lib/analytics'
import { getAttributionString } from '@/lib/attribution'
import ConsentFields from './ConsentFields'
import EmailHint, { useEmailField } from './EmailHint'
import styles from './SignupForm.module.css'

/**
 * /l/texts form — one-off TEXT sign-up for email-campaign recipients. Visitors arrive from Zoho email campaigns whose
 * link carries ?e=$[EMAIL]$; the root layout stashes it in sessionStorage
 * (ba_subscriber_email) and strips it from the URL before analytics load.
 * Known subscriber → only mobile + SMS consent. Unknown visitor → email field
 * too (needed to match the CRM record; Zoho's API requires an email).
 */
export default function SignupForm() {
  const emailField = useEmailField()
  const email = emailField.value
  const setEmail = emailField.setValue
  const [known, setKnown] = useState(false)
  useEffect(() => {
    try {
      const e = sessionStorage.getItem('ba_subscriber_email')
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of client-only storage
      if (e) { setEmail(e); setKnown(true) }
    } catch { /* storage blocked */ }
  }, [setEmail])
  const [phone, setPhone] = useState('')
  const [smsConsent, setSmsConsent] = useState(false)
  const [company, setCompany] = useState('') // honeypot
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [err, setErr] = useState<{ field?: string; msg: string } | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!known && !emailField.check.valid) { setErr({ field: 'email', msg: emailField.check.error || 'Please enter a valid email address.' }); return }
    if (!smsConsent) { setErr({ field: 'consent', msg: 'Please check the box to agree to receive texts.' }); return }
    setStatus('loading')
    try {
      const res = await fetch('/api/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, phone, emailConsent: false, smsConsent, company, source: 'signup_page', pagePath: '/l/texts', attribution: getAttributionString() }),
      })
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; field?: string; confirmSent?: boolean }
      if (!res.ok) { setErr({ field: j.field, msg: j.error ?? 'Something went wrong. Please try again.' }); setStatus('error'); return }
      setStatus('done')
      trackSignup({ method: 'sms', form: 'texts_page', page_slug: 'l/texts' })
    } catch {
      setErr({ msg: 'Something went wrong. Please try again.' }); setStatus('error')
    }
  }

  if (status === 'done') {
    return (
      <p className={styles.success}>
        Thank you — you&rsquo;re signed up for texts from Bez Ambar. Texts will begin once our messaging program launches.
      </p>
    )
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <input type="text" name="company" value={company} onChange={e => setCompany(e.target.value)} className={styles.hp} tabIndex={-1} autoComplete="off" aria-hidden="true" />
      {!known && (
      <label className={styles.field}>
        <span className={styles.srOnly}>Email address</span>
        <input className={`${styles.input}${err?.field === 'email' ? ` ${styles.inputErr}` : ''}`} type="email" placeholder="Email Address" required
          {...emailField.inputProps} autoComplete="email" aria-invalid={err?.field === 'email' || emailField.invalid} />
        <EmailHint field={emailField} />
      </label>
      )}
      <label className={styles.field}>
        <span className={styles.srOnly}>Mobile number (US)</span>
        <input className={`${styles.input}${err?.field === 'phone' ? ` ${styles.inputErr}` : ''}`} type="tel" placeholder="Mobile Number (US)" required
          value={phone} onChange={e => setPhone(e.target.value)} autoComplete="tel" aria-invalid={err?.field === 'phone'} />
      </label>

      <div className={styles.consent}>
        <ConsentFields email={false} sms={smsConsent} onEmail={() => {}} onSms={setSmsConsent}
          phone={phone} alwaysShowSms smsOnly smsError={err?.field === 'phone' ? err.msg : undefined} />
      </div>

      {err && err.field !== 'phone' && <p className={styles.err} role="alert">{err.msg}</p>}

      <button className={styles.submit} type="submit" disabled={status === 'loading'}>
        {status === 'loading' ? 'Signing up…' : 'Sign Up for Texts'}
      </button>
      <p className={styles.fine}>
        US mobile numbers only. See our <a href="/terms#text-messaging">Terms</a> and <a href="/privacy-policy#text-messaging">Privacy Policy</a>.
      </p>
    </form>
  )
}
