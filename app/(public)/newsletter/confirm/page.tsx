import type { Metadata } from 'next'
import Link from 'next/link'
import { confirmEmailConsent } from '@/lib/marketing'
import ConfirmedEvent from '@/components/consent/ConfirmedEvent'
import styles from './page.module.css'

export const metadata: Metadata = {
  title: 'Confirm Your Subscription',
  robots: { index: false, follow: false },
}
export const dynamic = 'force-dynamic'

/**
 * Double opt-in confirmation. The GET only renders a button — confirming is a
 * POST (server action) so email link scanners that prefetch URLs can't confirm
 * on the subscriber's behalf.
 */
export default async function ConfirmPage({ searchParams }: { searchParams: Promise<{ token?: string; done?: string }> }) {
  const { token = '', done } = await searchParams

  async function confirm(formData: FormData) {
    'use server'
    const t = String(formData.get('token') ?? '')
    const result = await confirmEmailConsent(t)
    const { redirect } = await import('next/navigation')
    redirect(`/newsletter/confirm?done=${result}`)
  }

  const message =
    done === 'confirmed' ? 'Thank you. You are on the list — word from the atelier will follow.'
    : done === 'already' ? 'You have already confirmed. Thank you.'
    : done === 'invalid' ? 'This link has expired or is not valid. You can sign up again from the newsletter form at the bottom of any page.'
    : null

  return (
    <main className={styles.confirmPage}>
      <div className={styles.confirmInner}>
        <p className={styles.wordmark}>BEZ AMBAR</p>
        {message ? (
          <>
            {done === 'confirmed' && <ConfirmedEvent />}
            <h1 className={styles.heading}>{done === 'invalid' ? 'Link Expired' : 'Subscription Confirmed'}</h1>
            <p className={styles.sub}>{message}</p>
            <Link href="/" className={styles.submit}>
              Return to Bez Ambar
            </Link>
          </>
        ) : (
          <form action={confirm}>
            <h1 className={styles.heading}>Confirm Your Subscription</h1>
            <p className={styles.sub}>One click to receive word from the atelier — new pieces, new cuts, and private appointments.</p>
            <input type="hidden" name="token" value={token} />
            <button type="submit" className={styles.submit}>Confirm</button>
          </form>
        )}
      </div>
    </main>
  )
}
