import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth'
import adminStyles from '../admin.module.css'

export const dynamic = 'force-dynamic'

export default async function NewsletterPage() {
  const session = await getSession()
  if (!session) redirect('/admin/login')

  return (
    <div>
      <div className={adminStyles.pageHeader}>
        <h1 className={adminStyles.pageTitle}>Campaigns</h1>
        <span className={adminStyles.syncLink}>managed in Brevo</span>
      </div>

      <div style={{ padding: '2.5rem', border: '1px solid var(--border)', borderRadius: '8px', textAlign: 'center' }}>
        <p style={{ fontSize: '14px', color: 'var(--ink-muted)', marginBottom: '1.5rem' }}>
          Campaigns are created and sent in Brevo.
        </p>
        <a
          href="https://app.brevo.com"
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'inline-block',
            fontSize: '11px',
            fontWeight: 600,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            background: 'var(--ink)',
            color: 'var(--surface)',
            padding: '8px 20px',
            borderRadius: '2px',
            textDecoration: 'none',
          }}
        >
          Open Brevo →
        </a>
      </div>
    </div>
  )
}
