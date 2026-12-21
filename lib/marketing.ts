import 'server-only'

import { randomBytes } from 'crypto'
import { sql } from '@/lib/db'
import { getZohoToken, parseZohoName } from '@/lib/zoho-auth'
import type { Attribution } from '@/lib/attribution'
import {
  CONSENT_VERSION,
  EMAIL_CONSENT_TEXT,
  NEWSLETTER_CONSENT_TEXT,
  SMS_CONSENT_TEXT,
} from '@/lib/consent'

/**
 * lib/marketing.ts — marketing consent capture (email + SMS).
 *
 * Zoho CRM is the system of record (custom fields Email_Mkt_Consent,
 * Email_Consent_At/_Source/_Text, SMS_Mkt_Consent, SMS_Consent_At/_Source/_Text,
 * SMS_Opt_Out, Consent_IP, Consent_Page_URL — created 2026-12-04 on Leads +
 * Contacts). Neon marketing_consents is the proof-of-consent audit trail.
 *
 * Email consent from the footer / signup page is double opt-in: a confirm
 * link is emailed and the consent only becomes active on confirmation.
 * Email consent ticked on an inquiry form is single opt-in (real, engaged person).
 * SMS consent is recorded immediately; no texts are sent until 10DLC is live.
 */

// Brevo list for website newsletter signups: "Consumers - CLEAN - Newsletter
// Signups (confirmed opt-in)". Consumer email is sent from Brevo, not Zoho
// Campaigns (Bez, 2026-12-09); signups go straight here (Tiwsday, 2026-12-20).
export const BREVO_SIGNUPS_LIST_ID = 13
// Only verified from-address for CRM send_mail (memory: extent-email-campaign 2026-11-24).
const CRM_FROM = { user_name: 'Bez Ambar', email: 'bezambar@bezambar.com' }

export type ConsentSource = 'inquiry_drawer' | 'footer_newsletter' | 'signup_page' | 'newsletter_page' | 'backfill'

export interface ConsentMeta {
  source: ConsentSource
  pageUrl?: string | null
  ip?: string | null
  userAgent?: string | null
  attribution?: Attribution | null
}

const iso = () => new Date().toISOString().replace(/\.\d{3}Z$/, '+00:00')

/** CRM field payload for granted consents. */
export function crmConsentFields(
  opts: { email?: boolean; emailText?: string; sms?: boolean; phoneE164?: string | null },
  meta: ConsentMeta,
): Record<string, unknown> {
  const f: Record<string, unknown> = {}
  if (opts.email) {
    f.Email_Mkt_Consent = true
    f.Email_Consent_At = iso()
    f.Email_Consent_Source = meta.source
    f.Email_Consent_Text = `[${CONSENT_VERSION}] ${opts.emailText ?? EMAIL_CONSENT_TEXT}`
    f.Email_Opt_Out = false
  }
  if (opts.sms && opts.phoneE164) {
    f.SMS_Mkt_Consent = true
    f.SMS_Consent_At = iso()
    f.SMS_Consent_Source = meta.source
    f.SMS_Consent_Text = `[${CONSENT_VERSION}] ${SMS_CONSENT_TEXT}`
    f.SMS_Opt_Out = false
    f.Mobile = opts.phoneE164
  }
  if (opts.email || opts.sms) {
    if (meta.ip) f.Consent_IP = meta.ip.slice(0, 64)
    if (meta.pageUrl) f.Consent_Page_URL = meta.pageUrl.slice(0, 255)
  }
  return f
}

