/**
 * blog.ts — SERVER-ONLY data layer for the blog.
 * Queries the Neon `blog_posts` table (populated by the import route).
 *
 * ⚠️  Import ONLY in Server Components or Route Handlers.
 *     Client-safe types live in blog-constants.ts.
 */
import 'server-only'
import { sql } from '@/lib/db'
import { cldUrl, cldBlogThumb } from '@/lib/cloudinary'

/** Hero crop for the full-width detail-page banner (16:9, 1400 px wide). */
const HERO_TRANSFORM = 'c_fill,ar_16:9,g_auto,w_1400,q_auto,f_auto'
import type { BlogPost, BlogCard } from './blog-constants'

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

/** Live posts as lightweight cards for the index (no body).
 *  Pass a category slug to filter to that category. */
export async function getBlogCards(category?: string): Promise<BlogCard[]> {
  const rows = await sql<Omit<BlogRow, 'body' | 'related_skus'>>(
    `SELECT slug, title, date, updated_date, category, excerpt,
            hero_image, hero_video, hero_image_alt, author, status,
            schema_type, schema_faq
       FROM blog_posts
      WHERE status = 'live'
        ${category ? 'AND category = $1' : ''}
      ORDER BY date DESC, display_order ASC`,
    category ? [category] : [],
  )
  return rows.map(r => ({
    slug: r.slug,
    title: r.title,
    date: r.date,
    category: r.category,
    excerpt: r.excerpt,
    heroImage: r.hero_image ? cldBlogThumb(r.hero_image, 900) : null,
    heroImageHd: r.hero_image ? cldBlogThumb(r.hero_image, 1600) : null,
    heroImageAlt: r.hero_image_alt,
    heroVideo: r.hero_video ?? null,
  }))
}

/** One post by slug (full body). Returns null if missing or not live. */
export async function getBlogPost(slug: string): Promise<BlogPost | null> {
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
}

/** Distinct categories that have at least one live post — for filter chips. */
export async function getBlogCategories(): Promise<string[]> {
  const rows = await sql<{ category: string }>(
    `SELECT DISTINCT category FROM blog_posts WHERE status = 'live' ORDER BY category ASC`,
  )
  return rows.map(r => r.category)
}

/** All live slugs — for generateStaticParams. */
export async function getBlogSlugs(): Promise<string[]> {
  const rows = await sql<{ slug: string }>(
    `SELECT slug FROM blog_posts WHERE status = 'live' ORDER BY date DESC`,
  )
  return rows.map(r => r.slug)
}
