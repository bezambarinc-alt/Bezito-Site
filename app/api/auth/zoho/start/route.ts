import { type NextRequest, NextResponse } from 'next/server'
import { randomBytes } from 'node:crypto'
import { requirePrivileged } from '@/lib/auth'
import { signOAuthState, ZOHO_STATE_COOKIE } from '@/lib/signed-cookie'

const STATE_TTL_SECONDS = 10 * 60

/**
 * GET /api/auth/zoho/start — initiates Zoho OAuth re-authorization.
 *
 * Opens the Zoho consent page with CRM + Campaigns + Desk + Mail scopes. After Bez approves,
 * Zoho redirects to /api/auth/zoho/callback which saves the new refresh token.
 *
 * Pre-requisite (one-time in Zoho API Console):
 *  1. Open the OAuth app (1000.34ZEIWQ...)
 *  2. Under "Services", add Zoho Campaigns
 *  3. Add scopes: ZohoCampaigns.campaign.ALL + ZohoCampaigns.contact.ALL
 *  Then visit /api/auth/zoho/start from the admin.
 */
export async function GET(request: NextRequest) {
  // Replacing the Zoho refresh token is a privileged write — viewers excluded,
  // matching the other admin settings routes.
  const session = await requirePrivileged()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { ZOHO_CLIENT_ID } = process.env
  if (!ZOHO_CLIENT_ID) {
    return NextResponse.json({ error: 'ZOHO_CLIENT_ID env var not set' }, { status: 500 })
  }

  const accountsUrl = process.env.ZOHO_ACCOUNTS_URL ?? 'https://accounts.zoho.com'
  const redirectUri = `${request.nextUrl.origin}/api/auth/zoho/callback`

  const scopes = [
    'ZohoCRM.modules.ALL',
    'ZohoCRM.settings.ALL',
    'ZohoCRM.send_mail.leads.CREATE',
    'ZohoCampaigns.campaign.ALL',
    'ZohoCampaigns.contact.ALL',
    'ZohoDesk.tickets.CREATE',
    'ZohoDesk.contacts.ALL',
    'ZohoMail.messages.CREATE',
    'ZohoMail.accounts.READ',
  ].join(',')

  const authUrl = new URL(`${accountsUrl}/oauth/v2/auth`)
  authUrl.searchParams.set('scope', scopes)
  authUrl.searchParams.set('client_id', ZOHO_CLIENT_ID)
  authUrl.searchParams.set('response_type', 'code')
  authUrl.searchParams.set('redirect_uri', redirectUri)
  authUrl.searchParams.set('access_type', 'offline')
  authUrl.searchParams.set('prompt', 'consent')

  // CSRF: random state, echoed back by Zoho and checked against the signed cookie
  // in the callback. The cookie also binds the admin who started the flow.
  const state = randomBytes(32).toString('base64url')
  authUrl.searchParams.set('state', state)

  const res = NextResponse.redirect(authUrl.toString())
  res.cookies.set(
    ZOHO_STATE_COOKIE,
    signOAuthState({ state, sub: session.sub, role: session.role, exp: Date.now() + STATE_TTL_SECONDS * 1000 }),
    {
      httpOnly: true,
      secure: true,
      // Lax, not Strict: it has to survive Zoho's cross-site top-level redirect
      // back to the callback.
      sameSite: 'lax',
      path: '/api/auth/zoho/callback',
      maxAge: STATE_TTL_SECONDS,
    },
  )
  return res
}
