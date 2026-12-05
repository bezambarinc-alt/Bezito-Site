import type { MetadataRoute } from 'next'
import { sql } from '@/lib/db'
import { RETAILERS } from '@/lib/data/retailers'

/**
 * Dynamic sitemap — generated at build time with 24h ISR refresh.
 * Pulls products + blog posts from Neon; retailers from static data;
 * everything else is hardcoded. Degrades gracefully if DB is down.
 */
export const revalidate = 86400 // 24 hours

const BASE = 'https://www.bezambar.com'

type Freq = MetadataRoute.Sitemap[number]['changeFrequency']

const STATIC_ROUTES: Array<{ path: string; priority: number; freq: Freq }> = [
  { path: '/',                      priority: 1.0, freq: 'weekly'  },
  { path: '/about-bez-ambar',       priority: 0.8, freq: 'monthly' },
  { path: '/elysian-cut',           priority: 0.8, freq: 'monthly' },
  { path: '/cuts',                  priority: 0.8, freq: 'monthly' },
  { path: '/archive',               priority: 0.75, freq: 'monthly' },
  { path: '/journal',               priority: 0.7, freq: 'weekly'  },
  { path: '/blog',                  priority: 0.7, freq: 'weekly'  },
  { path: '/contact',               priority: 0.7, freq: 'yearly'  },
  { path: '/consultation',          priority: 0.7, freq: 'yearly'  },
  { path: '/bespoke',               priority: 0.7, freq: 'yearly'  },
  { path: '/signup',                priority: 0.5, freq: 'yearly'  },
  { path: '/diamond-education',     priority: 0.7, freq: 'monthly' },
  { path: '/jewelry/rings',         priority: 0.8, freq: 'weekly'  },
  { path: '/jewelry/bands',         priority: 0.75, freq: 'weekly' },
  { path: '/jewelry/bracelets',     priority: 0.75, freq: 'weekly' },
  { path: '/jewelry/earrings',      priority: 0.75, freq: 'weekly' },
  { path: '/jewelry/necklaces',     priority: 0.75, freq: 'weekly' },
  { path: '/jewelry/pendants',      priority: 0.7, freq: 'weekly'  },
  { path: '/ring-size-chart',       priority: 0.6, freq: 'yearly'  },
  { path: '/warranty',              priority: 0.4, freq: 'yearly'  },
  { path: '/privacy-policy',        priority: 0.3, freq: 'yearly'  },
  { path: '/terms',                 priority: 0.3, freq: 'yearly'  },
]

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date()

  // ── Static routes ────────────────────────────────────────────────────────
  const staticEntries: MetadataRoute.Sitemap = STATIC_ROUTES.map(({ path, priority, freq }) => ({
    url: `${BASE}${path}`,
    lastModified: now,
    changeFrequency: freq,
    priority,
  }))

  // ── Retailers (SSG, from constants) ─────────────────────────────────────
  const retailerEntries: MetadataRoute.Sitemap = RETAILERS.map((r) => ({
    url: `${BASE}/retailers/${r.slug}`,
    lastModified: now,
    changeFrequency: 'yearly' as Freq,
    priority: 0.6,
  }))

  // ── Products (Neon DB) ───────────────────────────────────────────────────
  let productEntries: MetadataRoute.Sitemap = []
  try {
    // category IS NOT NULL is load-bearing. 18 active products have no category,
    // and the old `category ?? 'jewelry'` fallback submitted them to Google as
    // /jewelry/jewelry/<slug> — a URL with no page behind it. Those pieces are
    // also invisible in nav and on every category page, so the sitemap was the
    // only thing claiming they exist. Give them a category in Zoho and they
    // reappear here automatically; until then, don't advertise a 404.
    const rows = await sql<{ slug: string; category: string; synced_at: string | null }>(
      `SELECT slug, category, synced_at
         FROM products
        WHERE active = true AND category IS NOT NULL AND category <> ''
        ORDER BY sort_order ASC, name ASC`,
    )
    productEntries = rows.map((r) => ({
      url: `${BASE}/jewelry/${r.category.toLowerCase()}/${r.slug}`,
      lastModified: r.synced_at ? new Date(r.synced_at) : now,
      changeFrequency: 'weekly' as Freq,
      priority: 0.7,
    }))
  } catch {
    // DB unavailable at build time — skip, static routes still ship
  }

  // ── Blog posts (Neon DB) ─────────────────────────────────────────────────
  let blogEntries: MetadataRoute.Sitemap = []
  try {
    const rows = await sql<{ slug: string; updated_date: string | null; date: string | null }>(
      `SELECT slug, updated_date, date
         FROM blog_posts
        WHERE status = 'live'
        ORDER BY date DESC`,
    )
    blogEntries = rows.map((r) => ({
      url: `${BASE}/blog/${r.slug}`,
      lastModified: r.updated_date
        ? new Date(r.updated_date)
        : r.date
        ? new Date(r.date)
        : now,
      changeFrequency: 'monthly' as Freq,
      priority: 0.6,
    }))
  } catch {
    // blog_posts table may not exist yet
  }

  return [...staticEntries, ...retailerEntries, ...productEntries, ...blogEntries]
}