/** Append proof-of-consent rows. Returns the email confirm token when one was issued. */
export async function recordConsents(
  person: { email?: string | null; name?: string | null; phoneE164?: string | null },
  grants: { email?: { doubleOptIn: boolean; text: string }; sms?: boolean },
  meta: ConsentMeta,
): Promise<string | null> {
  let token: string | null = null
  const attribution = meta.attribution ? JSON.stringify(meta.attribution) : null
  if (grants.email && person.email) {
    token = grants.email.doubleOptIn ? randomBytes(24).toString('base64url') : null
    await sql(
      `INSERT INTO marketing_consents
         (channel, email, name, consent_text, consent_version, source, page_url, ip, user_agent,
          attribution, double_opt_in, confirm_token, confirmed_at)
       VALUES ('email',$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [person.email, person.name ?? null, grants.email.text, CONSENT_VERSION, meta.source,
       meta.pageUrl ?? null, meta.ip ?? null, meta.userAgent?.slice(0, 400) ?? null, attribution,
       grants.email.doubleOptIn, token, grants.email.doubleOptIn ? null : new Date()],
    )
  }
  if (grants.sms && person.phoneE164) {
    await sql(
      `INSERT INTO marketing_consents
         (channel, email, phone, name, consent_text, consent_version, source, page_url, ip, user_agent,
          attribution, double_opt_in, confirmed_at)
       VALUES ('sms',$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,false,NOW())`,
      [person.email, person.phoneE164, person.name ?? null, SMS_CONSENT_TEXT, CONSENT_VERSION,
       meta.source, meta.pageUrl ?? null, meta.ip ?? null, meta.userAgent?.slice(0, 400) ?? null, attribution],
    )
  }
  return token
}

async function zoho(token: string, url: string, init?: RequestInit) {
  const r = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(6000),
    headers: { Authorization: `Zoho-oauthtoken ${token}`, 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  })
  const text = r.status === 204 ? '' : await r.text()
  let json: unknown = null
  try { json = text ? JSON.parse(text) : null } catch { /* non-JSON */ }
  return { status: r.status, json: json as Record<string, unknown> | null }
}

/** Find an existing CRM person by email (or phone when no email) — Contacts first (customers), then Leads. */
export async function findCrmPerson(token: string, email?: string | null, phoneE164?: string | null): Promise<{ module: 'Leads' | 'Contacts'; id: string } | null> {
  const q = email ? `email=${encodeURIComponent(email)}` : phoneE164 ? `phone=${encodeURIComponent(phoneE164)}` : null
  if (!q) return null
  for (const mod of ['Contacts', 'Leads'] as const) {
    const { status, json } = await zoho(token, `https://www.zohoapis.com/crm/v3/${mod}/search?${q}&fields=id`)
    const id = status === 200 ? (json?.data as Array<{ id?: string }> | undefined)?.[0]?.id : undefined
    if (id) return { module: mod, id: String(id) }
  }
  return null
}

/** Update an existing CRM record, or create a Newsletter Signup lead. */
export async function upsertCrmConsent(
  token: string,
  person: { email?: string | null; name?: string | null; phoneE164?: string | null },
  fields: Record<string, unknown>,
  meta: ConsentMeta,
): Promise<{ module: 'Leads' | 'Contacts'; id: string; created: boolean } | null> {
  const found = await findCrmPerson(token, person.email, person.phoneE164)
  if (found) {
    if (Object.keys(fields).length) {
      const { json } = await zoho(token, `https://www.zohoapis.com/crm/v3/${found.module}/${found.id}`, {
        method: 'PUT', body: JSON.stringify({ data: [fields] }),
      })
      const ok = (json?.data as Array<{ status?: string }> | undefined)?.[0]?.status === 'success'
      if (!ok) return null
    }
    return { ...found, created: false }
  }
  const { json } = await zoho(token, 'https://www.zohoapis.com/crm/v3/Leads', {
    method: 'POST',
    body: JSON.stringify({ data: [{
      ...parseZohoName(person.name, person.email || person.phoneE164 || 'Subscriber'),
      Email: person.email || undefined,
      Lead_Source: 'Newsletter Signup',
      Lead_Status: 'Marketing Only',
      Website: meta.pageUrl ?? undefined,
      Source_Campaign: meta.attribution?.campaign
        ? [meta.attribution.campaign, meta.attribution.content].filter(Boolean).join(' / ')
        : undefined,
      ...fields,
    }] }),
  })
  const rec = (json?.data as Array<{ status?: string; details?: { id?: string } }> | undefined)?.[0]
  if (rec?.status !== 'success') console.error('[signup] CRM lead create failed:', JSON.stringify(json).slice(0, 400))
  return rec?.status === 'success' && rec.details?.id ? { module: 'Leads', id: String(rec.details.id), created: true } : null
}

/**
 * Add a consenting email subscriber to the Brevo newsletter-signups list.
 * Creates the contact or updates an existing one (adds the list, keeps other
 * lists). Clears an earlier unsubscribe: this call only runs on fresh, explicit
 * consent. Returns a short status for marketing_consents.campaigns_status.
 * (`_token` is unused; kept so callers holding a Zoho token need no change.)
 */
export async function subscribeConsumer(_token: string, email: string, name?: string | null): Promise<string> {
  const key = process.env.BREVO_API_KEY
  if (!key) return 'brevo error: BREVO_API_KEY not set'
  const attributes: Record<string, string> = {}
  const n = name?.trim()
  if (n) {
    const [first, ...rest] = n.split(/\s+/)
    attributes.FIRSTNAME = first
    if (rest.length) attributes.LASTNAME = rest.join(' ')
  }
  try {
    const r = await fetch('https://api.brevo.com/v3/contacts', {
      method: 'POST',
      signal: AbortSignal.timeout(6000),
      headers: { 'api-key': key, 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        email,
        attributes,
        listIds: [BREVO_SIGNUPS_LIST_ID],
        updateEnabled: true,
        emailBlacklisted: false,
      }),
    })
    if (r.status === 201 || r.status === 204) return 'brevo subscribed'
    const j = (await r.json().catch(() => ({}))) as { code?: string; message?: string }
    return `brevo error ${j.code ?? r.status}: ${j.message ?? ''}`.slice(0, 200)
  } catch (e) {
    return `brevo error ${String((e as Error).message ?? e)}`.slice(0, 200)
  }
}

