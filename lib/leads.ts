import 'server-only'

import { sql } from '@/lib/db'
import { getZohoToken, invalidateZohoToken, parseZohoName } from '@/lib/zoho-auth'
import type { Attribution } from '@/lib/attribution'
import { crmConsentFields, recordConsents, subscribeConsumer, type ConsentMeta } from '@/lib/marketing'
import { EMAIL_CONSENT_TEXT } from '@/lib/consent'

/**
 * lib/leads.ts — SINGLE SOURCE OF TRUTH for lead creation.
 *
 * The InquiryDrawer server action (app/actions/inquiry.ts) and
 * the legacy REST route (app/api/lead/route.ts — no current site callers)
 * funnel through createLead(). Previously each reimplemented the INSERT, the
 * Zoho routing, and the crm_status bookkeeping — ~150 duplicated lines that
 * drifted (the page_slug FK guard existed in one and not the other, which broke
 * the contact form). Keep all lead-creation logic here so it can never diverge.
 *
 * Flow:
 *   1. Write a durable audit copy to Neon FIRST (never lose a lead on CRM outage).
 *   2. Best-effort push to Zoho — 5s timeout, failures are recorded, never thrown:
 *        intent === 'newsletter'  → Campaigns subscribe + CRM Lead
 *        service intent           → Desk ticket
 *        everything else          → CRM Lead
 */

// Lead_Source must be a valid Zoho CRM picklist display_value.
// Verify against Zoho CRM → Leads → Fields → Lead Source.
const ZOHO_LEAD_SOURCE = 'Web Site'

/**
 * Campaign-attributed leads get an email Lead_Source (picklist values verified 2026-12-03).
 * utm_source convention (Bez, 2026-12-04): zoho_retailer_campaign → trade, zoho_consumer_campaign → retail.
 * Brevo sends (2026-12-10): brevo_retailer_campaign → trade, brevo_consumer_campaign → retail.
 */
function leadSourceFor(a?: Attribution | null): string {
  const src = a?.source?.toLowerCase()
  if (src === 'zoho_retailer_campaign' || src === 'brevo_retailer_campaign') return 'Email - Trade'
  if (src === 'zoho_consumer_campaign' || src === 'brevo_consumer_campaign') return 'Email - Retail'
  if (a?.medium?.toLowerCase() === 'email') {
    return a.campaign?.toLowerCase().startsWith('trade') ? 'Email - Trade' : 'Email - Retail'
  }
  return ZOHO_LEAD_SOURCE
}

function attributionLine(a?: Attribution | null): string | null {
  if (!a) return null
  return 'Campaign: ' + [a.source, a.medium, a.campaign, a.content].map(v => v ?? '-').join(' / ')
}

// Service intents → Zoho Desk tickets (post-sale requests, not sales prospects).
const SERVICE_INTENTS = new Set<string>([
  'Repair & Cleaning',
  'Ring Resizing',
  'Ring Sizing Appointment',
])

const ZOHO_DESK_DEPT_ID = '1432890000000006907'

// Newsletter signups subscribe to Campaigns AND create a warm CRM Lead.
// Old newsletter list (3zc7a460…) was deleted in Zoho; newsletter now = Consumers - All.
// New signups go through /api/signup (double opt-in, lib/marketing.ts); this legacy
// path only serves any old client still posting intent 'newsletter' to /api/lead.
const ZOHO_CAMPAIGNS_NEWSLETTER_LISTKEY =
  '3zad42e1bc4247c19e021d35764e9498aeb4a8b92dd70bfe800b2845bb2bdf4a4d'

// Cached at module scope — discovered once per cold start, never expires.
let _deskOrgId: string | null = null

async function getDeskOrgId(token: string): Promise<string | null> {
  if (_deskOrgId) return _deskOrgId
  try {
    const r = await fetch('https://desk.zoho.com/api/v1/organizations', {
      signal: AbortSignal.timeout(5000),
      headers: { Authorization: `Zoho-oauthtoken ${token}` },
    })
    const j = (await r.json()) as { data?: Array<{ id: string }> }
    _deskOrgId = String(j.data?.[0]?.id ?? '') || null
  } catch { /* non-fatal */ }
  return _deskOrgId
}

