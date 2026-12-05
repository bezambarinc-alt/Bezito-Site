import type { Metadata } from 'next'
import Image from 'next/image'
import SignupForm from '@/components/consent/SignupForm'
import styles from './page.module.css'

export const metadata: Metadata = {
  title: 'Sign Up for Texts',
  robots: { index: false, follow: true },
  alternates: { canonical: '/l/texts' },
  description: 'Sign up for texts from Bez Ambar — be the first to know about new pieces, new cuts, and private appointments from the Los Angeles atelier.',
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
            <h1 className={styles.heading}>Sign up for texts.</h1>
            <p className={styles.sub}>Be the first to know about new pieces, new cuts, and private appointments from the atelier.</p>
            <SignupForm />
          </div>
        </div>
      </section>
    </main>
  )
}
