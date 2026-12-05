'use client'

import { EMAIL_CONSENT_LABEL, SMS_CONSENT_LABEL, SMS_CONSENT_TEXT, toUSE164 } from '@/lib/consent'
import styles from './ConsentFields.module.css'

interface Props {
  email: boolean
  sms: boolean
  onEmail: (v: boolean) => void
  onSms: (v: boolean) => void
  phone: string
  /** Show the SMS box even before a phone is typed (signup page). */
  alwaysShowSms?: boolean
  smsError?: string
  theme?: 'light' | 'dark'
  /** Text-only mode (signup page): hide the email box and the 'optional' legend. */
  smsOnly?: boolean
  /** Sign-up pages: at least one box is required, so drop the '(optional)' hint. */
  requiredChoice?: boolean
}

/**
 * Two separate, unchecked, optional marketing consent boxes (email + SMS).
 * SMS box appears once a phone number is entered; full TCPA/CTIA disclosure
 * is shown directly under it (never hidden). Wording lives in lib/consent.ts.
 */
export default function ConsentFields({ email, sms, onEmail, onSms, phone, alwaysShowSms, smsError, theme = 'light', smsOnly, requiredChoice }: Props) {
  const showSms = alwaysShowSms || phone.replace(/\D/g, '').length >= 7
  const phoneOk = !!toUSE164(phone)
  return (
    <fieldset className={`${styles.group} ${theme === 'dark' ? styles.dark : ''}`}>
      {!smsOnly && (
        <>
          <legend className={styles.legend}>{requiredChoice ? 'Choose how to hear from us' : <>Stay in touch <span className={styles.optional}>(optional)</span></>}</legend>
          <label className={styles.row}>
            <input type="checkbox" name="emailConsent" checked={email} onChange={e => onEmail(e.target.checked)} className={styles.box} />
            <span className={styles.label}>{EMAIL_CONSENT_LABEL}</span>
          </label>
        </>
      )}

      {showSms && (
        <label className={styles.row}>
          <input type="checkbox" name="smsConsent" checked={sms} onChange={e => onSms(e.target.checked)} className={styles.box}
            aria-describedby="sms-disclosure" aria-invalid={!!smsError} />
          <span className={styles.label}>
            {SMS_CONSENT_LABEL}
            <span id="sms-disclosure" className={styles.disclosure}>
              {SMS_CONSENT_TEXT.replace(' See our Terms and Privacy Policy.', ' ')}
              See our <a href="/terms#text-messaging" target="_blank" rel="noopener">Terms</a> and{' '}
              <a href="/privacy-policy#text-messaging" target="_blank" rel="noopener">Privacy Policy</a>.
            </span>
          </span>
        </label>
      )}
      {sms && !phoneOk && !smsError && <em className={styles.err}>Enter a US mobile number to receive texts.</em>}
      {smsError && <em className={styles.err}>{smsError}</em>}
    </fieldset>
  )
}
