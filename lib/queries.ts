import { sql } from '@/lib/db'
import type { Product, ProductMedia, ProductSpecs, MetalImages } from '@/types/products'
import { CATEGORY_ORDER } from '@/lib/data/categories'
import { cldVideo } from '@/lib/cloudinary'

/**
 * Read helpers for the `products` cache (Zoho CRM mirror).
 * Reads from individual columns (populated by pim-sync).
 * The `specs` / `media` JSONB columns are legacy — do not query them.
 */

/** Derive a Cloudinary still poster from a video URL (so cards always get a valid image). */
function cloudinaryPoster(videoUrl: string, seconds = 1.0): string {
  return videoUrl
    .replace('/video/upload/', `/video/upload/so_${seconds},f_jpg,w_1200,c_fit/`)
    .replace(/\.mp4$/i, '.jpg')
    .replace(/\.webm$/i, '.jpg')
}

/**
 * Detect whether a Cloudinary URL is a video or image.
 * Image extensions always win over the /video/upload/ path prefix
 * (e.g. C0878_zocjks.jpg lives under /video/upload/ but is a still).
 */
function isVideoUrl(url: string): boolean {
  if (/\.(jpg|jpeg|png|webp|avif|gif)(\?|$)/i.test(url)) return false
  if (/\.(mp4|webm|mov)(\?|$)/i.test(url)) return true
  return /\/video\/upload\//.test(url)
}

/** Map individual Neon columns → the Product view shape. */
function rowToProduct(r: Record<string, unknown>): Product {
  const heroVisual = r.hero_visual       as string | null
  const editVisual = r.editorial_visual  as string | null

  const heroIsVideo = heroVisual ? isVideoUrl(heroVisual) : false
  const editIsImage = editVisual ? !isVideoUrl(editVisual) : false

  // Only video URLs go into heroVideo — images get displayed as <img>
  const heroVideo  = heroIsVideo ? cldVideo(heroVisual, 1080) : null
  // Poster is always a frame extracted from the video itself (so_1.0).
  // Using editorial_visual as poster creates a jarring mismatch jump-cut.
  const heroPoster = heroVideo
    ? cloudinaryPoster(heroVideo)                       // frame from the video
    : (!heroIsVideo ? heroVisual : null)                // hero is image → use it

  const media: ProductMedia[] = []
  if (heroVideo)        media.push({ url: heroVideo,  type: 'video', label: 'Hero', poster: heroPoster ?? undefined })
  else if (heroVisual)  media.push({ url: heroVisual, type: 'image', label: 'Hero' })
  if (editVisual && editVisual !== heroVisual)
    media.push({ url: editVisual, type: editIsImage ? 'image' : 'video', label: 'Editorial' })

  const specs: ProductSpecs = {
    category:          (r.category        as string) ?? undefined,
    collection:        (r.collection      as string) ?? undefined,
    subtitle:          (r.subtitle        as string) ?? undefined,
    lede:              (r.editorial       as string) ?? (r.description as string) ?? undefined,
    codeName:          (r.name            as string) ?? undefined,
    metal:             (r.metal           as string) ?? undefined,
    gemStone:          (r.stone_shape     as string) ?? undefined,
    caratWeight:       r.total_carat_weight != null
                         ? parseFloat(String(r.total_carat_weight)).toString()
                         : (r.stone_carats as string) ?? undefined,
    centerStoneWeight: r.center_stone_weight != null ? parseFloat(String(r.center_stone_weight)).toString() : undefined,
    color:             (r.stone_color     as string) ?? undefined,
    clarity:           (r.stone_clarity   as string) ?? undefined,
    heroVideoUrl:      heroVideo  ?? undefined,
    heroPosterUrl:     heroPoster ?? undefined,
    madeIn:            'Los Angeles',
    stoneNotes:        (r.stone_notes as string) ?? undefined,
  }

  return {
    sku:         r.sku       as string,
    slug:        r.slug      as string ?? (r.sku as string),
    view1Url:    (r.view_1_url as string | null) ?? null,
    view2Url:    (r.view_2_url as string | null) ?? null,
    view3Url:    (r.view_3_url as string | null) ?? null,
    zohoId:      r.zoho_id   as string,
    name:        r.name      as string,
    featured:    Boolean(r.featured),
    specs,
    price:       null,
    media,
    syncedAt:    r.synced_at as string,
    relatedSkus:        (r.related_skus as string[] | null) ?? [],
    ijewelUrl:          (r.ijewel_url as string | null) ?? null,
    interactiveIsHero:  Boolean(r.interactive_is_hero),
    metalImages:        (r.metal_images as MetalImages | null) ?? undefined,
    availableMetals:    (r.available_metals as string[] | null) ?? undefined,
    productType:        (r.product_type as string | null) ?? undefined,
    stoneCount:         r.stone_count != null ? Number(r.stone_count) : null,
    stoneWeightEach:    r.stone_weight_each != null ? Number(r.stone_weight_each) : null,
    productChannel:     (r.product_channel as string | null) ?? null,
  }
}

