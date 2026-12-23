import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'
import { sql } from '@/lib/db'
import { getClientIp } from '@/lib/client-ip'

export const dynamic = 'force-dynamic'

/**
 * GET /api/catalog — live product lookup for the Zoho SalesIQ chatbot.
 *
 * Returns ONLY products visible on bezambar.com, with the site's own filters:
 *   consumer: active, category set, channel != 'Trade'  → /jewelry/<category>/<slug>
 *   trade:    active, channel = 'Trade', sku LIKE '5FLX%' → /trade/flex/<slug>
 * The Archive is static and lives in SalesIQ articles instead (Kevin, 2026-12-22).
 * Never returns prices. Read-only.
 *
 * Auth: header `x-api-key: <CATALOG_API_KEY>` (or `Authorization: Bearer <key>`).
 * Query params (at least one of q / ref / category):
 *   q        free text — every word must match name, ref, shape, metal, category,
 *            collection, color or description (e.g. "pear platinum pendant")
 *   ref      exact reference number, e.g. C0728
 *   category rings | bands | bracelets | earrings | necklaces | pendants
 *   type     consumer | trade | all (default all)
 *   limit    1–20 (default 8)
 */

const SITE = 'https://www.bezambar.com'
const CATEGORIES = ['rings', 'bands', 'bracelets', 'earrings', 'necklaces', 'pendants']

// Best-effort per-instance limiter (the API key is the real gate).
const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 120
const hits = new Map<string, { n: number; t: number }>()
function rateLimited(ip: string): boolean {
  const now = Date.now()
  const h = hits.get(ip)
  if (!h || now - h.t > WINDOW_MS) { hits.set(ip, { n: 1, t: now }); return false }
  h.n += 1
  if (hits.size > 5000) hits.clear()
  return h.n > MAX_PER_WINDOW
}

function authorized(req: NextRequest): boolean {
  const expected = process.env.CATALOG_API_KEY
  if (!expected) return false // fail closed
  const auth = req.headers.get('authorization')
  const given = req.headers.get('x-api-key') ?? (auth?.startsWith('Bearer ') ? auth.slice(7) : '')
  const a = Buffer.from(given ?? '')
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } })

const clean = (v: unknown): string | null => {
  if (v == null) return null
  const s = (Array.isArray(v) ? v.join(', ') : String(v))
    .replace(/&reg;/g, '®').replace(/&eacute;/g, 'é').replace(/&amp;/g, '&')
    .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  return s || null
}
const ct = (v: unknown) => {
  const s = clean(v)
  return s && /^[0-9.]+$/.test(s) ? `${Number(s)} ct` : s
}

interface Row {
  sku: string; name: string; slug: string; category: string | null; product_channel: string | null
  collection: string | null; metal: string | null; available_metals: string[] | null
  stone_shape: string | null; stone_color: string | null; stone_clarity: string | null
  center_stone_weight: string | null; total_carat_weight: string | null; stone_weight_each: string | null
  stone_count: string | number | null; subtitle: string | null; editorial: string | null; description: string | null
}

export async function GET(req: NextRequest) {
  if (!authorized(req)) return json({ error: 'Unauthorized' }, 401)
  if (rateLimited(getClientIp(req.headers))) return json({ error: 'Too many requests' }, 429)

  const p = req.nextUrl.searchParams
  const q = (p.get('q') ?? '').trim().slice(0, 120)
  const ref = (p.get('ref') ?? '').trim().slice(0, 40)
  const category = (p.get('category') ?? '').trim().toLowerCase()
  const type = (p.get('type') ?? 'all').toLowerCase()
  const limit = Math.min(20, Math.max(1, parseInt(p.get('limit') ?? '8', 10) || 8))

  if (!q && !ref && !category) return json({ error: 'Provide q, ref or category' }, 400)
  if (category && !CATEGORIES.includes(category)) return json({ error: `category must be one of ${CATEGORIES.join(', ')}` }, 400)
  if (!['all', 'consumer', 'trade'].includes(type)) return json({ error: 'type must be consumer, trade or all' }, 400)

  const where: string[] = []
  const args: unknown[] = []
  const arg = (v: unknown) => { args.push(v); return `$${args.length}` }

  // Visibility — mirrors the site's queries exactly.
  const consumer = `(category IS NOT NULL AND (product_channel IS NULL OR product_channel != 'Trade'))`
  const trade = `(product_channel = 'Trade' AND sku LIKE '5FLX%')`
  where.push('active = true')
  where.push(type === 'consumer' ? consumer : type === 'trade' ? trade : `(${consumer} OR ${trade})`)

  if (ref) where.push(`upper(regexp_replace(sku, '\\s', '', 'g')) LIKE ${arg(ref.toUpperCase().replace(/\s/g, '') + '%')}`)
  if (category) where.push(`lower(category) = ${arg(category)}`)
  if (q) {
    const words = q.toLowerCase().split(/[^a-z0-9.\-éè]+/i).filter(w => w.length > 1).slice(0, 8)
    for (const w of words) {
      const term = arg(`%${w.replace(/[%_]/g, '')}%`)
      where.push(`(lower(concat_ws(' ', name, sku, category, collection, metal, array_to_string(available_metals, ' '),
        stone_shape, stone_color, stone_clarity, subtitle, editorial, description, product_type)) LIKE ${term})`)
    }
  }

  const rows = await sql<Row>(
    `SELECT sku, name, slug, category, product_channel, collection, metal, available_metals,
            stone_shape, stone_color, stone_clarity, center_stone_weight, total_carat_weight,
            stone_weight_each, stone_count, subtitle, editorial, description
       FROM products
      WHERE ${where.join(' AND ')}
      ORDER BY featured DESC NULLS LAST, sort_order ASC NULLS LAST, name ASC
      LIMIT ${arg(limit)}`,
    args,
  )

  const results = rows.map(r => {
    const isTrade = r.product_channel === 'Trade'
    const cat = (r.category ?? '').toLowerCase()
    return {
      name: clean(r.name),
      ref: clean(r.sku),
      type: isTrade ? 'trade' : 'consumer',
      category: isTrade ? 'bracelets' : cat,
      url: isTrade ? `${SITE}/trade/flex/${r.slug}` : `${SITE}/jewelry/${cat}/${r.slug}`,
      collection: clean(r.collection),
      metal: clean(r.available_metals?.length ? r.available_metals : r.metal),
      stone_shape: clean(r.stone_shape),
      center_stone: ct(r.center_stone_weight),
      each_stone: ct(r.stone_weight_each),
      total_carat_weight: ct(r.total_carat_weight),
      stone_count: clean(r.stone_count),
      color: clean(r.stone_color),
      clarity: clean(r.stone_clarity),
      // Same precedence as the product page lede (lib/queries.ts): editorial is synced
      // from Zoho; the legacy description column is not, and can be stale.
      description: clean(r.editorial || r.description || r.subtitle)?.slice(0, 600) ?? null,
    }
  })

  return json({
    count: results.length,
    results,
    note: 'Prices are given individually by a specialist. Pieces are custom made to order, typically 3–5 weeks.',
  })
}
