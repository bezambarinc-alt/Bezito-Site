/**
 * Trusted client-IP extraction + Cloudflare origin check.
 *
 * Edge-safe on purpose: no `server-only`, no `next/headers`, no node APIs —
 * proxy.ts runs in the edge runtime and must be able to import this.
 *
 * Topology: visitor → Cloudflare (zone bezambar.com) → Vercel. Vercel therefore
 * sees Cloudflare's edge as the client, so `x-vercel-forwarded-for` is a
 * Cloudflare IP (104.22.x, 172.6x.x, 162.158.x …) — every IP stored before
 * 2026-12-12 was one of those. The real visitor is in `cf-connecting-ip`.
 *
 * But `cf-connecting-ip` is only trustworthy if the request really came through
 * Cloudflare: Vercel's edge also answers a direct connection with
 * `Host: www.bezambar.com`, and such a caller can set any header it likes.
 * Proof of transit = the secret `x-ba-origin` header that a Cloudflare Transform
 * Rule ("Origin lock") sets on every request to the zone (overwriting any client
 * value). Value lives in the ORIGIN_SECRET env var + credentials/bezambar-origin-secret.json.
 *
 * Order:
 *   origin secret valid → cf-connecting-ip (real visitor)
 *   otherwise           → x-vercel-forwarded-for / x-real-ip (set by Vercel,
 *                         client cannot override) → right-most x-forwarded-for.
 *   Never left-most XFF: that is whatever the caller sent, and would give a
 *   fresh identity per request, defeating every per-IP rate limit.
 */

export const ORIGIN_HEADER = 'x-ba-origin'

/** Constant-time string compare (edge runtime has no crypto.timingSafeEqual). */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

/** True when the request carries Cloudflare's origin-lock secret. */
export function viaCloudflare(headers: Headers): boolean {
  const secret = process.env.ORIGIN_SECRET
  const got = headers.get(ORIGIN_HEADER)
  return !!secret && !!got && safeEqual(got, secret)
}

export function getClientIp(headers: Headers): string {
  if (viaCloudflare(headers)) {
    const cf = headers.get('cf-connecting-ip')?.trim()
    if (cf) return cf
  }

  const platform = headers.get('x-vercel-forwarded-for') ?? headers.get('x-real-ip')
  if (platform?.trim()) return platform.split(',')[0].trim()

  const chain = headers.get('x-forwarded-for')
  if (chain) {
    const hops = chain.split(',').map((h) => h.trim()).filter(Boolean)
    // Right-most, not left-most — see header comment.
    if (hops.length) return hops[hops.length - 1]
  }

  return 'unknown'
}