const COLS = `
  sku, slug, zoho_id, name, category, subtitle, editorial, description,
  hero_visual, editorial_visual, metal, stone_shape, stone_carats,
  stone_color, stone_clarity, stone_notes, total_carat_weight,
  center_stone_weight, collection, active, featured, sort_order, synced_at,
  view_1_url, view_2_url, view_3_url, related_skus,
  ijewel_url, interactive_is_hero,
  metal_images, available_metals,
  product_type, stone_count, stone_weight_each, product_channel`

/**
 * URL-safe normalisation of the sku column, mirroring deriveSlug()'s SKU
 * fallback in app/api/cron/pim-sync/route.ts.
 *
 * The old backstop was a bare `sku = $1`, which could never fire: Postgres `=`
 * is case-sensitive and real SKUs are upper-case with spaces around the dash
 * ('C0536 - 1TSROVPS'), while the URLs that need rescuing are lower-case and
 * hyphenated ('c0536-1tsrovps'). Normalising both sides makes the fallback do
 * what its comment always claimed it did.
 *
 * Seq-scans instead of using the slug index — fine on a ~100-row table, and
 * only reached when the indexed `slug = $1` half of the OR misses.
 */
const SKU_AS_SLUG = `btrim(lower(regexp_replace(sku, '[^a-zA-Z0-9]+', '-', 'g')), '-')`

export async function getProductBySlug(slug: string): Promise<Product | null> {
  // Query by slug column (URL-safe, derived from the product name at sync time).
  // Fallback to a normalised SKU match for backward compat with old SKU links.
  const [row] = await sql<Record<string, unknown>>(
    `SELECT ${COLS} FROM products
      WHERE (slug = $1 OR ${SKU_AS_SLUG} = lower($1)) AND active = true
      LIMIT 1`,
    [slug],
  )
  return row ? rowToProduct(row) : null
}

/** Same as getProductBySlug but ignores active flag — for admin draft preview. */
export async function getProductBySlugPreview(slug: string): Promise<Product | null> {
  const [row] = await sql<Record<string, unknown>>(
    `SELECT ${COLS} FROM products
      WHERE slug = $1 OR ${SKU_AS_SLUG} = lower($1)
      LIMIT 1`,
    [slug],
  )
  return row ? rowToProduct(row) : null
}

export async function getProductsByCategory(category: string): Promise<Product[]> {
  const rows = await sql<Record<string, unknown>>(
    `SELECT ${COLS} FROM products
      WHERE lower(category) = lower($1) AND active = true
        AND (product_channel IS NULL OR product_channel != 'Trade')
      ORDER BY featured DESC, sort_order ASC, name ASC`,
    [category],
  )
  return rows.map(rowToProduct)
}

export async function getAllProducts(): Promise<Product[]> {
  const rows = await sql<Record<string, unknown>>(
    `SELECT ${COLS} FROM products WHERE active = true
      ORDER BY category ASC, featured DESC, sort_order ASC, name ASC`,
  )
  return rows.map(rowToProduct)
}

