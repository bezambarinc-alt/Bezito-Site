import { NextRequest, NextResponse } from 'next/server'
import { getClientIp } from '@/lib/client-ip'
import { checkRateLimit, recordAttempt } from '@/lib/rate-limit'
import { parseAttribution } from '@/lib/attribution'
import { toUSE164 } from '@/lib/consent'
import { createSignup, type ConsentSource } from '@/lib/marketing'

export const dynamic = 'force-dynamic'

function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return false
  return (
    /^https:\/\/(www\.)?bezambar\.com$/.test(origin) ||
    /^https:\/\/bezambar[a-z0-9-]*\.vercel\.app$/.test(origin) ||
    /^http:\/\/localhost:\d+$/.test(origin)
  )
}

const SOURCES: ConsentSource[] = ['footer_newsletter', 'signup_page', 'newsletter_page']

/**
 * POST /api/signup — footer newsletter, /newsletter page, /l/texts page.
 * Body: { name?, email, phone?, emailConsent, smsConsent, source, pagePath, attribution? }
 * Email consent is single opt-in (applied immediately, no confirm email); SMS consent recorded immediately.
 */
export async function POST(req: NextRequest) {
  if (!isAllowedOrigin(req.headers.get('origin'))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  const ip = getClientIp(req.headers)
  const { allowed } = await checkRateLimit(ip, 'form')
  if (!allowed) return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
  await recordAttempt(ip, true, 'form')

  const b = (await req.json().catch(() => null)) as {
    name?: string; email?: string; phone?: string; emailConsent?: boolean; smsConsent?: boolean
    source?: string; pagePath?: string; attribution?: string; company?: string
  } | null
  if (!b) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  if (b.company) return NextResponse.json({ ok: true, confirmSent: false }) // honeypot

  const source: ConsentSource = SOURCES.includes(b.source as ConsentSource) ? (b.source as ConsentSource) : 'signup_page'
  const email = (b.email ?? '').trim().toLowerCase()
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 180
  const emailConsent = b.emailConsent === true
  const smsConsent = b.smsConsent === true
  const phoneE164 = toUSE164(b.phone)
  const name = b.name?.trim().slice(0, 120) || ''

  // /newsletter: name required; email and/or phone. Other forms: email required.
  if (source === 'newsletter_page') {
    if (!name) return NextResponse.json({ error: 'Please enter your name.', field: 'name' }, { status: 400 })
    if (!email && !b.phone) return NextResponse.json({ error: 'Please enter your email, mobile number, or both.', field: 'email' }, { status: 400 })
  }
  if ((email || source !== 'newsletter_page') && !emailValid) {
    return NextResponse.json({ error: 'Please enter a valid email address.', field: 'email' }, { status: 400 })
  }
  if (!emailConsent && !smsConsent) {
    return NextResponse.json({ error: 'Please choose email, text, or both.', field: 'consent' }, { status: 400 })
  }
  if (emailConsent && !emailValid) {
    return NextResponse.json({ error: 'Please enter your email address to receive emails.', field: 'email' }, { status: 400 })
  }
  if (smsConsent && !phoneE164) {
    return NextResponse.json({ error: 'Please enter a valid US mobile number to receive texts.', field: 'phone' }, { status: 400 })
  }
  const appUrl = 'https://www.bezambar.com'
  const pagePath = (b.pagePath ?? '').replace(/[^\w\-/.?=&%]/g, '').slice(0, 200)

  try {
    const { confirmSent } = await createSignup({
      name: name || null,
      email: emailValid ? email : null,
      phoneE164: smsConsent ? phoneE164 : null,
      email_consent: emailConsent,
      sms_consent: smsConsent,
      appUrl,
      meta: {
        source,
        pageUrl: `${appUrl}${pagePath.startsWith('/') ? pagePath : `/${pagePath}`}`,
        ip,
        userAgent: req.headers.get('user-agent'),
        attribution: parseAttribution(b.attribution),
      },
    })
    return NextResponse.json({ ok: true, confirmSent })
  } catch {
    return NextResponse.json({ error: 'We could not record your signup. Please try again.' }, { status: 500 })
  }
}
