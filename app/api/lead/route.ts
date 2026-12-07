import { NextRequest, NextResponse } from 'next/server'
import { getGeo } from '@/lib/geo'
import { checkRateLimit, recordAttempt } from '@/lib/rate-limit'
import { createLead } from '@/lib/leads'

// Allowed origins — same-origin fetch from any bezambar Vercel deployment or localhost.
function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return true // server-side callers have no Origin header
  return (
    origin === (process.env.APP_URL ?? 'https://bezambar-web2026.vercel.app') ||
    /^https:\/\/bezambar[a-z0-9-]*\.vercel\.app$/.test(origin) ||
    /^https:\/\/(www\.)?bezambar\.com$/.test(origin) ||
    /^http:\/\/localhost:\d+$/.test(origin)
  )
}

// Legacy REST entry point — no current on-site callers (inquiries use the server
// action, newsletter uses /api/signup). Kept for any old client still posting here.
// All lead-creation + Zoho logic lives in lib/leads.ts — this handler owns only
// the HTTP concerns: origin check, rate limiting, input validation, status codes.
export async function POST(req: NextRequest) {
  if (!isAllowedOrigin(req.headers.get('origin'))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { ip } = getGeo(req)
  const { allowed } = await checkRateLimit(ip, 'form')
  if (!allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again later.' },
      { status: 429, headers: { 'Retry-After': '900' } },
    )
  }
  await recordAttempt(ip, true, 'form')

  const body = await req.json().catch(() => null) as {
    name?: string
    email?: string
    message?: string
    intent?: string
    sku?: string
    // Accept BOTH key styles — REST callers send snake_case `page_slug`;
    // be tolerant of camelCase `pageSlug` too.
    pageSlug?: string
    page_slug?: string
  } | null

  const email = body?.email
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'invalid email' }, { status: 400 })
  }

  // Normalize legacy intent value sent by the removed ArchiveModal
  const normalizedIntent = body?.intent === 'Archive Inquiry' ? 'A Piece from the Archive' : (body?.intent ?? null)

  try {
    await createLead({
      name: body?.name ?? null,
      email,
      intent: normalizedIntent,
      sku: body?.sku ?? null,
      message: body?.message ?? null,
      // pageSlug is the site path (e.g. "jewelry/rings/c-0754"); sku is the piece reference.
      pageSlug: body?.pageSlug ?? body?.page_slug ?? null,
    })
  } catch {
    // Only a Neon INSERT failure reaches here — the lead could not be recorded.
    return NextResponse.json({ error: 'could not record inquiry' }, { status: 500 })
  }

  // 200 — lead is safe in Neon regardless of CRM outcome.
  return NextResponse.json({ ok: true })
}