/** Email the double opt-in confirmation link via CRM send_mail (Leads only). */
export async function sendConfirmEmail(token: string, leadId: string, to: { email: string; name?: string | null }, confirmUrl: string): Promise<{ ok: boolean; detail: string }> {
  const first = to.name?.trim().split(/\s+/)[0]
  const content = `<div style="font-family:Georgia,serif;color:#1a1a1a;max-width:520px;margin:0 auto;padding:32px 24px;line-height:1.7">
<p style="font-family:Arial,sans-serif;font-weight:700;letter-spacing:4px;font-size:14px;margin:0 0 28px">BEZ AMBAR</p>
<p>${first ? `Dear ${first},` : 'Hello,'}</p>
<p>Please confirm that you would like to receive word from the atelier — new pieces, new cuts, and private appointments.</p>
<p style="margin:28px 0"><a href="${confirmUrl}" style="background:#1a1a1a;color:#ffffff;text-decoration:none;padding:14px 28px;font-family:Arial,sans-serif;font-size:12px;letter-spacing:2px;text-transform:uppercase">Confirm my subscription</a></p>
<p style="font-size:13px;color:#666">If you did not sign up, simply ignore this email and you will not hear from us.</p>
<p style="font-size:12px;color:#888;margin-top:32px">BEZ AMBAR · 611 Wilshire Blvd #325, Los Angeles, CA 90017 · (213) 629-9191</p>
</div>`
  const { status, json } = await zoho(token, `https://www.zohoapis.com/crm/v3/Leads/${leadId}/actions/send_mail`, {
    method: 'POST',
    body: JSON.stringify({ data: [{
      from: CRM_FROM,
      to: [{ user_name: to.name || to.email, email: to.email }],
      subject: 'Please confirm your subscription — Bez Ambar',
      content,
      mail_format: 'html',
    }] }),
  })
  const rec = (json?.data as Array<{ status?: string; code?: string; message?: string }> | undefined)?.[0]
  if (rec?.status === 'success') return { ok: true, detail: 'sent' }
  const detail = `failed: http ${status} ${rec?.code ?? (json?.code as string | undefined) ?? ''} ${rec?.message ?? (json?.message as string | undefined) ?? ''}`.trim().slice(0, 300)
  console.error('[signup] confirm email', detail)
  return { ok: false, detail }
}

async function setConfirmEmailStatus(confirmToken: string, status: string) {
  await sql(`UPDATE marketing_consents SET confirm_email_status = $1 WHERE confirm_token = $2`, [status.slice(0, 300), confirmToken])
    .catch((e) => console.error('[signup] could not record confirm_email_status:', (e as Error)?.message ?? e))
}

