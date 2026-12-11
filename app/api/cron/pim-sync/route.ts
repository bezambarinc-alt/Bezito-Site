import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { sql } from '@/lib/db'
import { isAuthorizedAgent, hasValidBearerSecret } from '@/lib/agent-auth'
import { getZohoToken, invalidateZohoToken } from '@/lib/zoho-auth'

/**
 * Zoho CRM Products → Neon products cache sync.
 *
 * Replaces the Plytix sync (2026-08-31). Zoho CRM Products is now the PIM.
 * Darryl creates/edits products in Zoho CRM; this cron pushes them to Neon
 * which feeds bezambar.com.
 *
 * Field mapping: Zoho CRM Products → Neon products table
 *   Product_Name        → name
 *   Product_Code        → sku  (also used to derive slug)
 *   Product_Category    → category (title-case → lowercase)
 *   id                  → zoho_id (Zoho CRM Products record ID)
 *   Subtitle            → subtitle
 *   Editorial           → editorial
 *   Metal               → metal
 *   Stone_Shape         → stone_shape
 *   Stone_Color         → stone_color
 *   Stone_Clarity       → stone_clarity
 *   Stone_Carats        → stone_carats
 *   Stone_Notes         → stone_notes
 *   Total_Carat_Weight  → total_carat_weight
 *   Center_Stone_Weight → center_stone_weight
 *   Collection          → collection
 *   Hero_Visual         → hero_visual
 *   Editorial_Visual    → editorial_visual
 *   Visual_Top          → view_1_url
 *   Visual_Concept      → view_2_url
 *   Visual_Stone_Sketch → view_3_url
 *
 * NOTE: active + featured are Neon-only. NOT synced from Zoho. Managed via admin PATCH.
 */

export const maxDuration = 300
export const dynamic = 'force-dynamic'

const ZOHO_CRM_BASE = 'https://www.zohoapis.com/crm/v3'
const FIELDS = [
  'Product_Name', 'Product_Code', 'Product_Category', 'Product_Active',
  'Subtitle', 'Editorial', 'Metal',
  'Stone_Shape', 'Stone_Color', 'Stone_Clarity', 'Stone_Carats', 'Stone_Notes',
  'Total_Carat_Weight', 'Center_Stone_Weight', 'Collection',
  'Hero_Visual', 'Editorial_Visual',
  'Visual_Top', 'Visual_Concept', 'Visual_Stone_Sketch',
  'Related_Products',
  'iJewel_URL', 'Interactive_Is_Hero',
  'Product_Channel',
  'Platinum_Front_URL', 'Platinum_Top_URL', 'Platinum_Angled_URL', 'Platinum_Video_URL', 'Platinum_Closeup_URL', 'Platinum_Model_URL', 'Platinum_CA_URL',
  'Rose_Gold_Front_URL', 'Rose_Gold_Top_URL', 'Rose_Gold_Angled_URL', 'Rose_Gold_Video_URL', 'Rose_Gold_Closeup_URL', 'Rose_Gold_Model_URL', 'Rose_Gold_CA_URL',
  'Yellow_Gold_Front_URL', 'Yellow_Gold_Top_URL', 'Yellow_Gold_Angled_URL', 'Yellow_Gold_Video_URL', 'Yellow_Gold_Closeup_URL', 'Yellow_Gold_Model_URL', 'Yellow_Gold_CA_URL',
  'Black_Gold_Front_URL', 'Black_Gold_Top_URL', 'Black_Gold_Angled_URL', 'Black_Gold_Model_URL', 'Black_Gold_Video_URL', 'Black_Gold_Closeup_URL',
  'Available_Metals',
  'Product_Type', 'Stone_Count', 'Stone_Weight_Each',
]

