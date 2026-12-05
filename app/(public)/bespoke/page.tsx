import type { Metadata } from 'next'
import Link from 'next/link'
import HomeSegment from '@/components/home/HomeSegment'
import InquiryButton from '@/components/common/InquiryButton'
import InquiryDeepLinkMount from '@/components/contact/InquiryDeepLinkMount'
import styles from './page.module.css'
import banner from '@/components/common/AtelierBanner.module.css'

export const metadata: Metadata = {
  title: 'Bespoke',
  description:
    'Bespoke jewelry from the Bez Ambar atelier in Los Angeles — designed with you, engineered, and finished by hand, from the cut of the stone to the final setting.',
  openGraph: {
    title: 'Bespoke · Bez Ambar',
    description: 'Bring a stone, a sketch, or only an idea. Bez designs it with you and the atelier makes it, start to finish.',
  },
}

export default function BespokePage() {
  return (
    <main className={styles.page}>
      <InquiryDeepLinkMount />

      {/* ── Masthead ── */}
      <header className={styles.masthead}>
        <h1 className={styles.title}>Bespoke</h1>
        <p className={styles.lede}>
          Some pieces are chosen. Others are made for one person. Bring a stone, a sketch,
          or only an idea — Bez designs the piece with you, and the atelier makes it, from
          the cut of the stone to the final setting.
        </p>
      </header>

      {/* ── How a commission works (Tiffany "What to Know") ── */}
      <section className={styles.know} aria-labelledby="know-heading">
        <h2 id="know-heading" className={styles.knowTitle}>How a Commission Works</h2>
        <ol className={styles.steps}>
          <li>
            <span className={styles.stepTitle}>The Conversation</span>
            <span className={styles.stepText}>Meet Bez at the Los Angeles atelier or by video. Tell us who it is for and what it should feel like.</span>
          </li>
          <li>
            <span className={styles.stepTitle}>The Stone</span>
            <span className={styles.stepText}>Bring your own, or let us find it. Every stone is shaped to fit its exact position in the piece.</span>
          </li>
          <li>
            <span className={styles.stepTitle}>The Design</span>
            <span className={styles.stepText}>Drawn, then engineered, until every proportion is right before any metal is cast.</span>
          </li>
          <li>
            <span className={styles.stepTitle}>The Making</span>
            <span className={styles.stepText}>Set and finished by hand in the atelier, and delivered with its signed provenance certificate.</span>
          </li>
        </ol>
      </section>

      {/* ── The Stone ── */}
      <HomeSegment
        id="stone"
        reverse
        imageUrl="https://res.cloudinary.com/dlg2mou53/image/upload/f_auto,q_auto,w_900/v1785629661/Diamond_Design_Hero_eoykbn.avif"
        eyebrow="The Stone"
        title="We Don't Just Cut the Stone. We Design the Cut."
        body="Most jewelry houses source pre-cut diamonds and build around them. Bez Ambar designs the facets themselves, executes every cut in-house, and shapes each stone to fit its exact position in the piece. A bespoke piece begins earlier — with designing the diamond itself."
      />

      {/* ── The Design ── */}
      <HomeSegment
        id="design"
        videoUrl="https://res.cloudinary.com/dlg2mou53/video/upload/v1785655154/Ring_CAD_DESIG_c9mnsf_1_kwjfkb.mp4"
        posterUrl="https://res.cloudinary.com/dlg2mou53/video/upload/so_0,f_auto,q_auto,w_900/v1785655154/Ring_CAD_DESIG_c9mnsf_1_kwjfkb.jpg"
        eyebrow="The Design"
        title="Drawn, Engineered, Finished by Hand"
        body="We honour the tools of tradition while constantly searching for new directions in style, technology, and technique. Every commission is drawn, engineered, and finished by hand — and arrives at uncompromised excellence."
      />

      {/* ── The Details ── */}
      <HomeSegment
        id="details"
        reverse
        imageUrl="https://res.cloudinary.com/dlg2mou53/image/upload/f_auto,q_auto,w_1100/v1782520989/Jewelry%20Images/Rings/plisse/plisse_macro.jpg"
        eyebrow="The Details"
        title="Exact by Design."
        body="Every stone is cut to the geometry of its position — calibrated, shaped, and set so nothing is ever off. Not by a degree. Not ever."
      />

      {/* ── Begin (Tiffany "Our Services") ── */}
      <section className={banner.banner}>
        <div className={banner.inner}>
          <p className={banner.consultEyebrow}>Begin a Commission</p>
          <h2 className={banner.headline}>We begin in the stone.</h2>
          <p className={banner.body}>
            Share what you have in mind — a stone, a sketch, a date that matters. Bez will
            respond personally and arrange a time to talk.
          </p>
          <div className={banner.btnRow}>
            <InquiryButton intent="Commission a Piece" className={banner.btn}>
              Begin a Commission
            </InquiryButton>
            <InquiryButton intent="In Person Appointment" className={banner.btn}>
              Book an Appointment
            </InquiryButton>
          </div>
          <Link href="/archive" className={banner.archiveLink}>
            Every piece, catalogued. Visit the Archive →
          </Link>
          <div className={banner.rule} />
          <p className={banner.wordmark}>Bez Ambar</p>
        </div>
      </section>
    </main>
  )
}