/** Confirm a pending double opt-in. Returns 'confirmed' | 'already' | 'invalid'. */
export async function confirmEmailConsent(confirmToken: string): Promise<'confirmed' | 'already' | 'invalid'> {
  const rows = await sql<{ id: number; email: string; name: string | null; consent_text: string; source: ConsentSource; page_url: string | null; ip: string | null; confirmed_at: Date | null; created_at: Date }>(
    `SELECT id, email, name, consent_text, source, page_url, ip, confirmed_at, created_at
       FROM marketing_consents WHERE confirm_token = $1 AND channel = 'email'`,
    [confirmToken],
  )
  const row = rows[0]
  if (!row) return 'invalid'
  if (row.confirmed_at) return 'already'
  if (Date.now() - new Date(row.created_at).getTime() > 30 * 864e5) return 'invalid'

  await sql(`UPDATE marketing_consents SET confirmed_at = NOW() WHERE id = $1`, [row.id])
  let crmStatus = 'failed', campaignsStatus = 'skipped'
  try {
    const token = await getZohoToken()
    const fields = crmConsentFields({ email: true, emailText: row.consent_text }, { source: row.source, pageUrl: row.page_url, ip: row.ip })
    const res = await upsertCrmConsent(token, { email: row.email, name: row.name }, fields, { source: row.source, pageUrl: row.page_url })
    crmStatus = res ? 'synced' : 'failed'
    campaignsStatus = await subscribeConsumer(token, row.email, row.name)
  } catch { /* recorded below */ }
  await sql(`UPDATE marketing_consents SET crm_status = $1, campaigns_status = $2 WHERE id = $3`, [crmStatus, campaignsStatus, row.id])
  return 'confirmed'
}

/**
 * Newsletter / signup-page submission: SMS consent recorded now; email consent
 * double opt-in (confirm link) — except existing CRM Contacts (known customers),
 * whose email consent is applied immediately.
 */
export async function createSignup(input: {
  name?: string | null
  email?: string | null
  phoneE164?: string | null
  email_consent: boolean
  sms_consent: boolean
  meta: ConsentMeta
  appUrl: string
}): Promise<{ confirmSent: boolean }> {
  const { meta } = input
  const emailText = meta.source === 'footer_newsletter' ? NEWSLETTER_CONSENT_TEXT : EMAIL_CONSENT_TEXT
  const sms = input.sms_consent && !!input.phoneE164
  const wantsEmail = input.email_consent && !!input.email
  const auditEmail = input.email || input.phoneE164 || ''

  // Durable audit row in leads (keeps the existing admin/leads view complete).
  await sql(
    `INSERT INTO leads(page_slug, intent, name, email, message, crm_status) VALUES ($1,'newsletter',$2,$3,$4,'pending')`,
    [meta.pageUrl?.replace(/^https?:\/\/[^/]+\/?/, '') || null, input.name ?? null, auditEmail,
     [sms ? `SMS consent: ${input.phoneE164}` : null, wantsEmail ? 'Email consent: pending confirmation' : null].filter(Boolean).join('\n') || null],
  )

  const confirmToken = await recordConsents(
    { email: input.email, name: input.name, phoneE164: input.phoneE164 },
    { email: wantsEmail ? { doubleOptIn: true, text: emailText } : undefined, sms },
    meta,
  )

  let confirmSent = false
  try {
    const token = await getZohoToken()
    const smsFields = crmConsentFields({ sms, phoneE164: input.phoneE164 }, meta)
    const person = await upsertCrmConsent(token, { email: input.email, name: input.name, phoneE164: input.phoneE164 }, smsFields, meta)
    await sql(`UPDATE leads SET crm_status = $1, crm_id = $2 WHERE id = (SELECT max(id) FROM leads WHERE email = $3 AND intent = 'newsletter')`,
      [person ? 'synced' : 'failed', person?.id ?? null, auditEmail])

    if (wantsEmail && input.email && confirmToken) {
      if (!person) {
        await setConfirmEmailStatus(confirmToken, 'skipped: CRM record not created')
      } else if (person.module === 'Contacts') {
        // Known customer — apply immediately rather than gating on a confirm email.
        await confirmEmailConsent(confirmToken)
        await setConfirmEmailStatus(confirmToken, 'skipped: existing customer, auto-confirmed')
        confirmSent = false
      } else {
        const url = `${input.appUrl}/newsletter/confirm?token=${confirmToken}`
        const res = await sendConfirmEmail(token, person.id, { email: input.email, name: input.name }, url)
        await setConfirmEmailStatus(confirmToken, res.detail)
        confirmSent = res.ok
      }
    }
  } catch (e) {
    // consent rows are saved; CRM sync can be retried
    const msg = String((e as Error)?.message ?? e)
    console.error('[signup] CRM/confirm step failed:', msg)
    if (wantsEmail && confirmToken) await setConfirmEmailStatus(confirmToken, `failed: ${msg}`)
  }
  return { confirmSent }
}
