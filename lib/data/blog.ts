/**
 * blog.ts — SERVER-ONLY data layer for the blog.
 * Queries the Neon `blog_posts` table (populated by the import route).
 *
 * ⚠️  Import ONLY in Server Components or Route Handlers.
 *     Client-safe types live in blog-constants.ts.
 */
import 'server-only'
import { cache } from 'react'
import { sql } from '@/lib/db'
import { cldUrl, cldBlogThumb } from '@/lib/cloudinary'
import type { BlogPost, BlogCard } from './blog-constants'

const HERO_TRANSFORM = 'c_fill,ar_16:9,g_auto,w_1400,q_auto,f_auto'

interface BlogRow {
  slug: string
  title: string
  date: string
  updated_date: string | null
  category: string
  excerpt: string
  hero_image: string | null
  hero_video: string | null
  hero_image_alt: string | null
  author: string
  status: string
  schema_type: string | null
  schema_faq: boolean
  body: string
  related_skus: string[] | null
}

type CardRow = {
  slug: string
  title: string
  date: string
  category: string
  excerpt: string
  hero_image: string | null
  hero_video: string | null
  hero_image_alt: string | null
}

function mapRow(r: BlogRow): BlogPost {
  return {
    slug: r.slug,
    title: r.title,
    date: r.date,
    updatedDate: r.updated_date,
    category: r.category,
    excerpt: r.excerpt,
    heroImage: r.hero_image ? cldUrl(r.hero_image, HERO_TRANSFORM) : null,
    heroVideo: r.hero_video,
    heroImageAlt: r.hero_image_alt,
    author: r.author,
    status: r.status,
    schemaType: r.schema_type,
    schemaFaq: r.schema_faq,
    body: r.body,
    relatedSkus: r.related_skus ?? [],
  }
}

function mapCardRow(r: CardRow, i: number): BlogCard {
  return {
    slug: r.slug,
    title: r.title,
    date: r.date,
    category: r.category,
    excerpt: r.excerpt,
    heroImage: r.hero_image ? cldBlogThumb(r.hero_image, 900) : null,
    heroImageHd: i === 0 && r.hero_image ? cldBlogThumb(r.hero_image, 1600) : null,
    heroImageAlt: r.hero_image_alt,
    heroVideo: r.hero_video ?? null,
  }
}

/** Live posts as lightweight cards for the index (no body).
 *  Pass a category slug to filter to that category.
 *  Wrapped with React cache() — safe to call from both generateMetadata and
 *  the page component in the same request without double DB round-trips. */
export const getBlogCards = cache(async (category?: string): Promise<BlogCard[]> => {
  const rows = await sql<CardRow>(
    `SELECT slug, title, date, category, excerpt,
            hero_image, hero_video, hero_image_alt
       FROM blog_posts
      WHERE status = 'live'
        ${category ? 'AND category = $1' : ''}
      ORDER BY date DESC, display_order ASC`,
    category ? [category] : [],
  )
  return rows.map(mapCardRow)
})

/** Three related posts for the detail page — same-category first, then recency.
 *  Direct DB query; no full-table load. */
export const getBlogRelated = cache(async (slug: string, category: string): Promise<BlogCard[]> => {
  const rows = await sql<CardRow>(
    `SELECT slug, title, date, category, excerpt,
            hero_image, hero_video, hero_image_alt
       FROM blog_posts
      WHERE slug != $1 AND status = 'live'
      ORDER BY (category = $2)::int DESC, date DESC
      LIMIT 3`,
    [slug, category],
  )
  return rows.map((r, i) => mapCardRow(r, i))
})

/** One post by slug (full body). Returns null if missing or not live. */
export const getBlogPost = cache(async (slug: string): Promise<BlogPost | null> => {
  const rows = await sql<BlogRow>(
    `SELECT slug, title, date, updated_date, category, excerpt,
            hero_image, hero_video, hero_image_alt, author, status,
            schema_type, schema_faq, body, related_skus
       FROM blog_posts
      WHERE slug = $1 AND status = 'live'
      LIMIT 1`,
    [slug],
  )
  return rows[0] ? mapRow(rows[0]) : null
})

/** Distinct categories that have at least one live post — for filter chips.
 *  Wrapped with React cache() — safe to call from generateMetadata and the
 *  page component in the same request without double DB round-trips. */
export const getBlogCategories = cache(async (): Promise<string[]> => {
  const rows = await sql<{ category: string }>(
    `SELECT DISTINCT category FROM blog_posts WHERE status = 'live' ORDER BY category ASC`,
  )
  return rows.map(r => r.category)
})

/** All live slugs — for generateStaticParams. */
export const getBlogSlugs = cache(async (): Promise<string[]> => {
  const rows = await sql<{ slug: string }>(
    `SELECT slug FROM blog_posts WHERE status = 'live' ORDER BY date DESC`,
  )
  return rows.map(r => r.slug)
})
