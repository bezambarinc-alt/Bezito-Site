import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { getBlogCards, getBlogCategories } from '@/lib/data/blog'
import { blogCategoryLabel, type BlogCard } from '@/lib/data/blog-constants'
import FadeIn from '@/components/common/FadeIn'
import styles from './page.module.css'

export const revalidate = 3600

const IMG_W = 900
const IMG_H = 600

const DESCRIPTION =
  'Stories from the Bez Ambar atelier — craft, diamonds, and the people behind the work.'

type SearchParams = Promise<{ category?: string | string[] }>

async function resolveCategory(searchParams: SearchParams) {
  const { category: raw } = await searchParams
  const requested = Array.isArray(raw) ? raw[0] : raw
  const categories = await getBlogCategories()
  const category = requested && categories.includes(requested) ? requested : undefined
  return { category, categories }
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams
}): Promise<Metadata> {
  const { category } = await resolveCategory(searchParams)
  if (!category) {
    return { title: 'The Journal', description: DESCRIPTION, alternates: { canonical: '/blog' } }
  }
  const label = blogCategoryLabel(category)
  return {
    title: `${label} — The Journal`,
    description: `${label}: stories from the Bez Ambar atelier — craft, diamonds, and the people behind the work.`,
    alternates: { canonical: `/blog?category=${encodeURIComponent(category)}` },
  }
}

function BlogCard({ c, priority = false }: { c: BlogCard; priority?: boolean }) {
  return (
    <Link href={`/blog/${c.slug}`} className={styles.card}>
      {c.heroImage && (
        <div className={styles.cardImg}>
          <Image
            src={c.heroImage}
            alt={c.heroImageAlt ?? c.title}
            width={IMG_W}
            height={IMG_H}
            sizes="(max-width: 560px) 100vw, (max-width: 860px) 50vw, (max-width: 1100px) 33vw, 300px"
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            priority={priority}
          />
        </div>
      )}
      <p className={styles.cardCat}>{blogCategoryLabel(c.category)}</p>
      <h3 className={styles.cardTitle}>{c.title}</h3>
    </Link>
  )
}

function FilterRow({
  categories,
  activeCategory,
}: {
  categories: string[]
  activeCategory?: string
}) {
  return (
    <div className={styles.filterRow}>
      <Link href="/blog" className={!activeCategory ? styles.filterPillActive : styles.filterPill}>
        All
      </Link>
      {categories.map((cat) => (
        <Link
          key={cat}
          href={`/blog?category=${encodeURIComponent(cat)}`}
          className={activeCategory === cat ? styles.filterPillActive : styles.filterPill}
        >
          {blogCategoryLabel(cat)}
        </Link>
      ))}
    </div>
  )
}

