import type { Metadata } from 'next'
import Image from 'next/image'
import NewsletterForm from '@/components/consent/NewsletterForm'
import styles from './page.module.css'

export const metadata: Metadata = {
  title: 'Newsletter',
  description: 'Word from the Bez Ambar atelier — new pieces, new cuts, and private appointments, by email or text.',
  alternates: { canonical: '/newsletter' },
}

export default function NewsletterPage() {
  return (
    <main className={styles.page}>
      <section className={styles.split}>
        <div className={styles.media}>
          <Image
            src="https://res.cloudinary.com/dlg2mou53/image/upload/v1796436002/site/signup/signup-hero.jpg"
            alt="Model wearing Bez Ambar diamond drop earrings"
            width={1200}
            height={1500}
            sizes="(max-width: 900px) 100vw, 50vw"
            className={styles.image}
            priority
          />
        </div>
        <div className={styles.panel}>
          <div className={styles.panelInner}>
            <p className={styles.wordmark}>BEZ AMBAR</p>
            <h1 className={styles.heading}>Word from the atelier.</h1>
            <p className={styles.sub}>New pieces, new cuts, and private appointments — by email, by text, or both.</p>
            <NewsletterForm />
          </div>
        </div>
      </section>
    </main>
  )
}
