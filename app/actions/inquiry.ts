'use server'

import { z } from 'zod'
import { headers } from 'next/headers'
import { INQUIRY_INTENTS, MESSAGE_REQUIRED_INTENTS, DATE_REQUIRED_INTENTS } from '@/lib/data/inquiry-constants'
import { createLead } from '@/lib/leads'
import { parseAttribution } from '@/lib/attribution'
import { toUSE164 } from '@/lib/consent'
import { checkRateLimit, recordAttempt } from '@/lib/rate-limit'
import { getClientIp } from '@/lib/client-ip'

// Built from the single shared source of truth so the schema can never drift
// from the UI (this exact duplication caused a submission-breaking bug before).
const IntentSchema = z.enum(INQUIRY_INTENTS, {
  errorMap: () => ({ message: 'Please select how we can help' }),
})

const InquirySchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  email: z.string().trim().email('A valid email is required').max(180),
  phone: z.string().trim().max(40).optional().or(z.literal('')),
  intent: IntentSchema,
  message: z.string().trim().max(4000).optional().or(z.literal('')),
  preferredDate: z.string().trim().max(40).optional().or(z.literal('')),
  country: z.string().trim().max(80).optional().or(z.literal('')),
  city: z.string().trim().max(80).optional().or(z.literal('')),
  state: z.string().trim().max(80).optional().or(z.literal('')),
  sku: z.string().trim().max(60).optional().or(z.literal('')),
  pieceTitle: z.string().trim().max(200).optional().or(z.literal('')),
  pageSlug: z.string().trim().max(120).optional().or(z.literal('')),
  attribution: z.string().max(600).optional().or(z.literal('')),
  emailConsent: z.string().optional(),
  smsConsent: z.string().optional(),
}).superRefine((data, ctx) => {
  if (MESSAGE_REQUIRED_INTENTS.has(data.intent) && !data.message?.trim()) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['message'], message: 'Please describe what you have in mind' })
  }
  if (DATE_REQUIRED_INTENTS.has(data.intent) && !data.preferredDate?.trim()) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['preferredDate'], message: 'Please share a preferred date' })
  }
})

export type InquiryState = {
  status: 'idle' | 'success' | 'error'
  message?: string
  fieldErrors?: Record<string, string>
}

export async function submitInquiry(
  _prev: InquiryState,
  formData: FormData,
): Promise<InquiryState> {
  const ip = getClientIp(await headers())
  const { allowed } = await checkRateLimit(ip, 'form')
  if (!allowed) {
    return { status: 'error', message: 'Too many requests. Please try again later.' }
  }

  // formData.get() returns null for fields not present in the DOM (conditionally
  // rendered). Zod's z.string().optional() accepts undefined but rejects null —
  // coerce null → undefined so optional fields that aren't rendered pass cleanly.
  const g = (k: string) => formData.get(k) ?? undefined

  const raw = {
    name:          g('name'),
    email:         g('email'),
    phone:         g('phone'),
    intent:        g('intent'),
    message:       g('message'),
    preferredDate: g('preferredDate'),
    country:       g('country'),
    city:          g('city'),
    state:         g('state'),
    sku:           g('sku'),
    pieceTitle:    g('pieceTitle'),
    pageSlug:      g('pageSlug'),
    attribution:   g('attribution'),
    emailConsent:  g('emailConsent'),
    smsConsent:    g('smsConsent'),
  }

  const parsed = InquirySchema.safeParse(raw)
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form')
      if (!fieldErrors[key]) fieldErrors[key] = issue.message
    }
    return { status: 'error', message: 'Please check the highlighted fields.', fieldErrors }
  }

  if (parsed.data.smsConsent === 'on' && !toUSE164(parsed.data.phone)) {
    return { status: 'error', message: 'Please check the highlighted fields.', fieldErrors: { phone: 'Enter a US mobile number to receive texts' } }
  }

  await recordAttempt(ip, true, 'form')

  // Durable save + best-effort Zoho sync all live in lib/leads.ts so the server
  // action and the /api/lead route can never diverge. A Zoho failure is recorded
  // (admin retry) and never surfaced to the visitor — the lead is safe in Neon.
  try {
    const { attribution, emailConsent, smsConsent, ...lead } = parsed.data
    const hdrs = await headers()
    const phoneE164 = toUSE164(lead.phone)
    const appUrl = 'https://www.bezambar.com'
    await createLead({
      ...lead,
      attribution: parseAttribution(attribution),
      consent: { email: emailConsent === 'on', sms: smsConsent === 'on' && !!phoneE164, phoneE164 },
      consentMeta: {
        source: 'inquiry_drawer',
        pageUrl: lead.pageSlug ? `${appUrl}/${lead.pageSlug}` : appUrl,
        ip,
        userAgent: hdrs.get('user-agent'),
        attribution: parseAttribution(attribution),
      },
    })
  } catch {
    return { status: 'error', message: 'We could not record your inquiry. Please call the atelier.' }
  }

  return { status: 'success', message: 'Thank you — the atelier will be in touch shortly.' }
}
