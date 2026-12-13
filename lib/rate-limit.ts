import 'server-only'
import { sql } from '@/lib/db'

/**
 * Simple DB-backed rate limiter — no external service needed.
 * Tracks attempts per IP in login_attempts table.
 * Blocks after MAX_ATTEMPTS within WINDOW_MS.
 *
 * Two independent buckets share the table:
 *   'auth' (default) — admin login/PIN, client portal, preview PIN. Keyed by raw IP
 *                      (unchanged, so existing rows keep counting).
 *   'form'           — public inquiry / lead / signup forms. Keyed `form:<ip>` so a
 *                      visitor's submissions never eat the team's login budget and
 *                      admin logins never block a buyer's inquiry.
 */

const MAX_ATTEMPTS = 5
const WINDOW_MS    = 15 * 60 * 1000 // 15 minutes

export type RateLimitScope = 'auth' | 'form'

function keyFor(ip: string, scope: RateLimitScope): string {
  return scope === 'form' ? `form:${ip}` : ip
}

export async function checkRateLimit(
  ip: string,
  scope: RateLimitScope = 'auth',
): Promise<{ allowed: boolean; remaining: number }> {
  const windowStart = new Date(Date.now() - WINDOW_MS).toISOString()

  const [{ count }] = await sql<{ count: string }>(
    `SELECT COUNT(*)::text AS count
     FROM login_attempts
     WHERE ip = $1 AND attempted_at > $2`,
    [keyFor(ip, scope), windowStart],
  )

  const attempts = parseInt(count)
  const remaining = Math.max(0, MAX_ATTEMPTS - attempts)
  return { allowed: attempts < MAX_ATTEMPTS, remaining }
}

export async function recordAttempt(ip: string, success: boolean, scope: RateLimitScope = 'auth') {
  await sql(
    `INSERT INTO login_attempts (ip, success) VALUES ($1, $2)`,
    [keyFor(ip, scope), success],
  )
  // purge_old_login_attempts() (24h retention) was never scheduled — rows date
  // back to Oct 2026. Piggyback a cheap purge on ~1 in 20 writes.
  if (Math.random() < 0.05) {
    await sql(`DELETE FROM login_attempts WHERE attempted_at < now() - interval '24 hours'`).catch(() => {})
  }
}
