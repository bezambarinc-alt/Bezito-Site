import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'
import { createLead } from '@/lib/leads'
import { INQUIRY_INTENTS } from '@/lib/data/inquiry-constants'
import { getClientIp } from '@/lib/client-ip'

export const dynamic = 'force-dynamic'

/**
 * POST /api/chat-lead — lead capture for the website chat agent (Zia "Atelier
 * Assistant" via SalesIQ). Runs the same pipeline as the site inquiry forms
 * (lib/leads.ts createLead): Neon audit row + Zoho CRM Lead (or Desk ticket for
 * service intents). The agent never books: it records the visitor's preferred
 * time and the team confirms (Kevin, 2026-12-23).
 *
 * Auth: header x-api-key = CATALOG_API_KEY (same key as /api/catalog).
 * Body (JSON): name, email (required), phone?, intent?, piece?, preferred_time?, summary?
 */

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } })

function authorized(req: NextRequest): boolean {
  const expected = process.env.CATALOG_API_KEY
  if (!expected) return false
  const auth = req.headers.get('authorization')
  const given = req.headers.get('x-api-key') ?? (auth?.startsWith('Bearer ') ? auth.slice(7) : '')
  const a = Buffer.from(given ?? '')
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

// Best-effort per-instance limiter (the key is the real gate).
const hits = new Map<string, { n: number; t: number }>()
function limited(ip: string): boolean {
  const now = Date.now()
  const h = hits.get(ip)
  if (!h || now - h.t > 60_000) { hits.set(ip, { n: 1, t: now }); return false }
  h.n += 1
  return h.n > 30
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

export async function POST(req: NextRequest) {
  if (!authorized(req)) return json({ error: 'Unauthorized' }, 401)
  if (limited(getClientIp(req.headers))) return json({ error: 'Too many requests' }, 429)

  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!b) return json({ error: 'Invalid JSON' }, 400)

  const email = str(b.email, 180).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: 'A valid email is required' }, 400)
  const name = str(b.name, 120)
  const phone = str(b.phone, 40)
  const rawIntent = str(b.intent, 60)
  const intent = (INQUIRY_INTENTS as readonly string[]).includes(rawIntent) ? rawIntent : 'General Inquiry'
  const piece = str(b.piece, 160)
  const preferred = str(b.preferred_time, 160)
  const summary = str(b.summary, 2000)

  const message = [
    'Source: website chat (Atelier assistant)',
    piece ? `Piece: ${piece}` : null,
    preferred ? `Preferred time: ${preferred} (not confirmed — please confirm with the client)` : null,
    summary ? `Chat summary: ${summary}` : null,
  ].filter(Boolean).join('\n')

  const skuMatch = piece.match(/\b([A-Z]{0,2}\d{3,5}[A-Z0-9-]*)\b/)

  try {
    const res = await createLead({
      name: name || null,
      email,
      phone: phone || null,
      intent,
      message,
      sku: skuMatch?.[1] ?? null,
      pieceTitle: piece || null,
      preferredDate: preferred || null,
      pageSlug: 'chat',
    })
    return json({ ok: true, lead_id: res.leadId, crm: res.crmStatus, note: 'Lead saved. The team will confirm the appointment personally.' })
  } catch (e) {
    console.error('[chat-lead] failed:', (e as Error)?.message ?? e)
    return json({ error: 'Could not save the lead' }, 500)
  }
}
