import { NextRequest, NextResponse } from 'next/server'
import { sql } from '@/lib/db'

/**
 * /api/search — instant catalog search across products + archive.
 *
 * Next-idiomatic replacement for Astro's build-time Pagefind index (which does
 * not exist here). Case-insensitive ILIKE across the searchable text fields of
 * both tables, capped + ranked (exact prefix > word start > substring).
 *
 * GET /api/search?q=<query>   ->  { query, results: SearchResult[] }
 *
 * Result URLs:
 *   product  ->  /jewelry/<category>/<sku>   (detail page; slug === sku)
 *   archive  ->  /archive/<slug>             (intercepting route opens modal; direct load shows standalone page)
 */

export const dynamic = 'force-dynamic'

interface SearchResult {
  type: 'product' | 'archive'
  title: string
  sku: string | null
  category: string | null
  href: string
  thumb: string | null
}

const LIMIT = 12

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get('q') ?? '').trim()

  // Require at least 2 chars to avoid scanning on single keystrokes.
  if (q.length < 2) {
    return NextResponse.json({ query: q, results: [] })
  }

  const like = `%${q}%`
  const prefix = `${q}%`

  const results: SearchResult[] = []

  // ── Products ──────────────────────────────────────────────────────────────
  try {
    const rows = await sql<{
      sku: string
      slug: string
      name: string | null
      category: string | null
      hero_visual: string | null
    }>(
      `SELECT sku, slug, name, category, hero_visual
         FROM products
        WHERE active = true
          AND (product_channel IS NULL OR product_channel != 'Trade')
          AND (name ILIKE $1 OR sku ILIKE $1 OR category ILIKE $1)
        ORDER BY
          (CASE WHEN name ILIKE $2 THEN 0
                WHEN sku  ILIKE $2 THEN 1
                ELSE 2 END),
          name ASC
        LIMIT $3`,
      [like, prefix, LIMIT],
    )
    for (const r of rows) {
      const category = (r.category ?? 'jewelry').toLowerCase()
      results.push({
        type: 'product',
        title: r.name ?? r.sku,
        sku: r.sku,
        category,
        href: `/jewelry/${category}/${r.slug ?? r.sku}`,
        thumb: r.hero_visual ? thumbify(r.hero_visual) : null,
      })
    }
  } catch {
    // products table missing/empty — degrade gracefully, still return archive hits
  }

  // ── Archive ───────────────────────────────────────────────────────────────
  try {
    const rows = await sql<{
      slug: string
      title: string
      sku: string | null
      category: string | null
      gif_url: string | null
    }>(
      `SELECT slug, title, sku, category, gif_url
         FROM archive
        WHERE title    ILIKE $1
           OR sku      ILIKE $1
           OR category ILIKE $1
        ORDER BY
          (CASE WHEN title ILIKE $2 THEN 0
                WHEN sku   ILIKE $2 THEN 1
                ELSE 2 END),
          display_order ASC
        LIMIT $3`,
      [like, prefix, LIMIT],
    )
    for (const r of rows) {
      results.push({
        type: 'archive',
        title: r.title,
        sku: r.sku,
        category: r.category,
        href: `/archive/${encodeURIComponent(r.slug)}`,
        thumb: r.gif_url || null,
      })
    }
  } catch {
    // archive table missing/empty — degrade gracefully
  }

  return NextResponse.json({ query: q, results: results.slice(0, LIMIT * 2) })
}

/** Add small-size Cloudinary transformation to an existing image URL. */
function thumbify(url: string): string {
  if (!url.includes('res.cloudinary.com')) return url
  // Already has a size transform — leave as-is
  if (url.match(/[wh]_\d/)) return url
  return url.replace('/image/upload/', '/image/upload/c_fill,w_144,h_144,f_auto,q_auto/')
}

