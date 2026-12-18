import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'

/**
 * HMAC-SHA256 signing for small cookie values. Node runtime only.
 *
 * Keyed with BEZITO_SECRET. Fail-closed: with the secret unset, sign() throws
 * and verify() returns false, so a misconfigured deploy locks gates rather than
 * opening them.
 *
 * Every signature covers a caller-supplied `purpose` string as well as the
 * data, so a value minted for one cookie (e.g. a Zoho OAuth state) can never be
 * replayed as another (e.g. a showcase preview grant).
 */

function key(): string | null {
  return process.env.BEZITO_SECRET || null
}

function mac(secret: string, purpose: string, data: string): Buffer {
  return createHmac('sha256', secret).update(`${purpose}\n${data}`).digest()
}

/** Base64url HMAC of `data` under `purpose`. Throws if BEZITO_SECRET is unset. */
export function sign(purpose: string, data: string): string {
  const secret = key()
  if (!secret) throw new Error('BEZITO_SECRET not set — cannot sign cookie')
  return mac(secret, purpose, data).toString('base64url')
}

/** Constant-time check that `signature` is the HMAC of `data` under `purpose`. */
export function verify(purpose: string, data: string, signature: string): boolean {
  const secret = key()
  if (!secret || !signature) return false
  const expected = mac(secret, purpose, data)
  let presented: Buffer
  try {
    presented = Buffer.from(signature, 'base64url')
  } catch {
    return false
  }
  return presented.length === expected.length && timingSafeEqual(presented, expected)
}

// ── Showcase preview grant ──────────────────────────────────────────────────
//
// Cookie `ba_preview_<slug>` = "<expMs>.<sig>", where sig covers the slug, the
// grant expiry, and the page's pin_expires_at at the moment the PIN was entered.
// Binding the slug stops one page's grant unlocking another; binding
// pin_expires_at means issuing a new code (which always sets a new expiry)
// revokes every grant made under the old one.

const PREVIEW_PURPOSE = 'ba_preview'

function pinStamp(pinExpiresAt: string | Date): string {
  return String(new Date(pinExpiresAt).getTime())
}

export function signPreviewGrant(slug: string, pinExpiresAt: string | Date, ttlSeconds: number): string {
  const exp = Date.now() + ttlSeconds * 1000
  const sig = sign(PREVIEW_PURPOSE, `${slug}\n${exp}\n${pinStamp(pinExpiresAt)}`)
  return `${exp}.${sig}`
}

export function verifyPreviewGrant(
  value: string | undefined,
  slug: string,
  pinExpiresAt: string | Date,
): boolean {
  if (!value) return false
  const dot = value.indexOf('.')
  if (dot <= 0) return false
  const expStr = value.slice(0, dot)
  if (!/^\d+$/.test(expStr) || Number(expStr) <= Date.now()) return false
  return verify(PREVIEW_PURPOSE, `${slug}\n${expStr}\n${pinStamp(pinExpiresAt)}`, value.slice(dot + 1))
}

// ── Zoho OAuth state ────────────────────────────────────────────────────────
//
// Cookie = "<base64url(JSON {state, sub, role, exp})>.<sig>". Minted by
// /api/auth/zoho/start only for a privileged admin session; checked by the
// callback. The admin `session` cookie is SameSite=Strict and is therefore NOT
// sent on Zoho's cross-site redirect back to the callback, so this signed,
// SameSite=Lax cookie is what carries proof of the admin login across the hop.

const OAUTH_PURPOSE = 'zoho_oauth_state'

/** Short-lived signed cookie carrying the OAuth `state` + admin identity. */
export const ZOHO_STATE_COOKIE = 'ba_zoho_oauth_state'

export interface OAuthStateClaims {
  state: string
  sub: string
  role: string
  exp: number
}

export function signOAuthState(claims: OAuthStateClaims): string {
  const payload = Buffer.from(JSON.stringify(claims), 'utf8').toString('base64url')
  return `${payload}.${sign(OAUTH_PURPOSE, payload)}`
}

/** Returns the claims when the signature is valid and unexpired, else null. */
export function verifyOAuthState(value: string | undefined): OAuthStateClaims | null {
  if (!value) return null
  const dot = value.indexOf('.')
  if (dot <= 0) return null
  const payload = value.slice(0, dot)
  if (!verify(OAUTH_PURPOSE, payload, value.slice(dot + 1))) return null
  try {
    const c = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Partial<OAuthStateClaims>
    if (typeof c.state !== 'string' || typeof c.sub !== 'string' || typeof c.role !== 'string') return null
    if (typeof c.exp !== 'number' || c.exp <= Date.now()) return null
    return c as OAuthStateClaims
  } catch {
    return null
  }
}

/** Constant-time string equality. */
export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, 'utf8')
  const bb = Buffer.from(b, 'utf8')
  return ab.length === bb.length && timingSafeEqual(ab, bb)
}