/** Active categories with at least one product — drives nav + jewelry landing. */
export async function getActiveCategories(): Promise<string[]> {
  const rows = await sql<{ category: string }>(
    `SELECT DISTINCT category FROM products
      WHERE active = true AND category IS NOT NULL
        AND (product_channel IS NULL OR product_channel != 'Trade')`,
  )
  return rows
    .map(r => r.category)
    .sort((a, b) => {
      const ai = CATEGORY_ORDER.indexOf(a.toLowerCase())
      const bi = CATEGORY_ORDER.indexOf(b.toLowerCase())
      if (ai === -1 && bi === -1) return a.localeCompare(b) // unknowns: alphabetical at end
      if (ai === -1) return 1
      if (bi === -1) return -1
      return ai - bi
    })
}

/** Active collections with at least one product — drives nav Collections section. */
export async function getActiveCollections(): Promise<string[]> {
  const rows = await sql<{ collection: string }>(
    `SELECT DISTINCT collection FROM products
      WHERE active = true AND collection IS NOT NULL
      ORDER BY collection ASC`,
  )
  return rows.map(r => r.collection)
}

/** Featured products — drives 'From the Atelier' nav section. */
export async function getFeaturedProducts(): Promise<Product[]> {
  const rows = await sql<Record<string, unknown>>(
    `SELECT ${COLS} FROM products WHERE active = true AND featured = true
      AND (product_channel IS NULL OR product_channel != 'Trade')
      ORDER BY sort_order ASC, name ASC`,
  )
  return rows.map(rowToProduct)
}

/** All products in a named collection. */
export async function getProductsByCollection(collection: string): Promise<Product[]> {
  const rows = await sql<Record<string, unknown>>(
    `SELECT ${COLS} FROM products
      WHERE lower(collection) = lower($1) AND active = true
      ORDER BY featured DESC, sort_order ASC, name ASC`,
    [collection],
  )
  return rows.map(rowToProduct)
}

/** Adjacent products within the same category (prev/next) for PDP navigation. */
export async function getAdjacentProducts(
  slug: string,
  category: string,
): Promise<{
  prev: { slug: string; name: string } | null
  next: { slug: string; name: string } | null
}> {
  const rows = await sql<{
    prev_slug: string | null
    prev_name: string | null
    next_slug: string | null
    next_name: string | null
  }>(
    `WITH ordered AS (
       SELECT slug, name,
              LAG(slug) OVER (ORDER BY featured DESC, sort_order ASC, name ASC)  AS prev_slug,
              LAG(name) OVER (ORDER BY featured DESC, sort_order ASC, name ASC)  AS prev_name,
              LEAD(slug) OVER (ORDER BY featured DESC, sort_order ASC, name ASC) AS next_slug,
              LEAD(name) OVER (ORDER BY featured DESC, sort_order ASC, name ASC) AS next_name
       FROM products
       WHERE active = true AND lower(category) = lower($2)
     )
     SELECT prev_slug, prev_name, next_slug, next_name
     FROM ordered WHERE slug = $1 LIMIT 1`,
    [slug, category],
  )
  const row = rows[0]
  if (!row) return { prev: null, next: null }
  return {
    prev: row.prev_slug ? { slug: row.prev_slug, name: row.prev_name! } : null,
    next: row.next_slug ? { slug: row.next_slug, name: row.next_name! } : null,
  }
}

export interface TradeRelatedCard {
  sku: string
  slug: string
  stoneWeightEach: number | null
  totalCaratWeight: number | null
  metalImages: MetalImages | null
  availableMetals: string[] | null
}

/** Related trade products of the same cut — drives the PDP carousel. */
export async function getTradeRelatedByCut(skuPattern: string, excludeSlug: string): Promise<TradeRelatedCard[]> {
  const rows = await sql<{
    sku: string
    slug: string
    stone_weight_each: string | null
    total_carat_weight: string | null
    metal_images: MetalImages | null
    available_metals: string[] | null
  }>(
    `SELECT sku, slug, stone_weight_each, total_carat_weight, metal_images, available_metals
     FROM products
     WHERE product_channel = 'Trade' AND sku LIKE $1 AND active = true AND slug != $2
     ORDER BY sort_order ASC, sku ASC`,
    [skuPattern, excludeSlug],
  )
  return rows.map(r => ({
    sku: r.sku,
    slug: r.slug,
    stoneWeightEach: r.stone_weight_each != null ? parseFloat(r.stone_weight_each) : null,
    totalCaratWeight: r.total_carat_weight != null ? parseFloat(r.total_carat_weight) : null,
    metalImages: r.metal_images,
    availableMetals: r.available_metals,
  }))
}

