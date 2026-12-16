/**
 * Client-side email check used by every public form (inquiry drawer, footer
 * newsletter, /newsletter, /l/texts). Two things:
 *   1. format — same shape the server's Zod `.email()` accepts, so a value that
 *      passes here won't bounce back as "A valid email is required".
 *   2. typo suggestion — common misspellings of big mail domains
 *      (gmial.com → gmail.com, yahoo.con → yahoo.com). Suggest only; never
 *      auto-correct, the user decides.
 * Pure + client-safe (no server imports).
 */

const FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

const DOMAINS = [
  'gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com', 'aol.com',
  'live.com', 'msn.com', 'me.com', 'mac.com', 'comcast.net', 'verizon.net',
  'att.net', 'sbcglobal.net', 'cox.net', 'protonmail.com', 'ymail.com',
]

// Known-bad TLD endings → correct one
const TLD_FIX: Record<string, string> = {
  con: 'com', cmo: 'com', ocm: 'com', vom: 'com', xom: 'com', comm: 'com', coom: 'com', cm: 'com', om: 'com',
  nte: 'net', ner: 'net', nt: 'net',
}

function distance(a: string, b: string): number {
  if (a === b) return 0
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) dp[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1) // transposition (gmial)
      }
    }
  }
  return dp[a.length][b.length]
}

export interface EmailCheck {
  /** Passes the format check. */
  valid: boolean
  /** Message to show, or '' when nothing to say. */
  error: string
  /** Full corrected address to offer ("Did you mean …?"), or ''. */
  suggestion: string
}

export function checkEmail(raw: string): EmailCheck {
  const value = raw.trim()
  if (!value) return { valid: false, error: '', suggestion: '' }
  if (!FORMAT.test(value)) {
    const error = !value.includes('@')
      ? 'Email is missing an “@”.'
      : /@[^.]*$/.test(value)
        ? 'Email is missing a domain ending, like “.com”.'
        : 'Please check this email address.'
    return { valid: false, error, suggestion: '' }
  }

  const at = value.lastIndexOf('@')
  const local = value.slice(0, at)
  const domain = value.slice(at + 1).toLowerCase()
  if (DOMAINS.includes(domain)) return { valid: true, error: '', suggestion: '' }

  // TLD typo (anything.con → anything.com)
  const dot = domain.lastIndexOf('.')
  const tld = domain.slice(dot + 1)
  if (TLD_FIX[tld]) {
    return { valid: true, error: '', suggestion: `${local}@${domain.slice(0, dot + 1)}${TLD_FIX[tld]}` }
  }

  // Domain typo — closest well-known domain within 2 edits (and not identical)
  let best = ''
  let bestD = 3
  for (const d of DOMAINS) {
    const dist = distance(domain, d)
    if (dist > 0 && dist < bestD) { best = d; bestD = dist }
  }
  // Short domains (me.com) need a tighter match to avoid false positives
  if (best && (bestD === 1 || best.length > 7)) {
    return { valid: true, error: '', suggestion: `${local}@${best}` }
  }
  return { valid: true, error: '', suggestion: '' }
}
