import { type NextRequest, NextResponse } from 'next/server'
import { sql } from '@/lib/db'
import { audit } from '@/lib/audit'
import { isAdminRole } from '@/lib/roles'
import { safeEqual, verifyOAuthState, ZOHO_STATE_COOKIE } from '@/lib/signed-cookie'

/**
 * Zoho OAuth callback — exchanges the authorization code for a refresh token
 * and persists it in Neon so zoho-auth.ts picks it up automatically.
 *
 * Flow:
 *  1. An admin visits /api/auth/zoho/start (privileged session required), which
 *     sets a signed, 10-minute state cookie and redirects to Zoho with ?state=
 *  2. Zoho redirects here with ?code=...&state=...
 *  3. The state param must match the signed cookie — this is both the CSRF check
 *     and the admin check (see below)
 *  4. The code is exchanged server-side and the new refresh token is stored in
 *     zoho_tokens; all subsequent getZohoToken() calls use it automatically
 *
 * Why the admin check is the signed cookie and not getSession(): the admin
 * `session` cookie is SameSite=Strict, so browsers withhold it on Zoho's
 * cross-site redirect back here — getSession() would always be null. The state
 * cookie is only ever minted for a privileged admin session in /start, is
 * HMAC-signed with BEZITO_SECRET, carries that admin's sub/role, and expires in
 * 10 minutes, so a valid one is proof the same browser just authenticated.
 *
 * Errors are generic on purpose — Zoho's raw error/description/response body are
 * logged server-side, never echoed to the browser.
 */

function fail(message: string, status: number): NextResponse {
  const res = NextResponse.json({ error: message }, { status })
  // State is single-use: clear it whatever the outcome.
  res.cookies.set(ZOHO_STATE_COOKIE, '', { path: '/api/auth/zoho/callback', maxAge: 0 })
  return res
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl

  // 1. Admin + CSRF check
  const claims = verifyOAuthState(request.cookies.get(ZOHO_STATE_COOKIE)?.value)
  const stateParam = searchParams.get('state') ?? ''
  if (!claims || !isAdminRole(claims.role) || claims.role === 'viewer') {
    return fail('Unauthorized — start the Zoho authorization again from the admin.', 401)
  }
  if (!stateParam || !safeEqual(stateParam, claims.state)) {
    return fail('Invalid OAuth state — start the Zoho authorization again from the admin.', 403)
  }

  // 2. Zoho-reported error (user denied, bad scope, etc.)
  const error = searchParams.get('error')
  if (error) {
    console.error('[zoho-oauth] authorization error', {
      actor: claims.sub,
      error,
      description: searchParams.get('error_description'),
    })
    return fail('Zoho authorization failed. Check server logs for details.', 400)
  }

  const code = searchParams.get('code')
  if (!code) {
    return fail('Zoho authorization failed. Check server logs for details.', 400)
  }

  const { ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET } = process.env
  if (!ZOHO_CLIENT_ID || !ZOHO_CLIENT_SECRET) {
    console.error('[zoho-oauth] ZOHO_CLIENT_ID / ZOHO_CLIENT_SECRET not configured')
    return fail('Zoho integration is not configured.', 500)
  }

  const accountsUrl = process.env.ZOHO_ACCOUNTS_URL ?? 'https://accounts.zoho.com'
  // Mirror the redirect_uri to whichever domain received this callback — must
  // match exactly what was used in the authorization URL.
  const redirectUri = `${origin}/api/auth/zoho/callback`

  // 3. Code exchange
  let tokenRes: Response
  let data: { access_token?: string; refresh_token?: string; expires_in?: number; error?: string }
  try {
    tokenRes = await fetch(`${accountsUrl}/oauth/v2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: ZOHO_CLIENT_ID,
        client_secret: ZOHO_CLIENT_SECRET,
        redirect_uri: redirectUri,
        code,
      }),
    })
    data = await tokenRes.json()
  } catch (err) {
    console.error('[zoho-oauth] token exchange request failed', { actor: claims.sub, err })
    return fail('Zoho token exchange failed. Check server logs for details.', 502)
  }

  if (!tokenRes.ok || data.error || !data.refresh_token) {
    // Log only the status and Zoho's error code — never token material.
    console.error('[zoho-oauth] token exchange rejected', {
      actor: claims.sub,
      status: tokenRes.status,
      error: data.error ?? 'missing_refresh_token',
    })
    return fail('Zoho token exchange failed. Check server logs for details.', 400)
  }

  await sql(
    `INSERT INTO zoho_tokens (id, refresh_token, updated_at)
     VALUES ('bezambar_site', $1, now())
     ON CONFLICT (id) DO UPDATE SET refresh_token = EXCLUDED.refresh_token, updated_at = now()`,
    [data.refresh_token],
  )

  await audit('admin.zoho.reauthorized', claims.sub, { role: claims.role })

  const res = NextResponse.json({ ok: true, message: 'Zoho refresh token updated. All subsequent API calls will use the new token.' })
  res.cookies.set(ZOHO_STATE_COOKIE, '', { path: '/api/auth/zoho/callback', maxAge: 0 })
  return res
}