export interface TradeVariantRow {
  sku: string
  slug: string
  stoneWeightEach: number | null
  totalCaratWeight: number | null
  metalImages: MetalImages | null
  availableMetals: string[] | null
}

/**
 * Every Flex bracelet shown on /trade/flex (same visibility rule as the grid:
 * active, Trade, 5FLX%, has metal_images and at least one metal). Drives the
 * Stone / Stone size selectors on the trade PDP.
 */
export async function getTradeVariants(): Promise<TradeVariantRow[]> {
  const rows = await sql<{
    sku: string
    slug: string
    stone_weight_each: string | null
    total_carat_weight: string | null
    metal_images: MetalImages | null
    available_metals: string[] | null
  }>(
    `SELECT sku, slug, stone_weight_each, total_carat_weight, metal_images, available_metals
     FROM products
     WHERE product_channel = 'Trade' AND sku LIKE '5FLX%' AND active = true
       AND metal_images IS NOT NULL
       AND available_metals IS NOT NULL AND cardinality(available_metals) > 0
     ORDER BY sku ASC`,
  )
  return rows.map(r => ({
    sku: r.sku,
    slug: r.slug,
    stoneWeightEach: r.stone_weight_each != null ? parseFloat(r.stone_weight_each) : null,
    totalCaratWeight: r.total_carat_weight != null ? parseFloat(r.total_carat_weight) : null,
    metalImages: r.metal_images,
    availableMetals: r.available_metals,
  }))
}

/** For generateStaticParams — { category, slug } pairs for all active products. */
export async function getAllProductParams(): Promise<{ category: string; slug: string }[]> {
  const rows = await sql<{ slug: string; category: string | null }>(
    `SELECT slug, category FROM products WHERE active = true
      AND (product_channel IS NULL OR product_channel != 'Trade')`,
  )
  return rows.map(r => ({ category: (r.category ?? 'jewelry').toLowerCase(), slug: r.slug }))
}

/** Slim product list for nav drill-down — slug, name, category only. */
export async function getNavProducts(): Promise<{ slug: string; name: string; category: string }[]> {
  return sql<{ slug: string; name: string; category: string }>(
    `SELECT slug, name, lower(category) AS category FROM products
      WHERE active = true AND category IS NOT NULL
        AND (product_channel IS NULL OR product_channel != 'Trade')
      ORDER BY featured DESC, sort_order ASC, name ASC`,
  )
}

export interface RelatedCard {
  slug: string
  name: string
  category: string
  heroPosterUrl?: string
}

/**
 * Fetch related products by their leading SKU code (the alphanumeric prefix before
 * any suffix, e.g. "C0536" matches "C0536-1TSROVPS"). Preserves authored order.
 * Returns empty array if skus is empty.
 */
export async function getRelatedProducts(skus: string[], currentSku: string): Promise<RelatedCard[]> {
  const codes = skus
    .map(s => (s.match(/^[A-Za-z0-9]+/)?.[0] ?? '').toUpperCase())
    .filter(Boolean)
  if (!codes.length) return []
  const rows = await sql<Record<string, unknown>>(
    `SELECT ${COLS} FROM products
      WHERE active = true
        AND sku <> $2
        AND upper(regexp_replace(sku, '^[[:space:]]*([A-Za-z0-9]+).*$', '\\1')) = ANY($1::text[])`,
    [codes, currentSku],
  )
  const byCode = new Map<string, RelatedCard>()
  for (const r of rows) {
    const p = rowToProduct(r)
    const code = (p.sku.match(/^[A-Za-z0-9]+/)?.[0] ?? '').toUpperCase()
    if (!byCode.has(code)) {
      byCode.set(code, {
        slug: p.slug,
        name: p.name,
        category: (p.specs.category ?? '').toLowerCase(),
        heroPosterUrl: p.specs.heroPosterUrl,
      })
    }
  }
  return codes.map(c => byCode.get(c)).filter((x): x is RelatedCard => !!x)
}
