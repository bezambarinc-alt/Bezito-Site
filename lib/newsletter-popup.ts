/**
 * Client-side flags shared by the newsletter popup and every newsletter form.
 *
 * - SUBSCRIBED_KEY (localStorage): set by any successful email sign-up (footer,
 *   /newsletter, popup). The popup never shows once it is set.
 * - POPUP_KEY (localStorage): { state: 'dismissed', at } suppresses the popup
 *   for DISMISS_DAYS; { state: 'subscribed' } suppresses it permanently.
 * - ACTIVE_MS_KEY (sessionStorage): active, visible time on the site this
 *   session, accumulated across page navigations.
 */
export const SUBSCRIBED_KEY = 'ba_newsletter_subscribed'
export const POPUP_KEY = 'ba_newsletter_popup'
export const ACTIVE_MS_KEY = 'ba_popup_active_ms'
export const DISMISS_DAYS = 30
export const SHOW_AFTER_MS = 30_000

/** Call after any successful newsletter (email) sign-up. */
export function markNewsletterSubscribed(): void {
  try {
    localStorage.setItem(SUBSCRIBED_KEY, String(Date.now()))
  } catch {
    /* storage blocked */
  }
}

export function markPopupDismissed(): void {
  try {
    localStorage.setItem(POPUP_KEY, JSON.stringify({ state: 'dismissed', at: Date.now() }))
  } catch {
    /* storage blocked */
  }
}

/** True when the popup must not show for this visitor (subscribed, recently dismissed, campaign recipient). */
export function popupSuppressed(): boolean {
  try {
    if (localStorage.getItem(SUBSCRIBED_KEY)) return true
    // Arrived from a Zoho campaign link (?e=…) — already on the list.
    if (sessionStorage.getItem('ba_subscriber_email')) return true
    const raw = localStorage.getItem(POPUP_KEY)
    if (!raw) return false
    const v = JSON.parse(raw) as { state?: string; at?: number }
    if (v.state === 'subscribed') return true
    if (v.state === 'dismissed' && typeof v.at === 'number') {
      return Date.now() - v.at < DISMISS_DAYS * 24 * 60 * 60 * 1000
    }
    return false
  } catch {
    // Storage blocked: we cannot remember a dismissal, so don't nag.
    return true
  }
}

const EXCLUDED = [
  /^\/contact(\/|$)/,
  /^\/newsletter(\/|$)/,
  /^\/admin(\/|$)/,
  /^\/client(\/|$)/,
  /^\/trade(\/|$)/,
  /^\/retailers(\/|$)/,
  /^\/l\/texts(\/|$)/,
  /^\/preview(\/|$)/,
]

export function popupExcludedPath(pathname: string): boolean {
  return EXCLUDED.some(re => re.test(pathname))
}
