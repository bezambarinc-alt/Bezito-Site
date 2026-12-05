import type { Metadata } from 'next'
import Image from 'next/image'
import SignupForm from '@/components/consent/SignupForm'
import styles from './page.module.css'

export const metadata: Metadata = {
  title: 'Sign Up',
  description: 'Be the first to know — new pieces, new cuts, and private appointments from the Bez Ambar atelier in Los Angeles.',
}

export default function SignupPage() {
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
            <h1 className={styles.heading}>Be the first to know.</h1>
            <p className={styles.sub}>New pieces, new cuts, and private appointments — word from the atelier, by email or text.</p>
            <SignupForm />
          </div>
        </div>
      </section>
    </main>
  )
}
