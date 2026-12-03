import type { Metadata } from 'next'
import Link from 'next/link'
import ConsultationOptions from '@/components/contact/ConsultationOptions'
import styles from './page.module.css'

export const metadata: Metadata = {
  title: 'Speak With Bez',
  description:
    'Private consultations with Bez Ambar — at the Los Angeles atelier, by video, by phone, or by chat.',
  openGraph: {
    title: 'Speak With Bez · Bez Ambar',
    description: 'Every piece begins with a conversation. Meet Bez at the Los Angeles atelier or by video.',
  },
}

const EXPLORE = [
  { href: '/diamond-education', title: 'Diamond Education', text: 'How we read a stone before we set it.' },
  { href: '/archive',           title: 'The Archive',       text: 'Pieces from the bench, across the decades.' },
  { href: '/warranty',          title: 'Warranty & Care',   text: 'What we stand behind, and how to register a piece.' },
  { href: '/about-bez-ambar',   title: 'About Bez Ambar',   text: 'The house, the atelier, the hand.' },
]

export default function ConsultationPage() {
  return (
    <main className={styles.page}>

      <header className={styles.masthead}>
        <h1 className={styles.title}>Speak With Bez</h1>
        <p className={styles.lede}>
          Every piece begins with a conversation. Bez meets each client personally — at the
          atelier in Los Angeles, or by video wherever you are. Bring a stone, a sketch, or
          only an idea.
        </p>
        <p className={styles.phone}>
          Call the atelier at <a href="tel:2136299191">(213) 629-9191</a>
        </p>
      </header>

      <section className={styles.optionsWrap} aria-label="Ways to consult">
        <ConsultationOptions />
      </section>

      <section className={styles.explore} aria-labelledby="explore-heading">
        <h2 id="explore-heading" className={styles.exploreTitle}>Before You Visit</h2>
        <ul className={styles.exploreGrid} role="list">
          {EXPLORE.map((e) => (
            <li key={e.href}>
              <Link href={e.href} className={styles.exploreCard}>
                <span className={styles.exploreCardTitle}>{e.title}</span>
                <span className={styles.exploreCardText}>{e.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

    </main>
  )
}
