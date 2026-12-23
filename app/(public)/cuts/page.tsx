import type { Metadata } from 'next'
import Image from 'next/image'
import AtelierBanner from '@/components/common/AtelierBanner'
import styles from './page.module.css'

export const metadata: Metadata = {
  title: 'The Cuts',
  description:
    'Three proprietary diamond cuts invented at the Bez Ambar atelier: the patented Blaze® and Divine Cut®, and the patent-pending Elysian Cut™.',
}

const CUTS = [
  {
    id: 'quadrillion',
    eyebrow: '1980 · De Beers Award 1985',
    name: 'Quadrillion™: The Princess Cut',
    body: 'A square brilliant with chevron facets that direct light inward and back up through the table. The trade adopted it immediately. The world eventually called it the Princess Cut, Bez\'s cut, under a different name. It became the most popular diamond shape on Earth. Bez kept working.',
    imageUrl: 'https://res.cloudinary.com/dlg2mou53/image/upload/f_auto,q_auto,w_900/v1775786208/Jewelry%20Images/Stones/Quadrillion_owciyv.jpg',
    imageAlt: 'Quadrillion™ Princess Cut diamond by Bez Ambar',
    reverse: false,
  },
  {
    id: 'blaze',
    eyebrow: 'Patented · Registered Trademark',
    name: 'Blaze®',
    body: 'Thirteen precisely aligned facets produce a starburst of light visible to the naked eye under white light. This effect is specific to the Blaze® geometry. It cannot be replicated by any other arrangement of facets. No other house in the world produces it. The starburst is not a coincidence of polish. It is the result.',
    imageUrl: 'https://res.cloudinary.com/dlg2mou53/image/upload/f_auto,q_auto,w_900/v1775786208/Jewelry%20Images/Stones/Quadrillion_owciyv.jpg',
    imageAlt: 'Blaze® diamond cut by Bez Ambar, starburst facet pattern',
    reverse: true,
  },
  {
    id: 'divine',
    eyebrow: 'Patented · Registered Trademark',
    name: 'Divine Cut®',
    body: 'A round brilliant engineered for a specific quality of dispersion. Forty years of cutting practice, distilled into a geometry that takes the round diamond further than any standardized round could go. Continuing the atelier\'s lifetime study of how light moves inside a cut stone.',
    imageUrl: 'https://res.cloudinary.com/dlg2mou53/image/upload/f_auto,q_auto,w_900/v1775786208/Jewelry%20Images/Stones/Quadrillion_owciyv.jpg',
    imageAlt: 'Divine Cut® diamond by Bez Ambar',
    reverse: false,
  },
  {
    id: 'elysian',
    eyebrow: '2024 · Patent Pending · Trademark',
    name: 'Elysian Cut™',
    body: 'Seven diamond geometries (pear, oval, marquise, emerald, octagon, hexagon, triangle) unified under one optical calibration system. Each Elysian Cut is designed to produce the same quality of light regardless of shape: a proprietary system applied across an entire family of shapes.',
    imageUrl: 'https://res.cloudinary.com/dlg2mou53/image/upload/f_auto,q_auto,w_900/v1779091372/Jewelry%20Images/Stones/Elysian_cut_emerald_a1l5gv.jpg',
    imageAlt: 'Elysian Cut™ emerald diamond by Bez Ambar',
    reverse: true,
  },
]

export default function CutsPage() {
  return (
    <main>

      {/* ── Hero ── */}
      <section className={styles.hero}>
        <p className={styles.heroEyebrow}>Bez Ambar</p>
        <h1 className={styles.heroTitle}>The Cuts</h1>
        <p className={styles.heroLede}>
          The Blaze® and the Divine Cut®, both patented, and the patent-pending
          Elysian Cut™: three diamond geometries invented at the Los Angeles
          atelier, by the designer of the Princess Cut. Each one a different answer to the same question:
          how does light move inside a cut stone?
        </p>
      </section>

      {/* ── Cut segments ── */}
      {CUTS.map((cut) => (
        <section
          key={cut.id}
          id={`cut-${cut.id}`}
          className={`${styles.segment} ${cut.reverse ? styles.reverse : ''}`}
        >
          <div className={styles.media}>
            <Image
              src={cut.imageUrl}
              alt={cut.imageAlt}
              fill
              sizes="(max-width: 900px) 100vw, 50vw"
              className={styles.cutImg}
            />
          </div>
          <div className={styles.content}>
            <p className={styles.cutEyebrow}>{cut.eyebrow}</p>
            <h2 className={styles.cutName}>{cut.name}</h2>
            <p className={styles.cutBody}>{cut.body}</p>
          </div>
        </section>
      ))}

      <AtelierBanner />
    </main>
  )
}
