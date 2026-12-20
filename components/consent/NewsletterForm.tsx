'use client'

import { useState } from 'react'
import { trackSignup } from '@/lib/analytics'
import { getAttributionString } from '@/lib/attribution'
import { markNewsletterSubscribed } from '@/lib/newsletter-popup'
import ConsentFields from './ConsentFields'
import EmailHint, { useEmailField } from './EmailHint'
import styles from './SignupForm.module.css'

/**
 * /newsletter form — the evergreen sign-up: name (required), email and/or US
 * mobile, plus separate unchecked email + SMS consent boxes. Email opt-ins get a
 * confirmation email (/newsletter/confirm); SMS consent is recorded immediately.
 */
export default function NewsletterForm() {
  const [name, setName] = useState('')
  const emailField = useEmailField()
  const email = emailField.value
  const [phone, setPhone] = useState('')
  const [emailConsent, setEmailConsent] = useState(false)
  const [smsConsent, setSmsConsent] = useState(false)
  const [company, setCompany] = useState('') // honeypot
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [err, setErr] = useState<{ field?: string; msg: string } | null>(null)
  const [confirmSent, setConfirmSent] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!name.trim()) { setErr({ field: 'name', msg: 'Please enter your name.' }); return }
    if (!email.trim() && !phone.trim()) { setErr({ field: 'email', msg: 'Please enter your email, mobile number, or both.' }); return }
    if (email.trim() && !emailField.check.valid) { setErr({ field: 'email', msg: emailField.check.error || 'Please check this email address.' }); return }
    if (!emailConsent && !smsConsent) { setErr({ field: 'consent', msg: 'Please choose email, text, or both.' }); return }
    if (emailConsent && !email.trim()) { setErr({ field: 'email', msg: 'Please enter your email address to receive emails.' }); return }
    setStatus('loading')
    try {
      const res = await fetch('/api/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone, emailConsent, smsConsent, company, source: 'newsletter_page', pagePath: '/newsletter', attribution: getAttributionString() }),
      })
      const j = (await res.json().catch(() => ({}))) as { error?: string; field?: string; confirmSent?: boolean }
      if (!res.ok) { setErr({ field: j.field, msg: j.error ?? 'Something went wrong. Please try again.' }); setStatus('error'); return }
      setConfirmSent(!!j.confirmSent)
      setStatus('done')
      if (emailConsent) markNewsletterSubscribed()
      trackSignup({ method: emailConsent && smsConsent ? 'email_sms' : smsConsent ? 'sms' : 'email', form: 'newsletter_page', page_slug: 'newsletter' })
    } catch {
      setErr({ msg: 'Something went wrong. Please try again.' }); setStatus('error')
    }
  }

  if (status === 'done') {
    return (
      <p className={styles.success}>
        {confirmSent ? 'Almost there — please check your inbox to confirm your subscription.' : 'Thank you — you are on the list.'}
        {smsConsent && ' Texts will begin once our messaging program launches.'}
      </p>
    )
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <input type="text" name="company" value={company} onChange={e => setCompany(e.target.value)} className={styles.hp} tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <label className={styles.field}>
        <span className={styles.srOnly}>First and last name</span>
        <input className={`${styles.input}${err?.field === 'name' ? ` ${styles.inputErr}` : ''}`} placeholder="First and Last Name" required
          value={name} onChange={e => setName(e.target.value)} autoComplete="name" aria-invalid={err?.field === 'name'} />
      </label>
      <label className={styles.field}>
        <span className={styles.srOnly}>Email address</span>
        <input className={`${styles.input}${err?.field === 'email' ? ` ${styles.inputErr}` : ''}`} type="email" placeholder="Email Address"
          {...emailField.inputProps} autoComplete="email" aria-invalid={err?.field === 'email' || emailField.invalid} />
        <EmailHint field={emailField} />
      </label>
      <label className={styles.field}>
        <span className={styles.srOnly}>Mobile number (US)</span>
        <input className={`${styles.input}${err?.field === 'phone' ? ` ${styles.inputErr}` : ''}`} type="tel" placeholder="Mobile Number (US)"
          value={phone} onChange={e => setPhone(e.target.value)} autoComplete="tel" aria-invalid={err?.field === 'phone'} />
      </label>

      <div className={styles.consent}>
        <ConsentFields email={emailConsent} sms={smsConsent} onEmail={setEmailConsent} onSms={setSmsConsent}
          phone={phone} alwaysShowSms requiredChoice smsError={err?.field === 'phone' ? err.msg : undefined} />
      </div>

      {err && err.field !== 'phone' && <p className={styles.err} role="alert">{err.msg}</p>}

      <button className={styles.submit} type="submit" disabled={status === 'loading'}>
        {status === 'loading' ? 'Signing up…' : 'Sign Up'}
      </button>
      <p className={styles.fine}>
        Email sign-ups receive a confirmation email. See our <a href="/privacy-policy">Privacy Policy</a> and <a href="/terms">Terms</a>.
      </p>
    </form>
  )
}