// Zoho CRM v3 GET /Products accepts at most 50 fields per request (HTTP 400 above
// that — this broke the sync 2026-12-03 when FIELDS reached 52). Fetch in batches
// and merge by record id so the list can keep growing.
const MAX_FIELDS_PER_REQUEST = 50
const FIELD_BATCHES: string[] = []
for (let i = 0; i < FIELDS.length; i += MAX_FIELDS_PER_REQUEST) {
  FIELD_BATCHES.push(FIELDS.slice(i, i + MAX_FIELDS_PER_REQUEST).join(','))
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

const str = (v: unknown): string | undefined =>
  typeof v === 'string' && v.trim() ? v.trim() : undefined

// Strip Cloudinary version segments (/v1234567890/) so stored URLs always
// resolve to the latest upload at that path, not a pinned historical version.
const stripCldVersion = (url: string): string =>
  url.replace(/\/upload\/v\d+\//, '/upload/')

const cldAsset = (v: unknown): string | undefined => {
  const s = str(v)
  return s ? stripCldVersion(s) : undefined
}

const CAT_SINGULAR: Record<string, string> = {
  rings: 'ring', necklaces: 'necklace', bracelets: 'bracelet',
  bands: 'band', earrings: 'earring', pendants: 'pendant',
}

function deriveSlug(name: string, category: string | null, skuFallback: string): string {
  const parts = name.split('|').map(p => p.trim()).filter(Boolean)
  const base = parts.join(' ')
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/^-+|-+$/g, '')
  if (!base) return skuFallback.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  const catWord = CAT_SINGULAR[category?.toLowerCase() ?? ''] ?? ''
  return catWord && !base.includes(catWord) ? `${base}-${catWord}` : base
}

interface ZohoProduct {
  id: string
  Product_Name?: string
  Product_Code?: string
  Product_Category?: string
  Product_Active?: boolean
  Subtitle?: string
  Editorial?: string
  Metal?: string
  Stone_Shape?: string
  Stone_Color?: string
  Stone_Clarity?: string
  Stone_Carats?: string
  Stone_Notes?: string
  Total_Carat_Weight?: number | string | null
  Center_Stone_Weight?: number | string | null
  Collection?: string
  Hero_Visual?: string
  Editorial_Visual?: string
  Visual_Top?: string
  Visual_Concept?: string
  Visual_Stone_Sketch?: string
  Related_Products?: string
  iJewel_URL?: string
  Interactive_Is_Hero?: boolean
  Product_Channel?: string
  Platinum_Front_URL?: string
  Platinum_Top_URL?: string
  Platinum_Angled_URL?: string
  Platinum_Video_URL?: string
  Platinum_Closeup_URL?: string
  Platinum_Model_URL?: string
  Rose_Gold_Front_URL?: string
  Rose_Gold_Top_URL?: string
  Rose_Gold_Angled_URL?: string
  Rose_Gold_Video_URL?: string
  Rose_Gold_Closeup_URL?: string
  Rose_Gold_Model_URL?: string
  Yellow_Gold_Front_URL?: string
  Yellow_Gold_Top_URL?: string
  Yellow_Gold_Angled_URL?: string
  Yellow_Gold_Video_URL?: string
  Yellow_Gold_Closeup_URL?: string
  Yellow_Gold_Model_URL?: string
  Platinum_CA_URL?: string
  Rose_Gold_CA_URL?: string
  Yellow_Gold_CA_URL?: string
  Black_Gold_Front_URL?: string
  Black_Gold_Top_URL?: string
  Black_Gold_Angled_URL?: string
  Black_Gold_Model_URL?: string
  Black_Gold_Video_URL?: string
  Black_Gold_Closeup_URL?: string
  Available_Metals?: string[] | string | null
  Product_Type?: string
  Stone_Count?: number | string | null
  Stone_Weight_Each?: number | string | null
}

function buildMetalImages(p: ZohoProduct): object | null {
  const pt = { front: cldAsset(p.Platinum_Front_URL), model: cldAsset(p.Platinum_Model_URL), top: cldAsset(p.Platinum_Top_URL), angled: cldAsset(p.Platinum_Angled_URL), video: cldAsset(p.Platinum_Video_URL), closeup: cldAsset(p.Platinum_Closeup_URL), closeup_angled: cldAsset(p.Platinum_CA_URL) }
  const rg = { front: cldAsset(p.Rose_Gold_Front_URL), model: cldAsset(p.Rose_Gold_Model_URL), top: cldAsset(p.Rose_Gold_Top_URL), angled: cldAsset(p.Rose_Gold_Angled_URL), video: cldAsset(p.Rose_Gold_Video_URL), closeup: cldAsset(p.Rose_Gold_Closeup_URL), closeup_angled: cldAsset(p.Rose_Gold_CA_URL) }
  const yg = { front: cldAsset(p.Yellow_Gold_Front_URL), model: cldAsset(p.Yellow_Gold_Model_URL), top: cldAsset(p.Yellow_Gold_Top_URL), angled: cldAsset(p.Yellow_Gold_Angled_URL), video: cldAsset(p.Yellow_Gold_Video_URL), closeup: cldAsset(p.Yellow_Gold_Closeup_URL), closeup_angled: cldAsset(p.Yellow_Gold_CA_URL) }
  const bg = { front: cldAsset(p.Black_Gold_Front_URL), model: cldAsset(p.Black_Gold_Model_URL), top: cldAsset(p.Black_Gold_Top_URL), angled: cldAsset(p.Black_Gold_Angled_URL), video: cldAsset(p.Black_Gold_Video_URL), closeup: cldAsset(p.Black_Gold_Closeup_URL) }
  const hasAny = [pt, rg, yg, bg].some(m => Object.values(m).some(Boolean))
  if (!hasAny) return null
  const result: Record<string, object> = {}
  if (Object.values(pt).some(Boolean)) result.platinum = pt
  if (Object.values(rg).some(Boolean)) result.rose_gold = rg
  if (Object.values(yg).some(Boolean)) result.yellow_gold = yg
  if (Object.values(bg).some(Boolean)) result.black_gold = bg
  return result
}

function parseAvailableMetals(v: unknown): string[] | null {
  if (Array.isArray(v) && v.length > 0) return v.map(String).filter(Boolean)
  if (typeof v === 'string' && v.trim()) {
    const parts = v.split(';').map(s => s.trim()).filter(Boolean)
    return parts.length ? parts : null
  }
  return null
}

const parseRelatedSkus = (v: unknown): string[] | null => {
  if (typeof v !== 'string' || !v.trim()) return null
  const codes = v.split(',')
    .map(s => s.trim().toUpperCase())
    .filter(Boolean)
  return codes.length ? Array.from(new Set(codes)) : null
}

async function fetchProductBatch(token: string, fields: string): Promise<ZohoProduct[]> {
  const all: ZohoProduct[] = []
  let page = 1
  let moreRecords = true

  while (moreRecords) {
    const res = await fetch(
      `${ZOHO_CRM_BASE}/Products?fields=${fields}&per_page=200&page=${page}&sort_by=id&sort_order=asc`,
      { headers: { Authorization: `Zoho-oauthtoken ${token}` } },
    )

    if (res.status === 401) {
      invalidateZohoToken()
      throw new Error('Zoho token expired mid-sync — will retry on next run')
    }

    if (!res.ok) {
      const body = await res.text().catch(() => '')
      throw new Error(`Zoho Products fetch failed: ${res.status} page=${page} ${body.slice(0, 200)}`)
    }

    const json = (await res.json()) as {
      data?: ZohoProduct[]
      info?: { more_records?: boolean }
    }

    const records = json.data ?? []
    all.push(...records)
    moreRecords = json.info?.more_records ?? false
    page++

    if (moreRecords) await sleep(300) // gentle pacing
  }

  return all
}

async function fetchAllProducts(token: string): Promise<ZohoProduct[]> {
  const byId = new Map<string, ZohoProduct>()
  for (const [i, fields] of FIELD_BATCHES.entries()) {
    if (i > 0) await sleep(300)
    for (const rec of await fetchProductBatch(token, fields)) {
      const id = String((rec as { id?: unknown }).id ?? '')
      if (!id) continue
      byId.set(id, { ...(byId.get(id) ?? {}), ...rec } as ZohoProduct)
    }
  }
  return [...byId.values()]
}

export async function GET(req: NextRequest) {
  // Fail closed. This route ends in a DELETE that can empty the products table,
  // so an unset CRON_SECRET must mean "nobody gets in", not "Bearer undefined
  // gets in". hasValidBearerSecret skips unset vars and compares in constant time.
  const agentOk = await isAuthorizedAgent(req)
  if (!agentOk && !hasValidBearerSecret(req, 'CRON_SECRET', 'BEZITO_SECRET')) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  try {
    const token = await getZohoToken()
    const products = await fetchAllProducts(token)

    let upserted = 0
    const syncedSkus: string[] = []
    const syncedCollections = new Set<string>()
    const syncedPages: { slug: string; category: string }[] = []
    const errors: { sku?: string; error: string }[] = []
    const seenSlugs = new Map<string, string>() // slug → sku, for collision detection

    for (const p of products) {
      const sku = str(p.Product_Code)
      if (!sku) continue

      try {
        const category = str(p.Product_Category)?.toLowerCase().replace(/\s+/g, '-') ?? null
        const skuSlug = sku.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
        let slug = deriveSlug(str(p.Product_Name) ?? sku, category, sku)
        if (seenSlugs.has(slug) && seenSlugs.get(slug) !== sku) {
          slug = `${slug}-${skuSlug}`
        }
        seenSlugs.set(slug, sku)

        const totalCaratWeight =
          p.Total_Carat_Weight != null ? parseFloat(String(p.Total_Carat_Weight)) : null
        const centerStoneWeight =
          p.Center_Stone_Weight != null ? parseFloat(String(p.Center_Stone_Weight)) : null

        const metalImages = buildMetalImages(p)
        const availableMetals = parseAvailableMetals(p.Available_Metals)

        await sql(
          `INSERT INTO products(
            sku, slug, zoho_id, name,
            category, subtitle, editorial,
            hero_visual, editorial_visual,
            metal, stone_shape, stone_carats, stone_color, stone_clarity, stone_notes,
            total_carat_weight, center_stone_weight, collection,
            view_1_url, view_2_url, view_3_url, related_skus,
            ijewel_url, interactive_is_hero,
            product_channel,
            metal_images, available_metals,
            product_type, stone_count, stone_weight_each,
            synced_at
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22::text[],$23,$24,$25,$26,$27::text[],$28,$29,$30,now())
          ON CONFLICT (sku) DO UPDATE SET
            slug             = EXCLUDED.slug,
            zoho_id          = EXCLUDED.zoho_id,
            name             = EXCLUDED.name,
            category         = EXCLUDED.category,
            subtitle         = EXCLUDED.subtitle,
            editorial        = EXCLUDED.editorial,
            hero_visual      = EXCLUDED.hero_visual,
            editorial_visual = EXCLUDED.editorial_visual,
            metal            = EXCLUDED.metal,
            stone_shape      = EXCLUDED.stone_shape,
            stone_carats     = EXCLUDED.stone_carats,
            stone_color      = EXCLUDED.stone_color,
            stone_clarity    = EXCLUDED.stone_clarity,
            stone_notes      = EXCLUDED.stone_notes,
            total_carat_weight  = EXCLUDED.total_carat_weight,
            center_stone_weight = EXCLUDED.center_stone_weight,
            collection       = EXCLUDED.collection,
            view_1_url       = COALESCE(EXCLUDED.view_1_url, products.view_1_url),
            view_2_url       = COALESCE(EXCLUDED.view_2_url, products.view_2_url),
            view_3_url       = COALESCE(EXCLUDED.view_3_url, products.view_3_url),
            related_skus     = EXCLUDED.related_skus,
            ijewel_url       = EXCLUDED.ijewel_url,
            interactive_is_hero = EXCLUDED.interactive_is_hero,
            product_channel  = EXCLUDED.product_channel,
            metal_images     = EXCLUDED.metal_images,
            available_metals = EXCLUDED.available_metals,
            product_type        = EXCLUDED.product_type,
            stone_count         = EXCLUDED.stone_count,
            stone_weight_each   = EXCLUDED.stone_weight_each,
            synced_at        = now()
            -- active + featured intentionally excluded: Neon-only, managed via admin PATCH
          `,
          [
            sku,                          // $1  sku
            slug,                         // $2  slug
            p.id,                         // $3  zoho_id (Zoho CRM Products record ID)
            str(p.Product_Name) ?? sku,   // $4  name
            category,                     // $5  category
            str(p.Subtitle) ?? null,      // $6  subtitle
            str(p.Editorial) ?? null,     // $7  editorial
            str(p.Hero_Visual) ?? null,   // $8  hero_visual
            str(p.Editorial_Visual) ?? null, // $9 editorial_visual
            str(p.Metal) ?? null,         // $10 metal
            str(p.Stone_Shape) ?? null,   // $11 stone_shape
            str(p.Stone_Carats) ?? null,  // $12 stone_carats
            str(p.Stone_Color) ?? null,   // $13 stone_color
            str(p.Stone_Clarity) ?? null, // $14 stone_clarity
            str(p.Stone_Notes) ?? null,   // $15 stone_notes
            totalCaratWeight,             // $16 total_carat_weight
            centerStoneWeight,            // $17 center_stone_weight
            str(p.Collection) ?? null,    // $18 collection
            str(p.Visual_Top) ?? null,    // $19 view_1_url
            str(p.Visual_Concept) ?? null, // $20 view_2_url
            str(p.Visual_Stone_Sketch) ?? null, // $21 view_3_url
            parseRelatedSkus(p.Related_Products), // $22 related_skus
            str(p.iJewel_URL) ?? null,    // $23 ijewel_url
            p.Interactive_Is_Hero === true, // $24 interactive_is_hero
            str(p.Product_Channel) ?? null, // $25 product_channel
            metalImages ? JSON.stringify(metalImages) : null, // $26 metal_images
            availableMetals,              // $27 available_metals
            str(p.Product_Type) ?? null,              // $28 product_type
            p.Stone_Count != null ? parseFloat(String(p.Stone_Count)) : null,     // $29 stone_count
            p.Stone_Weight_Each != null ? parseFloat(String(p.Stone_Weight_Each)) : null, // $30 stone_weight_each
          ],
        )

        syncedSkus.push(sku)
        const collectionSlug = str(p.Collection)?.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]+/g, '')
        if (collectionSlug) syncedCollections.add(collectionSlug)
        if (category) syncedPages.push({ slug, category })
        upserted++
      } catch (e) {
        errors.push({ sku, error: String((e as Error)?.message ?? e) })
      }
    }

    // Delete stale rows — any Neon SKU not returned by Zoho this run.
    // Guard: preserve 'pending-*' zoho_id rows (manually inserted, no Zoho entry yet).
    let deleted = 0
    if (syncedSkus.length > 0) {
      const stale = await sql<{ sku: string; slug: string | null; category: string | null }>(
        `DELETE FROM products
         WHERE sku <> ALL($1::text[])
           AND (zoho_id IS NULL OR zoho_id NOT LIKE 'pending-%')
         RETURNING sku, slug, category`,
        [syncedSkus],
      )
      deleted = stale.length
      if (deleted) console.log(`Deleted stale: ${stale.map((r) => r.sku).join(', ')}`)
      for (const row of stale) {
        if (row.category && row.slug) {
          revalidatePath(`/jewelry/${row.category}/${row.slug}`)
        }
      }
    }

    // Bust ISR cache for the top-level jewelry page, every category listing,
    // and every individual product detail page.
    // revalidatePath('/jewelry', 'layout') alone doesn't reliably bust /jewelry/[category]
    // pages on Vercel's CDN edge — explicit per-category and per-product calls are required.
    revalidatePath('/jewelry', 'layout')
    const { CATEGORIES } = await import('@/lib/data/categories')
    for (const cat of Object.keys(CATEGORIES)) {
      revalidatePath(`/jewelry/${cat}`)
    }
    for (const { slug: pSlug, category: pCat } of syncedPages) {
      revalidatePath(`/jewelry/${pCat}/${pSlug}`)
    }
    for (const col of syncedCollections) {
      revalidatePath(`/collection/${col}`)
    }

    // Bust ISR cache for the trade Flex listing and individual trade PDPs.
    revalidatePath('/trade/flex')
    for (const { slug: pSlug } of syncedPages) {
      if (pSlug) revalidatePath(`/trade/flex/${pSlug}`)
    }

    return NextResponse.json({ ok: true, listed: products.length, upserted, deleted, errors: errors.slice(0, 5) })
  } catch (e) {
    return NextResponse.json(
      { ok: false, stage: 'sync', error: String((e as Error)?.message ?? e) },
      { status: 500 },
    )
  }
}
