/**
 * lib/consent.ts — marketing consent wording + helpers (client-safe).
 *
 * The exact text shown next to each checkbox is stored with every grant
 * (CRM *_Consent_Text + marketing_consents.consent_text). Never edit a string
 * in place — bump CONSENT_VERSION so old grants keep their original wording.
 * Approved by Bez (Tiwsday) 2026-12-04. Not legal advice — attorney review pending.
 */

export const CONSENT_VERSION = '2026-12-04'

export const EMAIL_CONSENT_LABEL =
  'Email me word from the atelier — new pieces, new cuts, and private appointments.'

export const EMAIL_CONSENT_TEXT =
  'By checking this box, I agree to receive marketing emails from Bez Ambar about collections, events and offers. ' +
  'I can unsubscribe at any time using the link in any email. See our Privacy Policy.'

/** Footer / signup submission (no checkbox — the signup itself is the request). */
export const NEWSLETTER_CONSENT_TEXT =
  'I asked to receive marketing emails from Bez Ambar ("Word from the Atelier"). ' +
  'I can unsubscribe at any time using the link in any email. See our Privacy Policy.'

export const SMS_CONSENT_LABEL = 'Text me about new collections, private appointments and offers.'

export const SMS_CONSENT_TEXT =
  'By checking this box, I agree to receive recurring automated marketing text messages from Bez Ambar at the mobile number provided. ' +
  'Consent is not a condition of purchase. Message frequency varies (up to 4 msgs/month). Msg & data rates may apply. ' +
  'Reply STOP to opt out, HELP for help. Texts begin once our messaging program launches. See our Terms and Privacy Policy.'

/** Normalize a US mobile number to E.164 (+1XXXXXXXXXX). Returns null if not a valid US 10-digit number. */
export function toUSE164(raw: string | null | undefined): string | null {
  if (!raw) return null
  let d = raw.replace(/\D/g, '')
  if (d.length === 11 && d.startsWith('1')) d = d.slice(1)
  if (d.length !== 10) return null
  if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(d)) return null
  return `+1${d}`
}
