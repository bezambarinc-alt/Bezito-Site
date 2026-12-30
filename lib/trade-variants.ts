import type { TradeVariantRow } from '@/lib/queries'

/**
 * Flex bracelet variants, read from the SKU:
 *   5FLXR{size}{stone?}          round      — e.g. 5FLXR34, 5FLXR34RU, 5FLXR20BS
 *   5FLXEM{size}{N|E}{stone?}    emerald cut — e.g. 5FLXEM50N (N = north–south, E = east–west)
 * Stone suffix: none = diamond, BS blue sapphire, RU ruby, BD black diamond, EM emerald.
 * A "family" is cut (+ orientation for emerald); stone and size vary within it.
 * The trade PDP shows a Stone row (one tile per stone in the family) and a Stone
 * size row (total carat weight to the nearest ½ ct, for the current stone). Only bracelets shown on
 * /trade/flex are offered, so missing combinations are simply hidden.
 */

export type StoneKey = 'diamond' | 'blue_sapphire' | 'ruby' | 'black_diamond' | 'emerald'

const STONES: Record<string, StoneKey> = { BS: 'blue_sapphire', RU: 'ruby', BD: 'black_diamond', EM: 'emerald' }

export const STONE_LABELS: Record<StoneKey, string> = {
  diamond: 'Diamond',
  blue_sapphire: 'Blue Sapphire',
  ruby: 'Ruby',
  black_diamond: 'Black Diamond',
  emerald: 'Emerald',
}
const STONE_ORDER: StoneKey[] = ['diamond', 'blue_sapphire', 'ruby', 'emerald', 'black_diamond']

export interface ParsedSku { family: string; size: number; stone: StoneKey }

export function parseFlexSku(sku: string): ParsedSku | null {
  const u = sku.toUpperCase().replace(/\s/g, '')
  let m = u.match(/^5FLXEM(\d+)([NE])(BS|RU|BD)?$/)
  if (m) return { family: `EM-${m[2]}`, size: Number(m[1]), stone: m[3] ? STONES[m[3]] : 'diamond' }
  m = u.match(/^5FLXR(\d+)(BS|RU|BD|EM)?$/)
  if (m) return { family: 'R', size: Number(m[1]), stone: m[2] ? STONES[m[2]] : 'diamond' }
  return null
}

/** Metal key as used in metal_images / ?metal= ("Rose Gold" → "rose_gold"). */
export const metalKey = (label: string) => label.toLowerCase().replace(/\s+/g, '_')

export interface VariantLink {
  sku: string
  slug: string
  /** Metal keys this bracelet is offered in that have a front image (first = default). */
  metals: string[]
  /** Front image per metal key, for the stone tiles. */
  fronts: Record<string, string>
}
export interface StoneOption extends VariantLink { stone: StoneKey; label: string; active: boolean }
export interface SizeOption extends VariantLink { label: string; active: boolean }
export interface TradeVariants { stones: StoneOption[]; sizes: SizeOption[] }

function toLink(r: TradeVariantRow): VariantLink | null {
  const fronts: Record<string, string> = {}
  const metals: string[] = []
  const images = (r.metalImages ?? {}) as Record<string, { front?: string } | undefined>
  for (const label of r.availableMetals ?? []) {
    const k = metalKey(label)
    const front = images[k]?.front
    if (front) { fronts[k] = front; metals.push(k) }
  }
  return metals.length ? { sku: r.sku, slug: r.slug, metals, fronts } : null
}


export function buildTradeVariants(currentSku: string, rows: TradeVariantRow[]): TradeVariants | null {
  const cur = parseFlexSku(currentSku)
  if (!cur) return null

  const family = rows
    .map(r => ({ r, p: parseFlexSku(r.sku), link: toLink(r) }))
    .filter((x): x is { r: TradeVariantRow; p: ParsedSku; link: VariantLink } =>
      Boolean(x.p && x.link && x.p.family === cur.family))

  // Stone row: per stone, the bracelet closest in size to the current one.
  const stones: StoneOption[] = []
  for (const stone of STONE_ORDER) {
    const same = family.filter(x => x.p.stone === stone)
    if (!same.length) continue
    const pick = stone === cur.stone
      ? same.find(x => x.r.sku.toUpperCase() === currentSku.toUpperCase()) ?? same[0]
      : same.reduce((a, b) => (Math.abs(b.p.size - cur.size) < Math.abs(a.p.size - cur.size) ? b : a))
    stones.push({ ...pick.link, stone, label: STONE_LABELS[stone], active: stone === cur.stone })
  }

  // Size row: every size of the current stone, by total carat weight rounded to
  // the nearest half carat (Kevin 2026-12-29). If two sizes round to the same
  // half carat, those two show the exact weight so neither option is lost.
  const half = (n: number) => Math.round(n * 2) / 2
  const pool = family
    .filter(x => x.p.stone === cur.stone && x.r.totalCaratWeight != null)
    .sort((a, b) => a.r.totalCaratWeight! - b.r.totalCaratWeight!)
  const counts = new Map<number, number>()
  for (const x of pool) counts.set(half(x.r.totalCaratWeight!), (counts.get(half(x.r.totalCaratWeight!)) ?? 0) + 1)
  const sizes: SizeOption[] = pool.map(x => {
    const tcw = x.r.totalCaratWeight!
    const h = half(tcw)
    return {
      ...x.link,
      label: counts.get(h)! > 1 ? `${tcw.toFixed(2)} ct` : `${h.toFixed(1)} ct`,
      active: x.r.sku.toUpperCase() === currentSku.toUpperCase(),
    }
  })

  return { stones, sizes }
}
