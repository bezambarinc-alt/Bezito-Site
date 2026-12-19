import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth'
import styles from './newsletter.module.css'
import adminStyles from '../admin.module.css'

export const dynamic = 'force-dynamic'

interface BrevoEmailCampaign {
  id: number
  name: string
  subject: string
  status: string
  statistics?: {
    globalStats?: {
      sent?: number
      opens?: number
      clicks?: number
    }
  }
  scheduledAt?: string
  sentDate?: string
  modifiedAt?: string
}

interface BrevoListResponse {
  campaigns: BrevoEmailCampaign[]
  count: number
}

async function fetchBrevo(status: string): Promise<BrevoEmailCampaign[]> {
  const key = process.env.BREVO_API_KEY
  if (!key) return []
  try {
    const params = new URLSearchParams({ type: 'classic', status, limit: '25', offset: '0' })
    const res = await fetch(`https://api.brevo.com/v3/emailCampaigns?${params}`, {
      signal: AbortSignal.timeout(8000),
      headers: { 'api-key': key },
      next: { revalidate: 0 },
    })
    if (!res.ok) return []
    const data = await res.json() as BrevoListResponse
    return data.campaigns ?? []
  } catch {
    return []
  }
}

function statusBadge(status: string) {
  const s = status.toLowerCase()
  if (s === 'draft')    return styles.badgeDraft
  if (s === 'sent')     return styles.badgeSent
  if (s === 'scheduled' || s === 'queued') return styles.badgeScheduled
  if (s === 'inprogress') return styles.badgeProgress
  return styles.badgeDraft
}

function fmtDate(d?: string) {
  if (!d) return '—'
  return new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default async function NewsletterPage() {
  const session = await getSession()
  if (!session) redirect('/admin/login')

  const [drafts, sent, scheduled] = await Promise.all([
    fetchBrevo('draft'),
    fetchBrevo('sent'),
    fetchBrevo('scheduled'),
  ])

  const all = [
    ...drafts.map(c => ({ ...c, _status: 'Draft' })),
    ...scheduled.map(c => ({ ...c, _status: 'Scheduled' })),
    ...sent.map(c => ({ ...c, _status: 'Sent' })),
  ]

  return (
    <div>
      <div className={adminStyles.pageHeader}>
        <h1 className={adminStyles.pageTitle}>Campaigns</h1>
        <a
          href="https://app.brevo.com"
          target="_blank"
          rel="noopener noreferrer"
          className={adminStyles.syncLink}
          style={{ textDecoration: 'none' }}
        >
          Open Brevo →
        </a>
      </div>

      <div className={adminStyles.kpiGrid} style={{ marginBottom: '2rem' }}>
        <div className={adminStyles.kpiCard}>
          <div className={adminStyles.kpiValue}>{drafts.length}</div>
          <div className={adminStyles.kpiLabel}>Draft</div>
        </div>
        <div className={adminStyles.kpiCard}>
          <div className={adminStyles.kpiValue}>{scheduled.length}</div>
          <div className={adminStyles.kpiLabel}>Scheduled</div>
        </div>
        <div className={adminStyles.kpiCard}>
          <div className={adminStyles.kpiValue}>{sent.length}</div>
          <div className={adminStyles.kpiLabel}>Sent</div>
        </div>
      </div>

      {all.length === 0 ? (
        <div className={styles.empty}>No campaigns found</div>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Campaign</th>
                <th>Subject</th>
                <th>Status</th>
                <th>Sent</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {all.map(c => (
                <tr key={c.id}>
                  <td>{c.name}</td>
                  <td className={styles.dim}>{c.subject}</td>
                  <td>
                    <span className={`${styles.badge} ${statusBadge(c._status)}`}>
                      {c._status}
                    </span>
                  </td>
                  <td className={styles.dim}>
                    {c.statistics?.globalStats?.sent ?? '—'}
                  </td>
                  <td className={styles.dim}>
                    {fmtDate(c.sentDate ?? c.scheduledAt ?? c.modifiedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
