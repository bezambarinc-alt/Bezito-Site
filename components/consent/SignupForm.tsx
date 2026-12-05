'use client'

import { useState } from 'react'
import { track } from '@/lib/analytics'
import { getAttributionString } from '@/lib/attribution'
import ConsentFields from './ConsentFields'
import styles from './SignupForm.module.css'

/**
 * /signup form — TEXT sign-up (visitors arrive from email campaigns, so email
 * opt-in isn't offered here). Name, email (needed to match the CRM record and
 * required by Zoho's API), US mobile + unchecked SMS consent box (required to submit).
 */
export default function SignupForm() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [smsConsent, setSmsConsent] = useState(false)
  const [company, setCompany] = useState('') // honeypot
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [err, setErr] = useState<{ field?: string; msg: string } | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!smsConsent) { setErr({ field: 'consent', msg: 'Please check the box to agree to receive texts.' }); return }
    setStatus('loading')
    try {
      const res = await fetch('/api/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone, emailConsent: false, smsConsent, company, source: 'signup_page', pagePath: '/signup', attribution: getAttributionString() }),
      })
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; field?: string; confirmSent?: boolean }
      if (!res.ok) { setErr({ field: j.field, msg: j.error ?? 'Something went wrong. Please try again.' }); setStatus('error'); return }
      setStatus('done')
      track('sign_up', { method: 'sms', page_slug: 'signup' },
        { fb: ['CompleteRegistration'], clarity: 'signup_page' })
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
      <label className={styles.field}>
        <span className={styles.srOnly}>First and last name</span>
        <input className={styles.input} placeholder="First and Last Name" value={name} onChange={e => setName(e.target.value)} autoComplete="name" />
      </label>
      <label className={styles.field}>
        <span className={styles.srOnly}>Email address</span>
        <input className={`${styles.input}${err?.field === 'email' ? ` ${styles.inputErr}` : ''}`} type="email" placeholder="Email Address" required
          value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" aria-invalid={err?.field === 'email'} />
      </label>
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
