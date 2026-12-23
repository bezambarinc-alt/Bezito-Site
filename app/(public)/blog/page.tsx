import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { getBlogCards, getBlogCategories } from '@/lib/data/blog'
import { blogCategoryLabel, type BlogCard } from '@/lib/data/blog-constants'
import FadeIn from '@/components/common/FadeIn'
import styles from './page.module.css'

export const revalidate = 3600

/** Grid thumbnails served via cldBlogThumb at 3:2 (900×600). */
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

function GridCard({ c, priority = false }: { c: BlogCard; priority?: boolean }) {
  return (
    <Link href={`/blog/${c.slug}`} className={styles.card}>
      {c.heroImage && (
        <div className={styles.cardImg}>
          <Image
            src={c.heroImage}
            alt={c.heroImageAlt ?? c.title}
            width={IMG_W}
            height={IMG_H}
            sizes="(max-width: 560px) 100vw, (max-width: 860px) 50vw, 350px"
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

export default async function BlogPage({ searchParams }: { searchParams: SearchParams }) {
  const { category, categories } = await resolveCategory(searchParams)
  const cards = await getBlogCards(category)

  // Unfiltered: featured (1) + hero recents (4) + grid (rest)
  // Filtered: uniform grid, no hero
  const featured = !category && cards.length > 0 ? cards[0] : undefined
  const heroRecents = !category ? cards.slice(1, 5) : []
  const gridCards = !category ? cards.slice(5) : cards

  return (
    <main className={`${styles.page}${category ? ' ' + styles.pageFiltered : ''}`}>
      {cards.length === 0 ? (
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
      ) : (
        <>
          {/* ── 1. Hero (unfiltered only) ── */}
          {featured && (
            <section className={styles.heroSection}>
              {/* Left: featured post */}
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

              {/* Right: 4 recent posts */}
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
                            sizes="90px"
                            style={{ objectFit: 'cover' }}
                          />
                        </div>
                      )}
                      <div className={styles.heroRecentBody}>
                        <p className={styles.heroRecentCat}>{blogCategoryLabel(c.category)}</p>
                        <p className={styles.heroRecentTitle}>{c.title}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* ── 2. Black bar ── */}
          {featured && (
            <div className={styles.blackBar} aria-hidden="true">
              THE JOURNAL
            </div>
          )}

          {/* ── 3. Grid + sidebar ── */}
          <div className={styles.bodyWrap}>
            <div className={styles.bodyMain}>
              {category && (
                <div className={styles.filterHeader}>
                  <Link href="/blog" className={styles.filterBack}>
                    ← All articles
                  </Link>
                  <h1 className={styles.filterTitle}>{blogCategoryLabel(category)}</h1>
                </div>
              )}

              {gridCards.length > 0 && (
                <div className={styles.grid}>
                  {gridCards.map((c, i) =>
                    i < 4 ? (
                      <div key={c.slug}>
                        <GridCard c={c} priority={!featured && i === 0} />
                      </div>
                    ) : (
                      <FadeIn key={c.slug} delay={(i % 2) * 0.1}>
                        <GridCard c={c} />
                      </FadeIn>
                    ),
                  )}
                </div>
              )}
            </div>

            {/* Sidebar */}
            <aside className={styles.sidebar}>
              <p className={styles.sidebarHeading}>Browse Topics</p>
              <nav className={styles.sidebarTopics}>
                <Link
                  href="/blog"
                  className={!category ? styles.sidebarTopicActive : styles.sidebarTopic}
                >
                  All Articles
                </Link>
                {categories.map((cat) => (
                  <Link
                    key={cat}
                    href={`/blog?category=${encodeURIComponent(cat)}`}
                    className={category === cat ? styles.sidebarTopicActive : styles.sidebarTopic}
                  >
                    {blogCategoryLabel(cat)}
                  </Link>
                ))}
              </nav>

              <div className={styles.sidebarCta}>
                <p className={styles.sidebarCtaText}>
                  Every piece begins with a conversation.
                </p>
                <Link href="/contact" className={styles.sidebarCtaLink}>
                  Commission a Piece →
                </Link>
              </div>
            </aside>
          </div>
        </>
      )}
    </main>
  )
}
