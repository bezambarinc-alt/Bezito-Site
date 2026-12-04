import type { Metadata } from 'next'
import Image from 'next/image'
import ContactChannels from '@/components/contact/ContactChannels'
import styles from './page.module.css'

export const metadata: Metadata = {
  title: 'Contact & Consultation',
  description:
    'Schedule a private consultation, inquire about a bespoke piece, or visit our Los Angeles atelier at 611 Wilshire Blvd.',
  openGraph: {
    title: 'Contact · Bez Ambar',
    description: 'Reach the Los Angeles atelier — private appointments, commissions, and care.',
  },
}

export default function ContactPage() {
  return (
    <main className={styles.page}>

      {/* ── Split: title + channel list | image (Tiffany contact layout) ── */}
      <section className={styles.split}>
        <div className={styles.splitText}>
          <h1 className={styles.mastheadTitle}>Contact Us</h1>
          <p className={styles.mastheadLede}>
            Every inquiry is handled personally. Whether you are beginning a commission,
            inquiring about a piece from the collection, or arranging a private visit — we
            welcome your message.
          </p>
          <div className={styles.channelsWrap}>
            <ContactChannels />
          </div>
        </div>
        <div className={styles.splitMedia}>
          <Image
            src="https://res.cloudinary.com/dlg2mou53/image/upload/v1796423008/site/contact/contact-hero.jpg"
            alt="Emerald-cut diamond Extent Flex bracelet in platinum, worn by a model"
            width={1200}
            height={1500}
            sizes="(max-width: 900px) 100vw, 40vw"
            className={styles.splitImage}
            priority
          />
        </div>
      </section>

      {/* ── Hours & atelier ── */}
      <section className={styles.hours}>
        <h2 className={styles.hoursTitle}>Hours of Operation</h2>
        <p className={styles.hoursLine}>Monday – Friday: 10:00 AM – 6:00 PM PT</p>
        <p className={styles.hoursLine}>Atelier visits by appointment only</p>
        <p className={styles.hoursAddress}>611 Wilshire Blvd, Los Angeles, CA 90017</p>
        <p className={styles.hoursContact}>
          Call us at <a href="tel:2136299191">(213) 629-9191</a>
        </p>
        <p className={styles.hoursContact}>
          Email us at <a href="mailto:bez@bezambar.com">bez@bezambar.com</a>
        </p>
      </section>

      {/* ── Services strip ── */}
      <div className={styles.services}>
        <div className={styles.servicesInner}>
          <div>
            <p className={styles.serviceLabel}>Bespoke Design</p>
            <p className={styles.serviceText}>One-of-a-kind pieces designed with you</p>
          </div>
          <div>
            <p className={styles.serviceLabel}>Complimentary Shipping</p>
            <p className={styles.serviceText}>Fully insured FedEx Priority delivery</p>
          </div>
          <div>
            <p className={styles.serviceLabel}>Provenance Certificate</p>
            <p className={styles.serviceText}>Signed certificate with every piece</p>
          </div>
          <div>
            <p className={styles.serviceLabel}>LA Atelier</p>
            <p className={styles.serviceText}>Visit us by appointment — 611 Wilshire Blvd</p>
          </div>
        </div>
      </div>

    </main>
  )
}
