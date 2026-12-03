/**
 * lib/attribution.ts — client-side campaign attribution (UTM) for lead forms.
 *
 * On landing, captureAttribution() stores the URL's utm_* params in
 * sessionStorage (a new utm set overwrites the old one). Lead forms read it via
 * getAttributionString() into a hidden "attribution" field so the server can tag
 * the Zoho CRM lead with the campaign that brought the visitor in.
 *
 * Client-safe, no deps. Server parses with parseAttribution().
 */

export interface Attribution {
  source?: string
  medium?: string
  campaign?: string
  content?: string
  term?: string
}

const KEY = 'ba_attribution'
const FIELDS = ['source', 'medium', 'campaign', 'content', 'term'] as const
const clean = (v: unknown) =>
  typeof v === 'string' ? v.trim().replace(/[^\w\-.%@ ]/g, '').slice(0, 100) || undefined : undefined

export function captureAttribution(search: string): void {
  try {
    const p = new URLSearchParams(search)
    if (!p.get('utm_source') && !p.get('utm_campaign')) return
    const a: Attribution = {}
    for (const f of FIELDS) {
      const v = clean(p.get(`utm_${f}`))
      if (v) a[f] = v
    }
    sessionStorage.setItem(KEY, JSON.stringify(a))
  } catch { /* storage blocked — attribution is best-effort */ }
}

export function getAttributionString(): string {
  try { return sessionStorage.getItem(KEY) ?? '' } catch { return '' }
}

export function parseAttribution(raw: unknown): Attribution | null {
  if (typeof raw !== 'string' || !raw) return null
  try {
    const o = JSON.parse(raw) as Record<string, unknown>
    const a: Attribution = {}
    for (const f of FIELDS) {
      const v = clean(o[f])
      if (v) a[f] = v
    }
    return Object.keys(a).length ? a : null
  } catch { return null }
}