export default async function BlogPage({ searchParams }: { searchParams: SearchParams }) {
  const { category, categories } = await resolveCategory(searchParams)
  const cards = await getBlogCards(category)

  // ── Filtered view ──────────────────────────────────────────
  if (category) {
    return (
      <main className={styles.page}>
        <div className={styles.filteredHeader}>
          <div className={styles.filteredHeaderInner}>
            <h1 className={styles.filteredTitle}>{blogCategoryLabel(category)}</h1>
            <FilterRow categories={categories} activeCategory={category} />
          </div>
        </div>
        <div className={styles.filteredGrid}>
          {cards.map((c, i) => (
            <FadeIn key={c.slug} delay={(i % 4) * 0.05}>
              <BlogCard c={c} priority={i < 4} />
            </FadeIn>
          ))}
        </div>
      </main>
    )
  }

  // ── Unfiltered view ────────────────────────────────────────
  if (cards.length === 0) {
    return (
      <main className={styles.page}>
        <div className={styles.emptyWrap}>
          <div className={styles.emptyCard}>
            <p className={styles.emptyHandle}>@bezambarjewelry</p>
            <p className={styles.emptyDesc}>
              Follow the atelier on Instagram for new pieces, process shots, and notes from the
              bench.
            </p>
            <a
              href="https://www.instagram.com/bezambarjewelry/"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.emptyLink}
            >
              Follow on Instagram →
            </a>
          </div>
        </div>
      </main>
    )
  }

  const featured = cards[0]
  const heroRecents = cards.slice(1, 5)
  const previewCards = cards.slice(5, 11)   // 2-col × 3-row = 6
  const extendedCards = cards.slice(11, 23) // 4-col × 3-row = 12

  return (
    <main className={styles.page}>
      {/* ── 1. Hero ── */}
      {featured && (
        <section className={styles.heroSection}>
          <Link href={`/blog/${featured.slug}`} className={styles.heroFeatured}>
            {featured.heroImage && (
              <Image
                src={featured.heroImage}
                alt={featured.heroImageAlt ?? featured.title}
                fill
                sizes="(max-width: 860px) 100vw, 62vw"
                style={{ objectFit: 'cover' }}
                className={styles.heroFeaturedImg}
                priority
              />
            )}
            <div className={styles.heroOverlay}>
              <p className={styles.heroOverlayCat}>{blogCategoryLabel(featured.category)}</p>
              <h2 className={styles.heroOverlayTitle}>{featured.title}</h2>
            </div>
          </Link>

          {heroRecents.length > 0 && (
            <div className={styles.heroRecents}>
              {heroRecents.map((c) => (
                <Link key={c.slug} href={`/blog/${c.slug}`} className={styles.heroRecentRow}>
                  {c.heroImage && (
                    <div className={styles.heroRecentThumb}>
                      <Image
                        src={c.heroImage}
                        alt={c.heroImageAlt ?? c.title}
                        fill
                        sizes="64px"
                        style={{ objectFit: 'cover' }}
                      />
                    </div>
                  )}
                  <div className={styles.heroRecentBody}>
                    <p className={styles.heroRecentTitle}>{c.title}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ── 2. Black bar ── */}
      <div className={styles.blackBar} aria-hidden="true">
        THE JOURNAL
      </div>

      {/* ── 3. Preview: 2-col × 3-row + sidebar ── */}
      {previewCards.length > 0 && (
        <section className={styles.previewSection}>
          <div className={styles.previewGrid}>
            {previewCards.map((c, i) => (
              <BlogCard key={c.slug} c={c} priority={i < 2} />
            ))}
          </div>

          <aside className={styles.previewSidebar}>
            <blockquote className={styles.sidebarQuote}>
              &ldquo;Every piece begins with a conversation.&rdquo;
            </blockquote>

            <div className={styles.sidebarNewsletter}>
              <p className={styles.sidebarNewsletterHeading}>The Atelier Letter</p>
              <p className={styles.sidebarNewsletterText}>
                New collections, behind-the-scenes process, and notes from Bez — delivered to your
                inbox.
              </p>
              <form className={styles.sidebarNewsletterForm} action="/api/subscribe" method="POST">
                <input
                  className={styles.sidebarNewsletterInput}
                  type="email"
                  name="email"
                  placeholder="Your email"
                  required
                />
                <button className={styles.sidebarNewsletterBtn} type="submit">
                  Subscribe
                </button>
              </form>
            </div>

            <div className={styles.sidebarSocial}>
              <p className={styles.sidebarSocialHeading}>Follow the Atelier</p>
              <div className={styles.sidebarSocialLinks}>
                <a
                  href="https://www.instagram.com/bezambarjewelry/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.sidebarSocialLink}
                >
                  Instagram
                </a>
                <a
                  href="https://www.facebook.com/BezAmbarJewelry"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.sidebarSocialLink}
                >
                  Facebook
                </a>
                <a
                  href="https://www.pinterest.com/bezambarinc/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.sidebarSocialLink}
                >
                  Pinterest
                </a>
              </div>
            </div>
          </aside>
        </section>
      )}

      {/* ── 4. Thin banner ── */}
      <div className={styles.thinBanner}>
        <span className={styles.thinBannerText}>BEZ AMBAR</span>
      </div>

      {/* ── 5. Filter row ── */}
      <div className={styles.filterSection}>
        <FilterRow categories={categories} activeCategory={undefined} />
      </div>

      {/* ── 6. Extended grid: 4-col × 3-row, 12 cards ── */}
      {extendedCards.length > 0 && (
        <section className={styles.extendedSection}>
          {extendedCards.map((c, i) => (
            <FadeIn key={c.slug} delay={(i % 4) * 0.05}>
              <BlogCard c={c} />
            </FadeIn>
          ))}
        </section>
      )}
    </main>
  )
}