async function getDeskContactId(
  token: string,
  orgId: string,
  email: string,
  name: string,
): Promise<string | null> {
  const h = { Authorization: `Zoho-oauthtoken ${token}`, 'Content-Type': 'application/json', orgId }
  // Search first
  try {
    const sr = await fetch(`https://desk.zoho.com/api/v1/contacts/search?email=${encodeURIComponent(email)}`, {
      signal: AbortSignal.timeout(5000), headers: h,
    })
    const sj = (await sr.json()) as { data?: Array<{ id: string }> }
    if (sj.data?.[0]?.id) return String(sj.data[0].id)
  } catch { /* fall through to create */ }
  // Create if not found
  try {
    const lastName = name.includes(' ') ? name.split(' ').slice(1).join(' ') : name
    const firstName = name.includes(' ') ? name.split(' ')[0] : undefined
    const cr = await fetch('https://desk.zoho.com/api/v1/contacts', {
      method: 'POST', signal: AbortSignal.timeout(5000), headers: h,
      body: JSON.stringify({ email, lastName, ...(firstName ? { firstName } : {}) }),
    })
    const cj = (await cr.json()) as { id?: string }
    return cj.id ? String(cj.id) : null
  } catch { return null }
}

async function subscribeToNewsletter(token: string, email: string, name?: string | null): Promise<void> {
  const contactInfo: Record<string, string> = { 'Contact Email': email }
  const trimmed = name?.trim()
  if (trimmed) {
    const parts = trimmed.split(' ')
    contactInfo['First Name'] = parts[0]
    if (parts.length > 1) contactInfo['Last Name'] = parts.slice(1).join(' ')
  }
  await fetch('https://campaigns.zoho.com/api/v1.1/json/listsubscribe', {
    method: 'POST',
    signal: AbortSignal.timeout(5000),
    headers: {
      Authorization: `Zoho-oauthtoken ${token}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      listkey: ZOHO_CAMPAIGNS_NEWSLETTER_LISTKEY,
      contactinfo: JSON.stringify(contactInfo),
      resfmt: 'JSON',
      topic_id: '1694590000000049009',
    }),
  })
}

export interface LeadInput {
  name?: string | null
  email: string
  phone?: string | null
  intent?: string | null
  /** Free-text message from the visitor. */
  message?: string | null
  sku?: string | null
  pieceTitle?: string | null
  preferredDate?: string | null
  /** Retailer location fields — only submitted for Authorized Retailers intent. */
  country?: string | null
  city?: string | null
  state?: string | null
  /** Raw site path the form was submitted from. Stored verbatim (no FK). */
  pageSlug?: string | null
  /** utm_* captured on landing (email campaigns etc). */
  attribution?: Attribution | null
  /** Optional marketing consent ticked on the form (single opt-in). */
  consent?: { email?: boolean; sms?: boolean; phoneE164?: string | null } | null
  consentMeta?: ConsentMeta | null
}

export interface LeadResult {
  leadId: number
  crmStatus: 'synced' | 'failed' | 'pending'
}

/** Build the human-readable body stored in leads.message (intent lives in its own column). */
function buildStoredMessage(d: LeadInput): string | null {
  const locationParts = [d.city, d.state, d.country].filter(Boolean)
  return [
    d.pieceTitle           ? `Piece: ${d.pieceTitle}`                    : null,
    attributionLine(d.attribution),
    d.preferredDate        ? `Preferred date: ${d.preferredDate}`        : null,
    d.phone                ? `Phone: ${d.phone}`                         : null,
    locationParts.length   ? `Location: ${locationParts.join(', ')}`     : null,
    d.message              ? `${d.message}`                              : null,
  ].filter(Boolean).join('\n') || null
}

/** Build the description sent to Zoho CRM / Desk, structured for easy scanning. */
function buildCrmDescription(d: LeadInput, pageUrl?: string): string {
  const locationParts = [d.city, d.state, d.country].filter(Boolean)

  const sourceLines = [
    pageUrl              ? `Page: ${pageUrl}`                         : null,
    d.intent             ? `Intent: ${d.intent}`                     : null,
    attributionLine(d.attribution),
  ].filter(Boolean)

  const refLines = [
    d.sku                ? `SKU: ${d.sku}`                            : null,
    d.pieceTitle         ? `Piece: ${d.pieceTitle}`                   : null,
  ].filter(Boolean)

  const extraLines = [
    d.phone              ? `Phone: ${d.phone}`                        : null,
    d.preferredDate      ? `Preferred date: ${d.preferredDate}`       : null,
    locationParts.length ? `Location: ${locationParts.join(', ')}`    : null,
  ].filter(Boolean)

  const sections: string[] = []

  if (sourceLines.length) {
    sections.push('SOURCE\n' + sourceLines.join('\n'))
  }

  if (refLines.length) {
    sections.push('REFERENCE\n' + refLines.join('\n'))
  }

  if (d.message?.trim()) {
    sections.push('MESSAGE\n' + d.message.trim())
  }

  if (extraLines.length) {
    sections.push(extraLines.join('\n'))
  }

  return sections.join('\n\n') || 'Website inquiry'
}

// ── Notification email (Zoho Mail) ───────────────────────────────────────────

let _zohoMailAccountId: string | null = null

async function getZohoMailAccountId(token: string): Promise<string | null> {
  if (_zohoMailAccountId) return _zohoMailAccountId
  try {
    const r = await fetch('https://mail.zoho.com/api/accounts', {
      signal: AbortSignal.timeout(5000),
      headers: { Authorization: `Zoho-oauthtoken ${token}` },
    })
    if (!r.ok) return null
    const j = (await r.json()) as { data?: Array<{ accountId: string }> }
    _zohoMailAccountId = j.data?.[0]?.accountId ?? null
  } catch { /* non-fatal */ }
  return _zohoMailAccountId
}

async function sendNotificationEmail(
  input: LeadInput,
  crmStatus: 'synced' | 'failed' | 'pending',
  pageUrl: string | undefined,
): Promise<void> {
  let token: string
  try { token = await getZohoToken() } catch { return }

  const accountId = await getZohoMailAccountId(token)
  if (!accountId) return

  const zohoFailed = crmStatus === 'failed'
  const label = input.sku ?? input.pieceTitle ?? input.intent ?? 'bezambar.com'
  const subject = zohoFailed
    ? `[Not in Zoho yet] New inquiry — ${label}`
    : `New inquiry — ${label}`

  const bodyLines = [
    zohoFailed ? '⚠️ Zoho CRM sync failed — this lead is NOT in Zoho yet.\n' : '',
    `From: ${input.name ?? '(no name)'} <${input.email}>`,
    input.phone        ? `Phone: ${input.phone}`          : null,
    `Intent: ${input.intent ?? '(none)'}`,
    input.sku          ? `SKU: ${input.sku}`               : null,
    input.pieceTitle   ? `Piece: ${input.pieceTitle}`      : null,
    pageUrl            ? `Page: ${pageUrl}`                : null,
    attributionLine(input.attribution),
    input.message      ? `\nMessage:\n${input.message}`    : null,
  ].filter(Boolean).join('\n')

  for (const to of ['bezambarinc@gmail.com', 'service@bezambar.com']) {
    try {
      await fetch(`https://mail.zoho.com/api/accounts/${accountId}/messages`, {
        method: 'POST',
        signal: AbortSignal.timeout(8000),
        headers: {
          Authorization: `Zoho-oauthtoken ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fromAddress: 'service@bezambar.com',
          toAddress: to,
          subject,
          content: bodyLines,
          mailFormat: 'plaintext',
        }),
      })
    } catch { /* non-fatal */ }
  }
}

// ─────────────────────────────────────────────────────────────────────────────

/**
 * Create a lead: durable Neon audit row + best-effort Zoho sync.
 * Throws only if the Neon INSERT fails (the lead would otherwise be lost).
 * Zoho failures are recorded as crm_status='failed' and never thrown.
 */
export async function createLead(input: LeadInput): Promise<LeadResult> {
  const intent = input.intent ?? null
  const storedMessage = buildStoredMessage(input)
  // Never let a Vercel preview domain leak into CRM records. If APP_URL is
  // set to a vercel.app URL (happens on preview deployments), fall back to the
  // canonical production domain so Zoho leads always show the real site URL.
  const rawAppUrl = process.env.APP_URL ?? ''
  const appUrl = rawAppUrl && !rawAppUrl.includes('vercel.app')
    ? rawAppUrl
    : 'https://www.bezambar.com'
  const pageUrl = input.pageSlug ? `${appUrl}/${input.pageSlug}` : undefined

  // 1. Durable audit copy FIRST. page_slug is now plain TEXT (no FK) — store the
  //    raw submission path verbatim, including hardcoded routes and piece slugs.
  const [lead] = await sql<{ id: number }>(
    `INSERT INTO leads(page_slug, sku, intent, name, email, message, crm_status)
     VALUES ($1,$2,$3,$4,$5,$6,'pending') RETURNING id`,
    [input.pageSlug || null, input.sku || null, intent, input.name ?? null, input.email, storedMessage],
  )
  const leadId = lead.id

  // 1b. Proof-of-consent rows (inquiry forms = single opt-in).
  const wantsEmail = !!input.consent?.email
  const wantsSms = !!input.consent?.sms && !!input.consent?.phoneE164
  if ((wantsEmail || wantsSms) && input.consentMeta) {
    try {
      await recordConsents(
        { email: input.email, name: input.name, phoneE164: input.consent?.phoneE164 },
        { email: wantsEmail ? { doubleOptIn: false, text: EMAIL_CONSENT_TEXT } : undefined, sms: wantsSms },
        input.consentMeta,
      )
    } catch { /* never block the inquiry on the audit row */ }
  }

  // 2. Best-effort Zoho push.
  let crmStatus: LeadResult['crmStatus'] = 'pending'
  try {
    const token = await getZohoToken()

    // Newsletter: subscribe to Campaigns (non-fatal), then fall through to CRM Lead.
    if (intent === 'newsletter') {
      try { await subscribeToNewsletter(token, input.email, input.name) } catch { /* non-fatal */ }
    }

    if (intent && SERVICE_INTENTS.has(intent)) {
      // ── Zoho Desk ticket ──────────────────────────────────────────────────
      const orgId = await getDeskOrgId(token)
      if (!orgId) throw new Error('Desk orgId unavailable')

      const contactId = await getDeskContactId(token, orgId, input.email, input.name || input.email)
      if (!contactId) throw new Error('Desk contactId unavailable')

      const desk = await fetch('https://desk.zoho.com/api/v1/tickets', {
        method: 'POST',
        signal: AbortSignal.timeout(5000),
        headers: {
          Authorization: `Zoho-oauthtoken ${token}`,
          'Content-Type': 'application/json',
          orgId,
        },
        body: JSON.stringify({
          subject: `${intent} — ${input.name || input.email}`,
          departmentId: ZOHO_DESK_DEPT_ID,
          contactId,
          phone: input.phone || undefined,
          description: buildCrmDescription(input, pageUrl),
        }),
      })

      const deskJson = (await desk.json()) as { id?: string }
      if (desk.status === 401) {
        invalidateZohoToken()
        crmStatus = 'failed'
      } else if (deskJson.id) {
        crmStatus = 'synced'
        await sql(`UPDATE leads SET crm_status='synced', crm_id=$1 WHERE id=$2`, [deskJson.id, leadId])
      } else {
        crmStatus = 'failed'
      }
    } else {
      // ── Zoho CRM Lead ─────────────────────────────────────────────────────
      const nameFields = parseZohoName(input.name, input.email)
      const crm = await fetch('https://www.zohoapis.com/crm/v3/Leads', {
        method: 'POST',
        signal: AbortSignal.timeout(5000),
        headers: {
          Authorization: `Zoho-oauthtoken ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          data: [{
            ...nameFields,
            Email: input.email,
            Mobile: input.phone || undefined,
            Lead_Source: leadSourceFor(input.attribution),
            Source_Campaign: input.attribution?.campaign
              ? [input.attribution.campaign, input.attribution.content].filter(Boolean).join(' / ')
              : undefined,
            Website: pageUrl,
            Inquiry_Intent: input.intent || undefined,
            City: input.city || undefined,
            State: input.state || undefined,
            Country: input.country || undefined,
            Description: buildCrmDescription(input, pageUrl),
            ...(input.consentMeta
              ? crmConsentFields({ email: wantsEmail, sms: wantsSms, phoneE164: input.consent?.phoneE164 }, input.consentMeta)
              : {}),
          }],
        }),
      })

      // Zoho returns 207 on per-record validation failure — crm.ok is true.
      // Must check data[0].status to distinguish success from silent rejection.
      const json = (await crm.json()) as {
        data: Array<{ code: string; status: string; details?: { id?: string } }>
      }
      const rec = json.data?.[0]
      const crmId = rec?.details?.id

      if (crm.status === 401) {
        invalidateZohoToken()
        crmStatus = 'failed'
      } else if (crm.ok && rec?.status === 'success' && rec?.code === 'SUCCESS' && crmId) {
        crmStatus = 'synced'
        await sql(`UPDATE leads SET crm_status='synced', crm_id=$1 WHERE id=$2`, [crmId, leadId])
        if (wantsEmail) {
          const cs = await subscribeConsumer(token, input.email, input.name)
          await sql(`UPDATE marketing_consents SET crm_status='synced', campaigns_status=$1 WHERE id = (SELECT max(id) FROM marketing_consents WHERE lower(email)=lower($2) AND channel='email')`, [cs, input.email]).catch(() => {})
        }
      } else {
        crmStatus = 'failed'
      }
    }
  } catch {
    crmStatus = 'failed'
  }

  if (crmStatus === 'failed') {
    await sql(`UPDATE leads SET crm_status='failed' WHERE id=$1`, [leadId])
  }

  // 3. Fire-and-forget notification email — never blocks the response.
  sendNotificationEmail(input, crmStatus, pageUrl).catch(() => {/* non-fatal */})

  return { leadId, crmStatus }
}
